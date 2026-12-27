// Runs several queries as one unit
import { withTransaction } from "@/config/database";
// Page size, and queries for rooms
import {
  PUBLIC_PAGE_SIZE,
  roomRepository,
} from "@/repositories/room.repository";
// Queries for members
import { roomMemberRepository } from "@/repositories/roomMember.repository";
// Types of the checked form and filters
import type { PublicRoomsQuery, RoomFormInput } from "@/schemas/room.schema";
// The roles in a room
import { RoomRole } from "@/types/roles";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Message used in two places
const NAME_TAKEN = "A room with this name already exists. Pick another name.";

// The check gives a clear message. The unique index in the database is what
// really guarantees it, so a race between two requests ends here as well.
async function withUniqueName<T>(
  // Name to check
  name: string,
  // Room to ignore (the one being edited), or 0
  exceptRoomId: number,
  // Saves the room
  work: () => Promise<T>,
) {
  // Another room has this name
  if (await roomRepository.nameExists(name, exceptRoomId)) {
    // 409 = conflict
    throw new AppError(409, NAME_TAKEN);
  }
  try {
    // Save the room
    return await work();
  } catch (error) {
    // Details of the PostgreSQL error
    const { code, constraint } = error as {
      // Type of the error
      code?: string;
      // Which rule was broken
      constraint?: string;
    };
    // Someone took the name at the same moment
    if (code === "23505" && constraint === "rooms_name_unique") {
      // 409 = conflict
      throw new AppError(409, NAME_TAKEN);
    }
    // Any other error is passed on
    throw error;
  }
}

// Room logic
export const roomService = {
  // The user's role in a room, or an error
  async getRoleOrThrow(roomId: number, userId: number): Promise<RoomRole> {
    // Read it from the database
    const result = await roomMemberRepository.findRole(roomId, userId);

    // 404 = not found
    if (!result) throw new AppError(404, "Room not found");
    // The room exists, but the user is not in it
    if (!result.role) {
      // 403 = not allowed
      throw new AppError(403, "You are not a member of this room");
    }
    // The role
    return result.role;
  },

  // One room, or an error
  async getRoom(roomId: number) {
    // Read it from the database
    const room = await roomRepository.findById(roomId);
    // 404 = not found
    if (!room) throw new AppError(404, "Room not found");
    // The room
    return room;
  },

  // All rooms the user is in
  async listMyRooms(userId: number) {
    // Read them from the database
    return roomRepository.findForUser(userId);
  },

  // Numbers for the dashboard
  async getStats(userId: number) {
    // Count them in the database
    return roomRepository.getStatsForUser(userId);
  },

  // One page of public rooms
  async listPublic(query: PublicRoomsQuery, userId: number) {
    // The rooms, and how many match in total
    const { rooms, total } = await roomRepository.findPublic(query, userId);
    return {
      rooms,
      // Current page
      page: query.page,
      // Number of pages, at least 1
      totalPages: Math.max(1, Math.ceil(total / PUBLIC_PAGE_SIZE)),
    };
  },

  // The creator becomes the owner in the same transaction.
  async createRoom(userId: number, input: RoomFormInput) {
    // Check the name first. 0 = there is no room to ignore.
    return withUniqueName(input.name, 0, () =>
      // Do both steps together, or not at all
      withTransaction(async (client) => {
        // Save the room
        const room = await roomRepository.create(userId, input, client);
        // Add the creator as owner
        await roomMemberRepository.add(room.id, userId, RoomRole.Owner, client);
        // The new room
        return room;
      }),
    );
  },

  // Edits a room
  async updateRoom(roomId: number, input: RoomFormInput) {
    // Check the name, ignoring this room
    await withUniqueName(input.name, roomId, () =>
      // Save the changes
      roomRepository.update(roomId, input),
    );
    // Read it again and return it
    return this.getRoom(roomId);
  },

  // Deletes a room
  async deleteRoom(roomId: number) {
    // Delete it from the database
    await roomRepository.delete(roomId);
  },

  // Anyone can join a public room, always as a guest.
  async joinPublicRoom(roomId: number, userId: number) {
    // Find the room, or fail
    const room = await this.getRoom(roomId);
    // Private rooms need an invitation
    if (room.visibility !== "public") {
      // 403 = not allowed
      throw new AppError(403, "This room is private. You need an invitation.");
    }

    // Add the user as a guest
    const member = await roomMemberRepository.add(
      roomId,
      userId,
      RoomRole.Guest,
    );
    // 409 = conflict
    if (!member) throw new AppError(409, "You are already in this room");
    // The room and the role
    return { room, role: member.role };
  },
};
