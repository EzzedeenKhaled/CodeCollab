// Database connections
import { pool, type Db } from "@/config/database";
// Types of the checked form and filters
import type { PublicRoomsQuery, RoomFormInput } from "@/schemas/room.schema";

// Public rooms shown per page
export const PUBLIC_PAGE_SIZE = 9;

// Members of room "r" as JSON: [{ userId, username, role }]
const MEMBERS_JSON = `COALESCE((
  SELECT json_agg(
    json_build_object('userId', u.id, 'username', u.username, 'role', rm.role)
    ORDER BY rm.joined_at
  )
  FROM room_members rm
  JOIN users u ON u.id = rm.user_id
  WHERE rm.room_id = r.id
), '[]'::json)`;

// Turns a database row into the object the app uses
function toRoom(row: Record<string, any>) {
  return {
    // Room id
    id: row.id as number,
    // Id of the owner
    createdBy: row.created_by as number,
    // Room name
    name: row.name as string,
    // Description, may be empty
    description: row.description as string | null,
    // Programming language
    mainLanguage: row.main_language as string,
    // Who can find the room
    visibility: row.visibility as "public" | "private",
    // The saved code
    code: row.code as string,
  };
}

// First code in a new room, by language
const STARTER_CODE = {
  // For JavaScript rooms
  javascript: 'console.log("Hello, World!");',
  // For Python rooms
  python: 'print("Hello, World!")',
} as const;

