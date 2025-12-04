import { FastifyRequest, FastifyReply } from "fastify";
import { AuthService } from "./auth.service";
import { RegisterSchema, LoginSchema, RefreshTokenSchema } from "./auth.schema";
import { AuthenticatedRequest } from "../../shared/types/common.types";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  async register(
    request: FastifyRequest<{ Body: RegisterSchema }>,
    reply: FastifyReply
  ) {
    const { user, tokens } = await this.authService.register(request.body);

    // Set refresh token as httpOnly cookie
    reply.setCookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
    });

    return reply.status(201).send({
      success: true,
      data: {
        user,
        accessToken: tokens.accessToken,
      },
    });
  }

  async login(
    request: FastifyRequest<{ Body: LoginSchema }>,
    reply: FastifyReply
  ) {
    const userAgent = request.headers["user-agent"] || null;
    const ipAddress = request.ip;

    const { user, tokens } = await this.authService.login(
      request.body,
      userAgent,
      ipAddress
    );

    // Set refresh token as httpOnly cookie
    reply.setCookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60,
    });

    return reply.send({
      success: true,
      data: {
        user,
        accessToken: tokens.accessToken,
      },
    });
  }

  async refresh(
    request: FastifyRequest<{ Body?: RefreshTokenSchema }>,
    reply: FastifyReply
  ) {
    // Get refresh token from cookie or body
    const refreshToken =
      request.cookies.refreshToken || request.body?.refreshToken;

    if (!refreshToken) {
      return reply.status(401).send({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Refresh token is required",
        },
      });
    }

    const userAgent = request.headers["user-agent"] || null;
    const ipAddress = request.ip;

    const tokens = await this.authService.refreshTokens(
      refreshToken,
      userAgent,
      ipAddress
    );

    // Set new refresh token cookie
    reply.setCookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60,
    });

    return reply.send({
      success: true,
      data: {
        accessToken: tokens.accessToken,
      },
    });
  }

  async logout(request: FastifyRequest, reply: FastifyReply) {
    const refreshToken = request.cookies.refreshToken;

    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    // Clear the cookie
    reply.clearCookie("refreshToken", {
      path: "/api/auth",
    });

    return reply.send({
      success: true,
      data: {
        message: "Logged out successfully",
      },
    });
  }

  async logoutAll(request: AuthenticatedRequest, reply: FastifyReply) {
    await this.authService.logoutAll(request.user.id);

    // Clear the cookie
    reply.clearCookie("refreshToken", {
      path: "/api/auth",
    });

    return reply.send({
      success: true,
      data: {
        message: "Logged out from all devices",
      },
    });
  }

  async me(request: AuthenticatedRequest, reply: FastifyReply) {
    const user = await this.authService.getUserById(request.user.id);

    if (!user) {
      return reply.status(404).send({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
    }

    return reply.send({
      success: true,
      data: { user },
    });
  }
}
