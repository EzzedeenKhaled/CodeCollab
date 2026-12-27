// Express types
import type { Request, Response } from "express";
// Rules for invites, roles and user ids
import {
  inviteSchema,
  memberRoleSchema,
  userIdSchema,
} from "@/schemas/room.schema";
// Invitation logic
import { invitationService } from "@/services/invitation.service";
// Member logic
import { memberService } from "@/services/member.service";
// Applies member changes to open connections
import { syncRoomMembers } from "@/socket";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the members of a room
export const membersController = {
  // POST /invitations: invites someone by email
  async invite(req: Request, res: Response) {
    // Check the email and role
    const input = validate(inviteSchema, req.body);
    // Save the invitation and send the email
    await invitationService.invite(res.locals.roomId, res.locals.userId, input);
    // 201 = created
    res.status(201).json({ message: `Invitation sent to ${input.email}` });
  },

  // PATCH /members/:userId: changes a member's role
  async changeRole(req: Request, res: Response) {
    // Check the user id from the URL
    const userId = validate(userIdSchema, req.params.userId);
    // Check the new role
    const { role } = validate(memberRoleSchema, req.body);
    // Save the new role
    await memberService.changeRole(res.locals.roomId, userId, role);
    // Apply it right away to people who are online
    await syncRoomMembers(res.locals.roomId);
    // Tell the website it worked
    res.json({ message: "Role updated" });
  },

  // DELETE /members/:userId: removes a member
  async remove(req: Request, res: Response) {
    // Check the user id from the URL
    const userId = validate(userIdSchema, req.params.userId);
    // Delete the member
    await memberService.remove(res.locals.roomId, userId);
    // Send them out of the room if they are online
    await syncRoomMembers(res.locals.roomId);
    // Tell the website it worked
    res.json({ message: "Member removed" });
  },
  // POST /leave: the user leaves the room
  async leave(_req: Request, res: Response) {
    // Delete their own membership
    await memberService.leave(res.locals.roomId, res.locals.userId);
    // Update the people who are online
    await syncRoomMembers(res.locals.roomId);
    // Tell the website it worked
    res.json({ message: "You left the room" });
  },
};
