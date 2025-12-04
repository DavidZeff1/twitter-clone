import { FastifyInstance } from "fastify";
import { AuthController } from "./auth.controller";
import { createAuthService } from "./auth.service";
import { registerSchema, loginSchema, refreshTokenSchema } from "./auth.schema";
import { validateBody } from "../../shared/middleware/validation.middleware";
import { authMiddleware } from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const authService = createAuthService(app);
  const controller = new AuthController(authService);

  // Register
  app.post(
    "/register",
    {
      preHandler: [validateBody(registerSchema)],
    },
    controller.register.bind(controller)
  );

  // Login
  app.post(
    "/login",
    {
      preHandler: [validateBody(loginSchema)],
    },
    controller.login.bind(controller)
  );

  // Refresh tokens
  app.post("/refresh", controller.refresh.bind(controller));

  // Logout
  app.post("/logout", controller.logout.bind(controller));

  // Logout from all devices (requires auth)
  app.post(
    "/logout-all",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      controller.logoutAll(request as AuthenticatedRequest, reply)
  );

  // Get current user (requires auth)
  app.get(
    "/me",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) => controller.me(request as AuthenticatedRequest, reply)
  );
}
