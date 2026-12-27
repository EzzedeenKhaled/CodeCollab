// Express types
import type { Request, Response } from "express";
// Rules for rooms
import {
  publicRoomsQuerySchema,
  roomFormSchema,
  roomIdSchema,
} from "@/schemas/room.schema";
// Room logic
import { roomService } from "@/services/room.service";
// Sends a live event to a room
import { notifyRoom } from "@/socket";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the /api/rooms requests
export const roomsController = {
  // GET /rooms: the rooms I am in
  async list(_req: Request, res: Response) {
    // Read them from the database
    const rooms = await roomService.listMyRooms(res.locals.userId);
    // Send them
    res.json({ rooms });
  },

  // GET /rooms/stats: numbers for the dashboard
  async stats(_req: Request, res: Response) {
    // Count them in the database
    const stats = await roomService.getStats(res.locals.userId);
    // Send them
    res.json({ stats });
  },

  // GET /rooms/public: public rooms, with search and pages
  async listPublic(req: Request, res: Response) {
    // Check the filters from the URL
    const query = validate(publicRoomsQuerySchema, req.query);
    // Find the rooms and send them
    res.json(await roomService.listPublic(query, res.locals.userId));
  },

  // GET /rooms/:roomId: one room
  async getOne(_req: Request, res: Response) {
    // Read it from the database
    const room = await roomService.getRoom(res.locals.roomId);
    // Send the room and my role in it
    res.json({ room, role: res.locals.role });
  },

  // POST /rooms: creates a room
  async create(req: Request, res: Response) {
    // Check the form
    const input = validate(roomFormSchema, req.body);
    // Save the room, with this user as owner
    const room = await roomService.createRoom(res.locals.userId, input);
    // 201 = created
    res.status(201).json({ message: "Room created", room });
  },

  // PUT /rooms/:roomId: edits a room
  async update(req: Request, res: Response) {
    // Check the form
    const input = validate(roomFormSchema, req.body);
    // Save the changes
    const room = await roomService.updateRoom(res.locals.roomId, input);
    // Tell everyone in the room to reload it
    notifyRoom(room.id, "room:updated");
    // Send the updated room
    res.json({ message: "Room updated", room });
  },

  // DELETE /rooms/:roomId: deletes a room
  async remove(_req: Request, res: Response) {
    // Delete it from the database
    await roomService.deleteRoom(res.locals.roomId);
    // Tell everyone in the room that it is gone
    notifyRoom(res.locals.roomId, "room:deleted");
    // Tell the website it worked
    res.json({ message: "Room deleted" });
  },

  // POST /rooms/:roomId/join: joins a public room
  async joinPublic(req: Request, res: Response) {
    // Check the id from the URL
    const roomId = validate(roomIdSchema, req.params.roomId);
    // Add the user as a guest
    const result = await roomService.joinPublicRoom(roomId, res.locals.userId);
    // Tell the room that it has a new member
    notifyRoom(roomId, "members:changed");
    // Send the room and the role
    res.status(201).json(result);
  },
};