// Database queries for rooms
export const roomRepository = {
  // One room with its members
  async findById(id: number, db: Db = pool) {
    // Run the query
    const { rows } = await db.query(
      // SQL: the room, with its members as a JSON list
      `SELECT r.*, ${MEMBERS_JSON} AS members FROM rooms r WHERE r.id = $1`,
      // Value for $1
      [id],
    );
    // Ids are unique, so there is at most one
    const row = rows[0];
    // No room with this id
    if (!row) return null;
    // The room and its members
    return { ...toRoom(row), members: row.members };
  },

  // All rooms a user is in, last updated first
  async findForUser(userId: number) {
    // Start from their memberships, then get each room
    const { rows } = await pool.query(
      // SQL: the user's rooms, with their role and all the members
      `SELECT r.*, m.role, ${MEMBERS_JSON} AS members
       FROM room_members m
       JOIN rooms r ON r.id = m.room_id
       WHERE m.user_id = $1
       ORDER BY r.updated_at DESC`,
      // Value for $1
      [userId],
    );
    // Turn the rows into the objects the app uses
    return rows.map((row) => ({
      // The room itself
      ...toRoom(row),
      // The user's role in it
      role: row.role,
      // Everyone in it
      members: row.members,
    }));
  },

  // One page of public rooms, with the caller's role when they are a member.
  async findPublic(query: PublicRoomsQuery, userId: number) {
    // % means "any text", so it matches anywhere in the name or description
    const search = query.search ? `%${query.search}%` : null;
    // Also counts the members of each room, and all matching rooms (total).
    // A filter that is NULL is ignored.
    const { rows } = await pool.query(
      // SQL: public rooms that match the filters, one page of them
      `SELECT r.*, u.username AS owner_name,
         (SELECT COUNT(*) FROM room_members WHERE room_id = r.id)::int AS member_count,
         (SELECT role FROM room_members WHERE room_id = r.id AND user_id = $1) AS my_role,
         COUNT(*) OVER()::int AS total
       FROM rooms r
       JOIN users u ON u.id = r.created_by
       WHERE r.visibility = 'public'
         AND ($2::text IS NULL OR r.name ILIKE $2 OR r.description ILIKE $2)
         AND ($3::text IS NULL OR r.main_language = $3)
       ORDER BY r.updated_at DESC
       LIMIT $4 OFFSET $5`,
      [
        userId,
        search,
        // null = any language
        query.language ?? null,
        PUBLIC_PAGE_SIZE,
        // How many rooms to skip for this page
        (query.page - 1) * PUBLIC_PAGE_SIZE,
      ],
    );

    // Turn the rows into the objects the app uses
    const rooms = rows.map((row) => ({
      // The room itself
      ...toRoom(row),
      // Name of the owner
      ownerName: row.owner_name as string,
      // How many members it has
      memberCount: row.member_count as number,
      // The user's role, or null if they are not a member
      myRole: row.my_role as string | null,
    }));
    // This page, and how many rooms there are in total
    return { rooms, total: (rows[0]?.total as number) ?? 0 };
  },

  // Numbers for the dashboard
  async getStatsForUser(userId: number) {
    // Four counts in one query: rooms owned, rooms joined, comments written
    // this week, and comments by others this week in the user's rooms
    const { rows } = await pool.query(
      // SQL: each inner SELECT counts one thing
      `SELECT
         (SELECT COUNT(*) FROM room_members WHERE user_id = $1 AND role = 'owner')::int AS owned,
         (SELECT COUNT(*) FROM room_members WHERE user_id = $1 AND role <> 'owner')::int AS joined,
         (SELECT COUNT(*) FROM code_comments
           WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '7 days')::int AS comments_this_week,
         (SELECT COUNT(*) FROM code_comments cc
            JOIN rooms r ON r.id = cc.room_id
           WHERE r.created_by = $1 AND cc.user_id <> $1
             AND cc.created_at >= NOW() - INTERVAL '7 days')::int AS comments_on_your_rooms`,
      // Value for $1
      [userId],
    );
    // The query always returns one row
    const row = rows[0];
    return {
      // Rooms I own
      owned: row.owned,
      // Rooms I joined
      joined: row.joined,
      // Comments I wrote in the last 7 days
      commentsThisWeek: row.comments_this_week,
      // Comments others wrote in my rooms in the last 7 days
      commentsOnYourRooms: row.comments_on_your_rooms,
    };
  },

  // Room names are unique for the whole site, ignoring upper/lower case.
  async nameExists(name: string, exceptRoomId = 0, db: Db = pool) {
    // Skip the room being edited, so it can keep its own name
    const result = await db.query(
      // SQL: a room with this name, but not the given one
      "SELECT 1 FROM rooms WHERE LOWER(name) = LOWER($1) AND id <> $2",
      // Values for $1, $2, in this order
      [name, exceptRoomId],
    );
    // True if another room has the name
    return (result.rowCount ?? 0) > 0;
  },

  // Saves a new room
  async create(userId: number, input: RoomFormInput, db: Db = pool) {
    // Insert it and get the full row back
    const { rows } = await db.query(
      // SQL: add a row and give it back
      `INSERT INTO rooms (created_by, name, description, main_language, visibility, code)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        userId,
        input.name,
        input.description,
        input.mainLanguage,
        input.visibility,
        // Start with the example for its language
        STARTER_CODE[input.mainLanguage],
      ],
    );
    // Convert the new row
    return toRoom(rows[0]);
  },

  // Saves the edited details of a room
  async update(id: number, input: RoomFormInput) {
    // Also sets the "last updated" time
    await pool.query(
      // SQL: change the details of this room
      `UPDATE rooms
       SET name = $2, description = $3, main_language = $4,
           visibility = $5, updated_at = NOW()
       WHERE id = $1`,
      // Values for $1, $2, $3, $4, $5, in this order
      [id, input.name, input.description, input.mainLanguage, input.visibility],
    );
  },

  // Saves the code of a room
  async saveCode(id: number, code: string) {
    // Also sets the "last updated" time
    await pool.query(
      // SQL: replace the code of this room
      "UPDATE rooms SET code = $2, updated_at = NOW() WHERE id = $1",
      // Values for $1, $2, in this order
      [id, code],
    );
  },

  // Deletes a room, with its members, messages and comments
  async delete(id: number) {
    // The database deletes the related rows by itself (ON DELETE CASCADE)
    await pool.query("DELETE FROM rooms WHERE id = $1", [id]);
  },
};
