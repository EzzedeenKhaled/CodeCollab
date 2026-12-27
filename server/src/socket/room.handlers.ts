// Socket.IO types
import type { Server, Socket } from "socket.io";
// Reads members from the database
import { roomMemberRepository } from "@/repositories/roomMember.repository";
// Reads rooms from the database
import { roomRepository } from "@/repositories/room.repository";
// Rules for a room id
import { roomIdSchema } from "@/schemas/room.schema";
// Chat logic
import { chatService } from "@/services/chat.service";
// Roles that can make changes
import { WRITER_ROLES } from "@/types/roles";
// Keeps the code of open rooms in memory
import { liveCode } from "./liveCode";

// Name of the Socket.IO channel of a room
const channel = (roomId: number) => `room:${roomId}`;

// Function that sends a reply back to the browser
type Ack = (reply: object) => void;

// Everyone online in a room, once per user (a user may have two tabs open).
export async function broadcastPresence(io: Server, roomId: number) {
  // All open connections in the room
  const sockets = await io.in(channel(roomId)).fetchSockets();
  // A map keeps one entry per user id
  const users = new Map<number, object>();
  // Go through the connections
  for (const { data } of sockets) {
    // Add the user with their role
    users.set(data.user.id, { ...data.user, role: data.role });
  }
  // Send the list to everyone in the room
  io.to(channel(roomId)).emit("presence", [...users.values()]);
}

// Sets up the events of one connection
export function registerRoomHandlers(io: Server, socket: Socket) {
  // Set when the connection was accepted
  const user = socket.data.user as { id: number; username: string };
  // True for the owner and editors
  const canWrite = () => WRITER_ROLES.includes(socket.data.role);
  // The room this connection is in, if any
  const roomId = () => socket.data.roomId as number | undefined;

  // Takes this connection out of its room
  async function leaveRoom() {
    // The current room
    const id = roomId();
    // Not in a room
    if (!id) return;
    // Leave the channel
    socket.leave(channel(id));
    // Forget the room
    socket.data.roomId = undefined;
    // Remove this user's cursor from the other screens
    socket.to(channel(id)).emit("cursor:remove", user.id);

    // Last person left: save, then forget the room unless someone came back
    // while it was saving.
    // True when nobody is in the channel
    const isEmpty = () => !io.sockets.adapter.rooms.get(channel(id))?.size;
    // That was the last person
    if (isEmpty()) {
      // Save the code
      await liveCode.save(id);
      // Still empty: free the memory
      if (isEmpty()) liveCode.discard(id);
    } else {
      // Others are still here: send them the new list
      await broadcastPresence(io, id);
    }
  }

  // The user opens a room
  socket.on("room:join", async (rawRoomId: unknown, ack: Ack) => {
    // Check the room id
    const parsed = roomIdSchema.safeParse(rawRoomId);
    // The id is not valid
    if (!parsed.success) return ack({ error: "Invalid room id" });
    // The checked id
    const id = parsed.data;

    // Read the user's role and the room at the same time
    const [member, room] = await Promise.all([
      // The user's role
      roomMemberRepository.findRole(id, user.id),
      // The room and its saved code
      roomRepository.findById(id),
    ]);
    // No such room, or the user is not a member
    if (!room || !member?.role)
      // Tell the browser
      return ack({ error: "You are not in this room" });

    // Leave the previous room first
    if (roomId() !== id) await leaveRoom();
    // Enter the channel
    socket.join(channel(id));
    // Remember the room
    socket.data.roomId = id;
    // Remember the role
    socket.data.role = member.role;

    // { code, version, session }. Joining and reading the code happen in the
    // same tick, so every later change reaches this socket as an update.
    ack(liveCode.open(id, room.code));
    // Tell everyone who is online
    await broadcastPresence(io, id);
  });

  // Changes typed on top of `version`. Accepted changes go to everyone in
  // the room, the sender included (that is how it learns they were accepted).
  socket.on("code:push", (version: unknown, updates: unknown, ack: Ack) => {
    // The browser must ask for a reply
    if (typeof ack !== "function") return;
    // The current room
    const id = roomId();
    // Try to add the changes, only if the user can write
    const accepted =
      // null means refused
      id && canWrite() ? liveCode.push(id, version, updates) : null;
    // Send the accepted changes to everyone
    if (accepted) io.to(channel(id!)).emit("code:updates", accepted);
    // Tell the sender if it worked
    ack({ ok: accepted !== null });
  });

  // Asks for the changes after `version`, e.g. after a reconnect.
  socket.on("code:pull", (session: unknown, version: unknown, ack: Ack) => {
    // The browser must ask for a reply
    if (typeof ack !== "function") return;
    // The current room
    const id = roomId();
    // Send the missing changes, or an empty reply
    ack((id && liveCode.pull(id, session, version)) || {});
  });

  // The user moved their cursor
  socket.on("cursor:move", (head: unknown) => {
    // The current room
    const id = roomId();
    // Ignore it if there is no room or the position is wrong
    if (!id || typeof head !== "number" || head < 0) return;
    // Show it to the others, not to the sender
    socket.to(channel(id)).emit("cursor:update", { ...user, head });
  });

  // The user sends a chat message
  socket.on("chat:send", async (text: unknown, ack: Ack) => {
    // The current room
    const id = roomId();
    // Guests can't write in the chat
    if (!id || !canWrite())
      // Send the reason back
      return ack({ error: "You can't send messages here" });
    try {
      // Check it and save it
      const message = await chatService.send(id, user.id, text);
      // Send it to everyone in the room
      io.to(channel(id)).emit("chat:message", message);
      // An empty reply means it worked
      ack({});
    } catch (error) {
      // Send the reason back
      ack({ error: (error as Error).message });
    }
  });

  // The user leaves the room page
  socket.on("room:leave", () => void leaveRoom());
  // The user closes the tab or loses the connection
  socket.on("disconnecting", () => void leaveRoom());
}
