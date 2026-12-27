// Database connections
import { pool } from "@/config/database";

// How many old messages to load
const HISTORY_LIMIT = 50;

// Turns a database row into the object the app uses
function toMessage(row: Record<string, any>) {
  return {
    // Message id
    id: row.id as number,
    // Who sent it
    userId: row.user_id as number,
    // Name of the sender
    username: row.username as string,
    // What it says
    text: row.message as string,
  };
}

// Database queries for chat messages
export const messageRepository = {
  // The latest messages of a room
  async findRecent(roomId: number) {
    // Take the newest 50, then sort them from old to new
    const { rows } = await pool.query(
      // SQL: the inner query takes the newest, the outer one sorts them
      `SELECT * FROM (
         SELECT m.id, m.user_id, m.message, m.created_at, u.username
         FROM room_messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.room_id = $1
         ORDER BY m.created_at DESC
         LIMIT $2
       ) recent
       ORDER BY created_at`,
      // Values for $1, $2, in this order
      [roomId, HISTORY_LIMIT],
    );
    // Convert every row
    return rows.map(toMessage);
  },

  // Saves a new message
  async create(roomId: number, userId: number, text: string) {
    // Insert it and get it back with the sender's name, in one query
    const { rows } = await pool.query(
      // SQL: add the message, then join users for the name
      `WITH inserted AS (
         INSERT INTO room_messages (room_id, user_id, message)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, message
       )
       SELECT inserted.*, u.username
       FROM inserted JOIN users u ON u.id = inserted.user_id`,
      // Values for $1, $2, $3, in this order
      [roomId, userId, text],
    );
    // Convert the new row
    return toMessage(rows[0]);
  },
};
