import { FastifyRequest, FastifyReply } from "fastify";
import { ZodSchema, ZodError } from "zod";
import { ValidationError } from "../errors/base.error";

export function validateBody<T>(schema: ZodSchema<T>) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> => {
    try {
      const validated = schema.parse(request.body);
      request.body = validated;
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {};

        for (const issue of error.issues) {
          const path = issue.path.join(".") || "body";
          if (!errors[path]) {
            errors[path] = [];
          }
          errors[path].push(issue.message);
        }

        throw new ValidationError(errors);
      }
      throw error;
    }
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> => {
    try {
      const validated = schema.parse(request.query);
      request.query = validated as typeof request.query;
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {};

        for (const issue of error.issues) {
          const path = issue.path.join(".") || "query";
          if (!errors[path]) {
            errors[path] = [];
          }
          errors[path].push(issue.message);
        }

        throw new ValidationError(errors);
      }
      throw error;
    }
  };
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> => {
    try {
      const validated = schema.parse(request.params);
      request.params = validated as typeof request.params;
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {};

        for (const issue of error.issues) {
          const path = issue.path.join(".") || "params";
          if (!errors[path]) {
            errors[path] = [];
          }
          errors[path].push(issue.message);
        }

        throw new ValidationError(errors);
      }
      throw error;
    }
  };
}
