// Database connections
import { pool, type Db } from "@/config/database";
// Type of the roles
import type { RoomRole } from "@/types/roles";

// Database queries for room members
export const roomMemberRepository = {
  // One query, three outcomes:
  //   null              → the room does not exist
  //   { role: null }    → the room exists, but this user is not a member
  //   { role: "owner" } → member with that role
  async findRole(
    // Room to look in
    roomId: number,
    // User to look for
    userId: number,
    // Pass a connection to run inside a transaction
    db: Db = pool,
  ): Promise<{ role: RoomRole | null } | null> {
    // LEFT JOIN keeps the room even if the user is not a member
    const { rows } = await db.query(
      // SQL: the room, plus the role if the user is in it
      `SELECT m.role
       FROM rooms r
       LEFT JOIN room_members m ON m.room_id = r.id AND m.user_id = $2
       WHERE r.id = $1`,
      // Values for $1, $2, in this order
      [roomId, userId],
    );
    // The role, or null if there is no room
    return rows[0] ?? null;
  },

  // Is someone with this email already in the room?
  async isMemberByEmail(roomId: number, email: string) {
    // Look for a member with this email
    const { rowCount } = await pool.query(
      // SQL: a member of this room with this email
      `SELECT 1 FROM room_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.room_id = $1 AND u.email = $2`,
      // Values for $1, $2, in this order
      [roomId, email],
    );
    // True if one was found
    return (rowCount ?? 0) > 0;
  },

  // Returns null when the user is already a member (unique room_id + user_id).
  async add(roomId: number, userId: number, role: RoomRole, db: Db = pool) {
    // ON CONFLICT DO NOTHING: no error if they are already in the room
    const { rows } = await db.query(
      // SQL: add a row, or do nothing if it exists
      `INSERT INTO room_members (room_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (room_id, user_id) DO NOTHING
       RETURNING role`,
      // Values for $1, $2, $3, in this order
      [roomId, userId, role],
    );
    // Empty when nothing was added
    const row = rows[0];
    // They were already a member
    if (!row) return null;
    // The role they got
    return { role: row.role as RoomRole };
  },

  // Changes a member's role
  async updateRole(roomId: number, userId: number, role: RoomRole) {
    // Run the query
    await pool.query(
      // SQL: change the role of this member
      "UPDATE room_members SET role = $3 WHERE room_id = $1 AND user_id = $2",
      // Values for $1, $2, $3, in this order
      [roomId, userId, role],
    );
  },

  // Removes a member from a room
  async remove(roomId: number, userId: number) {
    // Run the query
    await pool.query(
      // SQL: delete this member of this room
      "DELETE FROM room_members WHERE room_id = $1 AND user_id = $2",
      // Values for $1, $2, in this order
      [roomId, userId],
    );
  },
};
