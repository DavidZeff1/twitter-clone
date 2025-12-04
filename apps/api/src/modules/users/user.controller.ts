import { FastifyRequest, FastifyReply } from "fastify";
import { userService } from "./user.service";
import {
  UpdateProfileSchema,
  GetUserByUsernameSchema,
  SearchUsersSchema,
} from "./user.schema";
import { AuthenticatedRequest } from "../../shared/types/common.types";

export const userController = {
  async getByUsername(
    request: FastifyRequest<{ Params: GetUserByUsernameSchema }>,
    reply: FastifyReply
  ) {
    const { username } = request.params;
    const currentUserId = request.user?.id;

    const profile = await userService.getProfileByUsername(
      username,
      currentUserId
    );

    return reply.send({
      success: true,
      data: { user: profile },
    });
  },

  async getById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) {
    const { id } = request.params;
    const currentUserId = request.user?.id;

    const profile = await userService.getProfileById(id, currentUserId);

    return reply.send({
      success: true,
      data: { user: profile },
    });
  },

  async getOwnProfile(request: AuthenticatedRequest, reply: FastifyReply) {
    const profile = await userService.getOwnProfile(request.user.id);

    return reply.send({
      success: true,
      data: { user: profile },
    });
  },

  async updateProfile(
    request: AuthenticatedRequest & { Body: UpdateProfileSchema },
    reply: FastifyReply
  ) {
    const updated = await userService.updateProfile(
      request.user.id,
      request.body
    );

    return reply.send({
      success: true,
      data: { user: updated },
    });
  },

  async searchUsers(
    request: FastifyRequest<{ Querystring: SearchUsersSchema }>,
    reply: FastifyReply
  ) {
    const { q, limit, cursor } = request.query;

    const result = await userService.searchUsers(q, limit, cursor);

    return reply.send({
      success: true,
      data: { users: result.users },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getSuggestedUsers(request: AuthenticatedRequest, reply: FastifyReply) {
    const users = await userService.getSuggestedUsers(request.user.id);

    return reply.send({
      success: true,
      data: { users },
    });
  },
};
