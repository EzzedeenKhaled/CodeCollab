// Database connections
import { pool, type Db } from "@/config/database";

// Database queries for password reset links
export const passwordResetRepository = {
  // A user has one working link at a time: asking again replaces it.
  async replaceForUser(userId: number, tokenHash: string, db: Db = pool) {
    // Delete the old link
    await db.query("DELETE FROM password_reset_tokens WHERE user_id = $1", [
      userId,
    ]);
    // Save the new one, valid for 1 hour. Only the hash is stored.
    await db.query(
      // SQL: add a row that expires in 1 hour
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      // Values for $1, $2, in this order
      [userId, tokenHash],
    );
  },

  // Was a link requested in the last minute?
  async wasRequestedRecently(userId: number): Promise<boolean> {
    // Look for a link newer than 1 minute
    const result = await pool.query(
      // SQL: this user's link, if created less than 1 minute ago
      `SELECT 1 FROM password_reset_tokens
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '1 minute'`,
      // Value for $1
      [userId],
    );
    // True if one was found
    return (result.rowCount ?? 0) > 0;
  },

  // Uses the token up. Returns the user it belongs to, or null when the
  // token is unknown, already used or expired.
  async consume(tokenHash: string, db: Db = pool): Promise<number | null> {
    // Delete the token and get its data back, in one step
    const result = await db.query(
      // SQL: delete the row and say if it was still valid
      `DELETE FROM password_reset_tokens
       WHERE token_hash = $1
       RETURNING user_id, expires_at > NOW() AS valid`,
      // Value for $1
      [tokenHash],
    );
    // Empty when the token is unknown or already used
    const row = result.rows[0];
    // Return the user id only if it had not expired
    return row?.valid ? (row.user_id as number) : null;
  },
};
