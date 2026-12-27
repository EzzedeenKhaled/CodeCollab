// Zod checks that data has the right shape
import { z } from "zod";
// Queries for messages
import { messageRepository } from "@/repositories/message.repository";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Rules for a chat message
const messageSchema = z
  // Must be text
  .string()
  // Remove spaces at both ends
  .trim()
  // Can't be empty
  .min(1, "Message can't be empty")
  // Can't be too long
  .max(1000, "Message must be 1000 characters or less");

// Chat logic
export const chatService = {
  // The latest messages of a room
  async history(roomId: number) {
    // Read them from the database
    return messageRepository.findRecent(roomId);
  },

  // Saves a new message
  async send(roomId: number, userId: number, text: unknown) {
    // Save it and return it with the sender's name
    return messageRepository.create(
      roomId,
      userId,
      // Check the text first
      validate(messageSchema, text),
    );
  },
};
