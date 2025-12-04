import * as argon2 from "argon2";
import { randomBytes, createHash } from "crypto";
import { FastifyInstance } from "fastify";
import { authRepository } from "./auth.repository";
import {
  RegisterInput,
  LoginInput,
  AuthTokens,
  AccessTokenPayload,
  RefreshTokenPayload,
  AuthUser,
} from "./auth.types";
import { config } from "../../config";
import {
  ConflictError,
  UnauthorizedError,
  BadRequestError,
} from "../../shared/errors/base.error";
import { redis, REDIS_KEYS, REDIS_TTL } from "../../config/redis";

// Parse duration string to milliseconds
function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) return 900000; // Default 15 minutes

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case "s":
      return value * 1000;
    case "m":
      return value * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    case "d":
      return value * 24 * 60 * 60 * 1000;
    default:
      return 900000;
  }
}

// Hash refresh token for storage
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export class AuthService {
  constructor(private readonly app: FastifyInstance) {}

  async register(
    input: RegisterInput
  ): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    // Check for existing email
    const emailExists = await authRepository.emailExists(input.email);
    if (emailExists) {
      throw new ConflictError("Email is already registered");
    }

    // Check for existing username
    const usernameExists = await authRepository.usernameExists(input.username);
    if (usernameExists) {
      throw new ConflictError("Username is already taken");
    }

    // Hash password
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    // Create user
    const user = await authRepository.createUser({
      username: input.username,
      email: input.email,
      passwordHash,
      displayName: input.displayName,
    });

    // Generate tokens
    const tokens = await this.generateTokens(user, null, null);

    return { user, tokens };
  }

  async login(
    input: LoginInput,
    userAgent: string | null,
    ipAddress: string | null
  ): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    // Find user by email
    const userWithPassword = await authRepository.findUserByEmail(input.email);
    if (!userWithPassword) {
      throw new UnauthorizedError("Invalid email or password");
    }

    // Verify password
    const isValidPassword = await argon2.verify(
      userWithPassword.passwordHash,
      input.password
    );
    if (!isValidPassword) {
      throw new UnauthorizedError("Invalid email or password");
    }

    // Remove password hash from response
    const { passwordHash, ...user } = userWithPassword;

    // Generate tokens
    const tokens = await this.generateTokens(user, userAgent, ipAddress);

    return { user, tokens };
  }

  async refreshTokens(
    refreshToken: string,
    userAgent: string | null,
    ipAddress: string | null
  ): Promise<AuthTokens> {
    // Verify refresh token
    let payload: RefreshTokenPayload;
    try {
      payload = this.app.jwt.verify<RefreshTokenPayload>(refreshToken);
    } catch {
      throw new UnauthorizedError("Invalid refresh token");
    }

    if (payload.type !== "refresh") {
      throw new UnauthorizedError("Invalid token type");
    }

    // Find session
    const session = await authRepository.findSessionById(payload.sessionId);
    if (!session) {
      throw new UnauthorizedError("Session not found or expired");
    }

    // Verify token hash matches
    const tokenHash = hashToken(refreshToken);
    if (session.refreshTokenHash !== tokenHash) {
      // Possible token reuse attack - invalidate all sessions
      await authRepository.deleteAllUserSessions(session.userId);
      throw new UnauthorizedError(
        "Token reuse detected. All sessions invalidated."
      );
    }

    // Get user
    const user = await authRepository.findUserById(session.userId);
    if (!user) {
      throw new UnauthorizedError("User not found");
    }

    // Generate new tokens (rotation)
    const tokens = await this.generateTokens(
      user,
      userAgent,
      ipAddress,
      session.id
    );

    return tokens;
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = this.app.jwt.verify<RefreshTokenPayload>(refreshToken);
      if (payload.type === "refresh" && payload.sessionId) {
        await authRepository.deleteSession(payload.sessionId);
        // Also remove from Redis
        await redis.del(REDIS_KEYS.session(payload.sessionId));
      }
    } catch {
      // Token invalid/expired - that's fine for logout
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await authRepository.deleteAllUserSessions(userId);
  }

  async validateAccessToken(token: string): Promise<AccessTokenPayload> {
    try {
      const payload = this.app.jwt.verify<AccessTokenPayload>(token);
      if (payload.type !== "access") {
        throw new UnauthorizedError("Invalid token type");
      }
      return payload;
    } catch {
      throw new UnauthorizedError("Invalid or expired access token");
    }
  }

  async getUserById(userId: string): Promise<AuthUser | null> {
    return authRepository.findUserById(userId);
  }

  private async generateTokens(
    user: AuthUser,
    userAgent: string | null,
    ipAddress: string | null,
    existingSessionId?: string
  ): Promise<AuthTokens> {
    // Generate access token
    const accessPayload: AccessTokenPayload = {
      id: user.id,
      username: user.username,
      email: user.email,
      type: "access",
    };

    const accessToken = this.app.jwt.sign(accessPayload, {
      expiresIn: config.jwt.accessExpiresIn,
    });

    // Calculate refresh token expiry
    const refreshExpiresMs = parseDuration(config.jwt.refreshExpiresIn);
    const expiresAt = new Date(Date.now() + refreshExpiresMs);

    // Generate a random component for the refresh token
    const randomPart = randomBytes(32).toString("hex");

    let sessionId: string;

    if (existingSessionId) {
      // Rotate existing session
      sessionId = existingSessionId;

      // Generate new refresh token with same session ID
      const refreshPayload: RefreshTokenPayload = {
        id: user.id,
        sessionId,
        type: "refresh",
      };

      const refreshToken = this.app.jwt.sign(
        { ...refreshPayload, rand: randomPart },
        { expiresIn: config.jwt.refreshExpiresIn }
      );

      // Update session with new token hash
      const tokenHash = hashToken(refreshToken);
      await authRepository.updateSessionToken(sessionId, tokenHash, expiresAt);

      // Update Redis cache
      await redis.setex(
        REDIS_KEYS.session(sessionId),
        REDIS_TTL.session,
        JSON.stringify({ userId: user.id, expiresAt: expiresAt.toISOString() })
      );

      return { accessToken, refreshToken };
    }

    // Create new session - need refresh token first
    const tempRefreshPayload: RefreshTokenPayload = {
      id: user.id,
      sessionId: "temp", // Will be replaced
      type: "refresh",
    };

    // First create the session to get the ID
    const tempToken = this.app.jwt.sign(
      { ...tempRefreshPayload, rand: randomPart },
      { expiresIn: config.jwt.refreshExpiresIn }
    );
    const tempHash = hashToken(tempToken);

    const session = await authRepository.createSession({
      userId: user.id,
      refreshTokenHash: tempHash,
      userAgent,
      ipAddress,
      expiresAt,
    });

    // Now generate the real refresh token with correct session ID
    const refreshPayload: RefreshTokenPayload = {
      id: user.id,
      sessionId: session.id,
      type: "refresh",
    };

    const refreshToken = this.app.jwt.sign(
      { ...refreshPayload, rand: randomPart },
      { expiresIn: config.jwt.refreshExpiresIn }
    );

    // Update session with correct token hash
    const tokenHash = hashToken(refreshToken);
    await authRepository.updateSessionToken(session.id, tokenHash, expiresAt);

    // Cache session in Redis
    await redis.setex(
      REDIS_KEYS.session(session.id),
      REDIS_TTL.session,
      JSON.stringify({ userId: user.id, expiresAt: expiresAt.toISOString() })
    );

    return { accessToken, refreshToken };
  }
}

// Factory function to create service with app instance
export function createAuthService(app: FastifyInstance): AuthService {
  return new AuthService(app);
}
