// Database connections
import { pool, type Db } from "@/config/database";
// Type of the roles
import type { RoomRole } from "@/types/roles";

// The states an invitation can be in
export type InvitationStatus = "pending" | "accepted" | "declined" | "expired";

// Data needed to create an invitation
type NewInvitation = {
  // Room to join
  roomId: number;
  // Id of the user who invites
  invitedBy: number;
  // Who is invited
  email: string;
  // Role they will get
  role: RoomRole;
  // Secret code of the invitation
  token: string;
};

// Database queries for invitations
export const invitationRepository = {
  // The invitation works for 7 days.
  async create(input: NewInvitation, db: Db = pool) {
    // Insert the invitation, expiring 7 days from now
    await db.query(
      // SQL: add a row that expires in 7 days
      `INSERT INTO invitations
         (room_id, invited_by, invitee_email, invited_role, token, expires_at)
       VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days')`,
      // Values for $1, $2, $3, $4, $5, in this order
      [input.roomId, input.invitedBy, input.email, input.role, input.token],
    );
  },

  // An old pending invite for the same email stops working once a new one is sent.
  async expirePending(roomId: number, email: string, db: Db = pool) {
    // Mark the old pending invitations as expired
    await db.query(
      // SQL: only this room and email, and only if still pending
      `UPDATE invitations SET status = 'expired'
       WHERE room_id = $1 AND invitee_email = $2 AND status = 'pending'`,
      // Values for $1, $2, in this order
      [roomId, email],
    );
  },

  // Locks the invitation row so two requests can't use it at the same time.
  async findByTokenForUpdate(token: string, db: Db = pool) {
    // FOR UPDATE makes other requests wait until this one is done
    const { rows } = await db.query(
      // SQL: get the row, check if it has expired, and lock it
      `SELECT id, room_id, invitee_email, invited_role, status,
              expires_at <= NOW() AS expired
       FROM invitations
       WHERE token = $1
       FOR UPDATE`,
      // Value for $1
      [token],
    );
    // At most one invitation has this token
    const row = rows[0];
    // No invitation with this token
    if (!row) return null;
    // Turn the row into the object the app uses
    return {
      // Invitation id
      id: row.id as number,
      // Room to join
      roomId: row.room_id as number,
      // Who was invited
      inviteeEmail: row.invitee_email as string,
      // Role they will get
      invitedRole: row.invited_role as RoomRole,
      // Current state
      status: row.status as InvitationStatus,
      // True when the 7 days are over
      expired: row.expired as boolean,
    };
  },

  // Pending, unexpired invitations for one email, newest first.
  async findPendingForEmail(email: string) {
    // Join rooms and users to get the room name and the inviter's name
    const { rows } = await pool.query(
      // SQL: only pending and not expired, newest first
      `SELECT i.token, i.invited_role,
              r.id AS room_id, r.name AS room_name, u.username AS invited_by
       FROM invitations i
       JOIN rooms r ON r.id = i.room_id
       JOIN users u ON u.id = i.invited_by
       WHERE i.invitee_email = $1
         AND i.status = 'pending'
         AND i.expires_at > NOW()
       ORDER BY i.created_at DESC`,
      // Value for $1
      [email],
    );
    // Turn the rows into the objects the app uses
    return rows.map((row) => ({
      // Code used to accept or decline
      token: row.token as string,
      // Role they will get
      role: row.invited_role as RoomRole,
      // Room to join
      roomId: row.room_id as number,
      // Name of the room
      roomName: row.room_name as string,
      // Name of the user who invited them
      invitedBy: row.invited_by as string,
    }));
  },

  // Changes the state of an invitation
  async setStatus(id: number, status: InvitationStatus, db: Db = pool) {
    // Run the query
    await db.query("UPDATE invitations SET status = $2 WHERE id = $1", [
      id,
      status,
    ]);
  },
};
