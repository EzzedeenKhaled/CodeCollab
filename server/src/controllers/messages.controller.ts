// Express types
import type { Request, Response } from "express";
// Chat logic
import { chatService } from "@/services/chat.service";

// Chat history only. New messages travel over the socket.
export const messagesController = {
  // GET /messages: the latest messages of the room
  async list(_req: Request, res: Response) {
    // Read them from the database
    const messages = await chatService.history(res.locals.roomId);
    // Send them
    res.json({ messages });
  },
};
