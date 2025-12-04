import { FastifyRequest, FastifyReply } from "fastify";
import { UnauthorizedError } from "../errors/base.error";
import { AccessTokenPayload } from "../../modules/auth/auth.types";

// Extend FastifyRequest to include user
declare module "fastify" {
  interface FastifyRequest {
    user: {
      id: string;
      username: string;
      email: string;
    };
  }
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    // Get token from Authorization header
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing or invalid authorization header");
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token
    const payload = await request.jwtVerify<AccessTokenPayload>();

    if (payload.type !== "access") {
      throw new UnauthorizedError("Invalid token type");
    }

    // Attach user to request
    request.user = {
      id: payload.id,
      username: payload.username,
      email: payload.email,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired token");
  }
}

// Optional auth - doesn't fail if no token, just doesn't set user
export async function optionalAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return; // No auth, but that's ok
    }

    const token = authHeader.substring(7);
    const payload = await request.jwtVerify<AccessTokenPayload>();

    if (payload.type === "access") {
      request.user = {
        id: payload.id,
        username: payload.username,
        email: payload.email,
      };
    }
  } catch {
    // Invalid token, but optional so we continue without user
  }
}
