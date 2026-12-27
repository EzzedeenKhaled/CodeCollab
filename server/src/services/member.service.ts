// Queries for members
import { roomMemberRepository } from "@/repositories/roomMember.repository";
// The roles in a room
import { RoomRole } from "@/types/roles";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Only the owner reaches these (checked in the route). The owner's own
// membership can't be changed, so a room always keeps its owner.
async function getOtherMemberRole(roomId: number, userId: number) {
  // Read the role from the database
  const result = await roomMemberRepository.findRole(roomId, userId);
  // 404 = not found
  if (!result?.role) throw new AppError(404, "Member not found");
  // The owner can't be changed or removed
  if (result.role === RoomRole.Owner) {
    // 400 = bad request
    throw new AppError(400, "The owner's role can't be changed");
  }
  // The current role
  return result.role;
}

// Member logic
export const memberService = {
  // Gives a member another role
  async changeRole(roomId: number, userId: number, role: RoomRole) {
    // Stop if it is the owner or not a member
    await getOtherMemberRole(roomId, userId);
    // Save the new role
    await roomMemberRepository.updateRole(roomId, userId, role);
  },

  // Removes a member
  async remove(roomId: number, userId: number) {
    // Stop if it is the owner or not a member
    await getOtherMemberRole(roomId, userId);
    // Delete the membership
    await roomMemberRepository.remove(roomId, userId);
  },
  // The user leaves by themselves
  async leave(roomId: number, userId: number) {
    // Read their role
    const result = await roomMemberRepository.findRole(roomId, userId);
    // A room can't be without its owner
    if (result?.role === RoomRole.Owner) {
      // 403 = not allowed
      throw new AppError(
        403,
        "The owner can't leave the room. Delete it instead.",
      );
    }
    // Delete the membership
    await roomMemberRepository.remove(roomId, userId);
  },
};
