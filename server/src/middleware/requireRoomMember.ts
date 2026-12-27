// Express types
import type { NextFunction, Request, Response } from "express";
// Rules for a room id
import { roomIdSchema } from "@/schemas/room.schema";
// Room logic
import { roomService } from "@/services/room.service";
// Type of the roles
import type { RoomRole } from "@/types/roles";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Builds a middleware that lets only room members continue.
// allowedRoles: the roles that may pass. Empty means any member.
export const requireRoomMember =
  (...allowedRoles: RoomRole[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    // Read the room id from the URL and check it
    const roomId = validate(roomIdSchema, req.params.roomId);
    // Get the user's role, or fail if they are not a member
    const role = await roomService.getRoleOrThrow(roomId, res.locals.userId);

    // Roles were given and the user does not have one of them
    if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
      // 403 = not allowed
      throw new AppError(403, "You do not have permission to do this");
    }

    // Keep the room id for the controller
    res.locals.roomId = roomId;
    // Keep the role for the controller
    res.locals.role = role;
    // Continue to the controller
    next();
  };
