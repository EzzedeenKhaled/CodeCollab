// Node's tools for random values
import crypto from "node:crypto";
// Type of one database connection
import type { PoolClient } from "pg";
// Runs several queries as one unit
import { withTransaction } from "@/config/database";
// Queries for invitations
import { invitationRepository } from "@/repositories/invitation.repository";
// Queries for members
import { roomMemberRepository } from "@/repositories/roomMember.repository";
// Queries for rooms
import { roomRepository } from "@/repositories/room.repository";
// Queries for users
import { userRepository } from "@/repositories/user.repository";
// Type of a checked invitation
import type { InviteInput } from "@/schemas/room.schema";
// Sends emails
import { mailService } from "@/services/mail.service";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Finds a user, or fails if the account is gone
async function getUserOrThrow(userId: number) {
  // Read it from the database
  const user = await userRepository.findById(userId);
  // 401 = not logged in
  if (!user) throw new AppError(401, "Authentication required");
  // The user
  return user;
}

// Invitation logic
export const invitationService = {
  // Saves the invitation, then emails it. The invitee also sees it on their
  // dashboard, so a failed email does not stop the invitation.
  async invite(roomId: number, inviterId: number, input: InviteInput) {
    // Read the room and the inviter at the same time
    const [room, inviter] = await Promise.all([
      // The room
      roomRepository.findById(roomId),
      // The user who invites
      getUserOrThrow(inviterId),
    ]);
    // 404 = not found
    if (!room) throw new AppError(404, "Room not found");

    // No need to invite a member
    if (await roomMemberRepository.isMemberByEmail(roomId, input.email)) {
      // 409 = conflict
      throw new AppError(409, "This person is already in the room");
    }

    // Do the database steps together, or not at all
    await withTransaction(async (client) => {
      // Cancel older invitations for this email
      await invitationRepository.expirePending(roomId, input.email, client);
      // Save the new one
      await invitationRepository.create(
        {
          roomId,
          // Who invites
          invitedBy: inviterId,
          // Who is invited
          email: input.email,
          // Role they will get
          role: input.role,
          // Random secret code
          token: crypto.randomBytes(24).toString("hex"),
        },
        client,
      );
      // Send the email in the background
      mailService
        // Data shown in the email
        .sendInvitation({
          // Who gets it
          to: input.email,
          // Name of the room
          roomName: room.name,
          // Name of the inviter
          invitedBy: inviter.username,
          // Role they will get
          role: input.role,
        })
        // If it fails, only log it
        .catch((error) =>
          console.error("Sending invitation email failed:", error),
        );
    });
  },

  // My pending invitations
  async listMine(userId: number) {
    // We need the user's email
    const user = await getUserOrThrow(userId);
    // Find the invitations sent to it
    return invitationRepository.findPendingForEmail(user.email);
  },

  // The invitation must be for the logged-in user's email, still be pending
  // and not be expired. The user gets the invited role.
  async accept(userId: number, token: string) {
    // We need the user's email
    const user = await getUserOrThrow(userId);

    // Do all the steps together, or not at all
    return withTransaction(async (client) => {
      // Check that it can still be used
      const invitation = await this.findUsable(token, user.email, client);

      // Add the user to the room
      const member = await roomMemberRepository.add(
        invitation.roomId,
        userId,
        invitation.invitedRole,
        client,
      );
      // They were already in it
      if (!member) {
        // 409 = conflict
        throw new AppError(409, "You are already a member of this room");
      }

      // Mark it as accepted
      await invitationRepository.setStatus(invitation.id, "accepted", client);
      // The room to open, and the role
      return { roomId: invitation.roomId, role: member.role };
    });
  },

  // Refuses an invitation
  async decline(userId: number, token: string) {
    // We need the user's email
    const user = await getUserOrThrow(userId);

    // Do both steps together, or not at all
    await withTransaction(async (client) => {
      // Check that it can still be used
      const invitation = await this.findUsable(token, user.email, client);
      // Mark it as declined
      await invitationRepository.setStatus(invitation.id, "declined", client);
    });
  },

  // Finds an invitation and checks that this user can use it
  async findUsable(token: string, email: string, client: PoolClient) {
    // Read it and lock it
    const invitation = await invitationRepository.findByTokenForUpdate(
      token,
      client,
    );
    // 404 = not found
    if (!invitation) throw new AppError(404, "Invitation not found");

    // It was sent to someone else
    if (invitation.inviteeEmail !== email.toLowerCase()) {
      // 403 = not allowed
      throw new AppError(403, "This invitation was sent to another email");
    }
    // Already accepted, declined or replaced
    if (invitation.status !== "pending") {
      // 410 = gone
      throw new AppError(410, "This invitation is no longer valid");
    }
    // The 7 days are over
    if (invitation.expired) {
      // 410 = gone
      throw new AppError(410, "This invitation has expired");
    }
    // It can be used
    return invitation;
  },
};
