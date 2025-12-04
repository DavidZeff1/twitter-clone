import { FastifyRequest, FastifyReply } from "fastify";

// Authenticated request with user info
export interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    username: string;
    email: string;
  };
}

// Standard API response format
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    pagination?: {
      cursor?: string;
      hasMore: boolean;
      total?: number;
    };
  };
}

// Route handler type
export type RouteHandler<T = unknown> = (
  request: FastifyRequest,
  reply: FastifyReply
) => Promise<ApiResponse<T>>;

// Authenticated route handler type
export type AuthRouteHandler<T = unknown> = (
  request: AuthenticatedRequest,
  reply: FastifyReply
) => Promise<ApiResponse<T>>;
