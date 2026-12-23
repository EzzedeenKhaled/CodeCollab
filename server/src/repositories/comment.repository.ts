import { pool } from "@/config/database";

export const commentRepository = {
  async create(roomId: number, userId: number, line: number, text: string) {
    const { rows } = await pool.query(
      `INSERT INTO code_comments (room_id, user_id, line_number, comment_text)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [roomId, userId, line, text],
    );
    return this.findById(rows[0].id);
  },
};
