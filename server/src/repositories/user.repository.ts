// Database connections
import { pool, type Db } from "@/config/database";
// The user class
import { User } from "@/models/user.model";

// Turns a database row into a User
const toUser = (row: Record<string, any>) =>
  // The password hash is left out
  new User(row.id, row.username, row.email);

// Database queries for users
export const userRepository = {
  // Is the email used by someone else?
  async emailExists(email: string, exceptUserId = 0): Promise<boolean> {
    // Skip the given user, so they can keep their own email
    const result = await pool.query(
      // SQL: a user with this email, but not the given one
      "SELECT 1 FROM users WHERE email = $1 AND id <> $2",
      // Values for $1, $2, in this order
      [email, exceptUserId],
    );
    // True if one was found
    return (result.rowCount ?? 0) > 0;
  },

  // Is the username used by someone else? Ignores upper/lower case.
  async usernameExists(username: string, exceptUserId = 0): Promise<boolean> {
    // Skip the given user, so they can keep their own name
    const result = await pool.query(
      // SQL: a user with this name, but not the given one
      "SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) AND id <> $2",
      // Values for $1, $2, in this order
      [username, exceptUserId],
    );
    // True if one was found
    return (result.rowCount ?? 0) > 0;
  },

  // Saves a new user
  async create(
    // Display name
    username: string,
    // Email in lowercase
    email: string,
    // Hash of the password, never the password itself
    passwordHash: string,
  ): Promise<User> {
    // Insert it and get the new row back
    const result = await pool.query(
      // SQL: add a row and give it back, without the hash
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email`,
      // Values for $1, $2, $3, in this order
      [username, email, passwordHash],
    );
    // Convert the new row
    return toUser(result.rows[0]);
  },

  // Finds a user by id
  async findById(id: number): Promise<User | null> {
    // Run the query
    const result = await pool.query(
      // SQL: the user with this id, without the hash
      "SELECT id, username, email FROM users WHERE id = $1",
      // Value for $1
      [id],
    );
    // The user, or null if there is none
    return result.rows[0] ? toUser(result.rows[0]) : null;
  },

  // Finds a user by email
  async findByEmail(email: string): Promise<User | null> {
    // Run the query
    const result = await pool.query(
      // SQL: the user with this email, without the hash
      "SELECT id, username, email FROM users WHERE email = $1",
      // Value for $1
      [email],
    );
    // The user, or null if there is none
    return result.rows[0] ? toUser(result.rows[0]) : null;
  },

  // Saves a new password hash
  async setPasswordHash(id: number, passwordHash: string, db: Db = pool) {
    // Also sets the "last updated" time
    await db.query(
      // SQL: replace the hash of this user
      "UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1",
      // Values for $1, $2, in this order
      [id, passwordHash],
    );
  },

  // Only for checking a password. Never send the hash to the client.
  async findPasswordHash(by: { id: number } | { email: string }) {
    // Search by id or by email. The column name never comes from the user.
    const [column, value] = "id" in by ? ["id", by.id] : ["email", by.email];
    // Run the query
    const result = await pool.query(
      // SQL: the id and the hash only
      `SELECT id, password_hash FROM users WHERE ${column} = $1`,
      // Value for $1
      [value],
    );
    // At most one user matches
    const row = result.rows[0];
    // The id and hash, or null if there is no user
    return row
      ? { id: row.id as number, hash: row.password_hash as string }
      : null;
  },

  // Saves the edited profile
  async update(
    // User to change
    id: number,
    // The new values. The password is optional.
    fields: { username: string; email: string; passwordHash?: string },
    // Pass a connection to run inside a transaction
    db: Db = pool,
  ): Promise<User> {
    // COALESCE keeps the old password when no new one is given
    const result = await db.query(
      // SQL: change the profile and give it back
      `UPDATE users
       SET username = $2, email = $3,
           password_hash = COALESCE($4, password_hash), updated_at = NOW()
       WHERE id = $1
       RETURNING id, username, email`,
      // Values for $1, $2, $3, $4, in this order
      [id, fields.username, fields.email, fields.passwordHash ?? null],
    );
    // Convert the updated row
    return toUser(result.rows[0]);
  },
};
