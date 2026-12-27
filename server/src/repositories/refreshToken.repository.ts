
// Database connections
import { pool, type Db } from "@/config/database";

// Database queries for refresh tokens
export const refreshTokenRepository = {
  // Saves a new token
  async create(
    // Who it belongs to
    userId: number,
    // Only the hash is stored, never the token itself
    tokenHash: string,
    // Pass a connection to run inside a transaction
    db: Db = pool,
  ): Promise<void> {
    // Insert it, valid for 7 days
    await db.query(
      // SQL: add a row that expires in 7 days
      `
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, NOW() + INTERVAL '7 days')
      `,
      // Values for $1, $2, in this order
      [userId, tokenHash],
    );
  },

  // Deletes one token and says how many were deleted (0 or 1)
  async deleteByTokenHash(tokenHash: string): Promise<number> {
    // Run the query
    const result = await pool.query(
      // SQL: delete the row with this hash
      `
      DELETE FROM refresh_tokens
      WHERE token_hash = $1
      `,
      // Value for $1
      [tokenHash],
    );

    // Number of deleted rows
    return result.rowCount ?? 0;
  },

  // Logs the user out everywhere, e.g. after a password change.
  async deleteAllForUser(userId: number, db: Db = pool): Promise<void> {
    // Delete all the user's tokens
    await db.query("DELETE FROM refresh_tokens WHERE user_id = $1", [userId]);
  },
};
