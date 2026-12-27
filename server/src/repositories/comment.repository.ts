// Database connections
import { pool } from "@/config/database";

// Shared start of the queries: a comment with its author's name
const SELECT_COMMENT = `
  SELECT c.id, c.room_id, c.user_id, c.line_number, c.comment_text,
         u.username
  FROM code_comments c
  JOIN users u ON u.id = c.user_id`;

// Turns a database row into the object the app uses
function toComment(row: Record<string, any>) {
  return {
    // Comment id
    id: row.id as number,
    // Room it belongs to
    roomId: row.room_id as number,
    // Who wrote it
    userId: row.user_id as number,
    // Name of the author
    username: row.username as string,
    // Line of code it is about
    lineNumber: row.line_number as number,
    // What it says
    text: row.comment_text as string,
  };
}

// Database queries for comments
export const commentRepository = {
  // All comments of a room, sorted by line, then by date
  async findForRoom(roomId: number) {
    // Run the query
    const { rows } = await pool.query(
      // SQL: only this room, sorted by line number, then by date
      `${SELECT_COMMENT} WHERE c.room_id = $1
       ORDER BY c.line_number, c.created_at`,
      // Value for $1
      [roomId],
    );
    // Convert every row
    return rows.map(toComment);
  },

  // One comment by its id
  async findById(id: number) {
    // Run the query
    const { rows } = await pool.query(`${SELECT_COMMENT} WHERE c.id = $1`, [
      id,
    ]);
    // The comment, or null if there is none
    return rows[0] ? toComment(rows[0]) : null;
  },

  // Saves a new comment
  async create(roomId: number, userId: number, line: number, text: string) {
    // Insert it and get its new id
    const { rows } = await pool.query(
      // SQL: add a row and give back its new id
      `INSERT INTO code_comments (room_id, user_id, line_number, comment_text)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      // Values for $1, $2, $3, $4, in this order
      [roomId, userId, line, text],
    );
    // Read it again, to include the author's name
    return this.findById(rows[0].id);
  },

  // Deletes a comment
  async delete(id: number) {
    // Run the query
    await pool.query("DELETE FROM code_comments WHERE id = $1", [id]);
  },
};
