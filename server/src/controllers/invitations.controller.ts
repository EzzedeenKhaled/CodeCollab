// Express types
import type { Request, Response } from "express";
// Rules for an invitation code
import { invitationTokenSchema } from "@/schemas/room.schema";
// Invitation logic
import { invitationService } from "@/services/invitation.service";
// Sends a live event to a room
import { notifyRoom } from "@/socket";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the invitations a user received
export const invitationsController = {
  // GET /invitations: my pending invitations
  async listMine(_req: Request, res: Response) {
    // Read them from the database
    const invitations = await invitationService.listMine(res.locals.userId);
    // Send them
    res.json({ invitations });
  },

  // POST /invitations/:token/accept
  async accept(req: Request, res: Response) {
    // Check the code from the URL
    const token = validate(invitationTokenSchema, req.params.token);
    // Accept it and join the room
    const result = await invitationService.accept(res.locals.userId, token);
    // Tell the room that it has a new member
    notifyRoom(result.roomId, "members:changed");
    // Send the room id and the role
    res.status(201).json(result);
  },

  // POST /invitations/:token/decline
  async decline(req: Request, res: Response) {
    // Check the code from the URL
    const token = validate(invitationTokenSchema, req.params.token);
    // Mark it as declined
    await invitationService.decline(res.locals.userId, token);
    // Tell the website it worked
    res.json({ message: "Invitation declined" });
  },
};
