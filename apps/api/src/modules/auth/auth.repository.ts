import { query, transaction } from "../../config/database";
import { Session, AuthUser } from "./auth.types";

interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  display_name: string;
  avatar_url: string | null;
  is_verified: boolean;
  created_at: Date;
}

interface SessionRow {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  user_agent: string | null;
  ip_address: string | null;
  expires_at: Date;
  created_at: Date;
}

export const authRepository = {
  // Find user by email (for login)
  async findUserByEmail(
    email: string
  ): Promise<(AuthUser & { passwordHash: string }) | null> {
    const result = await query<UserRow>(
      `SELECT id, username, email, password_hash, display_name, avatar_url, is_verified
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      passwordHash: row.password_hash,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    };
  },

  // Find user by username
  async findUserByUsername(username: string): Promise<AuthUser | null> {
    const result = await query<UserRow>(
      `SELECT id, username, email, display_name, avatar_url, is_verified
       FROM users
       WHERE username = $1`,
      [username]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    };
  },

  // Find user by ID
  async findUserById(id: string): Promise<AuthUser | null> {
    const result = await query<UserRow>(
      `SELECT id, username, email, display_name, avatar_url, is_verified
       FROM users
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    };
  },

  // Check if email exists
  async emailExists(email: string): Promise<boolean> {
    const result = await query("SELECT 1 FROM users WHERE email = $1", [email]);
    return result.rows.length > 0;
  },

  // Check if username exists
  async usernameExists(username: string): Promise<boolean> {
    const result = await query("SELECT 1 FROM users WHERE username = $1", [
      username,
    ]);
    return result.rows.length > 0;
  },

  // Create new user
  async createUser(data: {
    username: string;
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<AuthUser> {
    const result = await query<UserRow>(
      `INSERT INTO users (username, email, password_hash, display_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, display_name, avatar_url, is_verified`,
      [data.username, data.email, data.passwordHash, data.displayName]
    );

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    };
  },

  // Create session
  async createSession(data: {
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): Promise<Session> {
    const result = await query<SessionRow>(
      `INSERT INTO sessions (user_id, refresh_token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, user_id, refresh_token_hash, user_agent, ip_address, expires_at, created_at`,
      [
        data.userId,
        data.refreshTokenHash,
        data.userAgent,
        data.ipAddress,
        data.expiresAt,
      ]
    );

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      refreshTokenHash: row.refresh_token_hash,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
    };
  },

  // Find session by ID
  async findSessionById(sessionId: string): Promise<Session | null> {
    const result = await query<SessionRow>(
      `SELECT id, user_id, refresh_token_hash, user_agent, ip_address, expires_at, created_at
       FROM sessions
       WHERE id = $1 AND expires_at > NOW()`,
      [sessionId]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      refreshTokenHash: row.refresh_token_hash,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
    };
  },

  // Delete session (logout)
  async deleteSession(sessionId: string): Promise<void> {
    await query("DELETE FROM sessions WHERE id = $1", [sessionId]);
  },

  // Delete all sessions for user (logout everywhere)
  async deleteAllUserSessions(userId: string): Promise<void> {
    await query("DELETE FROM sessions WHERE user_id = $1", [userId]);
  },

  // Update session with new refresh token hash (rotation)
  async updateSessionToken(
    sessionId: string,
    newRefreshTokenHash: string,
    newExpiresAt: Date
  ): Promise<void> {
    await query(
      `UPDATE sessions 
       SET refresh_token_hash = $2, expires_at = $3
       WHERE id = $1`,
      [sessionId, newRefreshTokenHash, newExpiresAt]
    );
  },

  // Cleanup expired sessions
  async deleteExpiredSessions(): Promise<number> {
    const result = await query("DELETE FROM sessions WHERE expires_at < NOW()");
    return result.rowCount || 0;
  },
};
