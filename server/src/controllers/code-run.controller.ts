// Express types
import type { Request, Response } from "express";
// Rules for the code
import { codeRunSchema } from "@/schemas/code-run.schema";
// Room logic
import { roomService } from "@/services/room.service";
// Runs the code
import { codeRunService } from "@/services/code-run.service";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the "Run" button
export const codeRunController = {
  // POST /rooms/:roomId/run
  async run(req: Request, res: Response) {
    // Check the code that was sent
    const input = validate(codeRunSchema, req.body);
    // Get the room, to know its language
    const room = await roomService.getRoom(res.locals.roomId);
    // Only these two languages can run
    if (room.mainLanguage !== "python" && room.mainLanguage !== "javascript") {
      // 400 = bad request
      throw new AppError(400, "Run supports Python and JavaScript rooms only.");
    }

    // Run the code and wait for the output
    const result = await codeRunService.run(input.code, room.mainLanguage);
    // Send the output
    res.json({ result });
  },
};
