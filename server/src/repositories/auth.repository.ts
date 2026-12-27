
// Database connections
import { pool } from "@/config/database";

// Reads login data from the database
export class AuthRepository {
  // Finds a user, with the password hash, by email
  async findUserByEmail(email: string) {
    // $1 is replaced safely by the email, so no SQL can be injected
    const result = await pool.query(
      // SQL: get the user with this email, one row at most
      `
      SELECT id, username, email, password_hash
      FROM users
      WHERE email = $1
      LIMIT 1
      `,
      [email]
    );

    // The user, or null if there is none
    return result.rows[0] ?? null;
  }
}

// One shared object for the whole app
export const authRepository = new AuthRepository();
