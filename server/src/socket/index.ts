// Type of the HTTP server
import type { Server as HttpServer } from "node:http";
// Socket.IO server and the type of one connection
import { Server, type Socket } from "socket.io";
// Name of the access token cookie
import { ACCESS_COOKIE_NAME } from "@/config/cookies";
// Settings from the .env file
import { env } from "@/config/env";
// Reads members from the database
import { roomMemberRepository } from "@/repositories/roomMember.repository";
// Reads users from the database
import { userRepository } from "@/repositories/user.repository";
// Checks an access token
import { verifyAccessToken } from "@/utils/tokens";
// Keeps the code of open rooms in memory
import { liveCode } from "./liveCode";
// Who is online, and the events of a room
import { broadcastPresence, registerRoomHandlers } from "./room.handlers";

// The Socket.IO server. It is null until initSocket runs.
let io: Server | null = null;

// Name of the Socket.IO channel of a room
const roomChannel = (roomId: number) => `room:${roomId}`;

// Finds one cookie in the Cookie header
function readCookie(header: string | undefined, name: string) {
  // The header looks like "a=1; b=2"
  const pair = header
    // Cut it into single cookies
    ?.split(";")
    // Remove the spaces
    .map((part) => part.trim())
    // Keep the one with the right name
    .find((part) => part.startsWith(`${name}=`));
  // Return only the part after "name="
  return pair ? pair.slice(name.length + 1) : undefined;
}

// Same access-token cookie as the REST API.
async function authenticate(socket: Socket, next: (err?: Error) => void) {
  try {
    // Read the token from the cookie
    const token = readCookie(
      socket.handshake.headers.cookie,
      ACCESS_COOKIE_NAME,
    );
    // Check it. No token fails the check too.
    const { userId } = verifyAccessToken(token ?? "");
    // Find the user in the database
    const user = await userRepository.findById(userId);
    // The account no longer exists
    if (!user) throw new Error("User not found");
    // Remember who this connection belongs to
    socket.data.user = { id: user.id, username: user.username };
    // Accept the connection
    next();
  } catch {
    // Refuse the connection
    next(new Error("unauthorized"));
  }
}

// Starts Socket.IO. Called once from index.ts.
export function initSocket(server: HttpServer) {
  // Attach it to the HTTP server
  io = new Server(server, {
    // Allow only our website, with cookies
    cors: { origin: env.clientUrls, credentials: true },
  });
  // Check the login before every connection
  io.use(authenticate);
  // Set up the room events for each new connection
  io.on("connection", (socket: Socket) => registerRoomHandlers(io!, socket));
}

// Tells everyone in a room that something changed, so their pages reload it.
export function notifyRoom(roomId: number, event: string) {
  // Send the event to everyone in the room
  io?.to(roomChannel(roomId)).emit(event);
  // The room was deleted
  if (event === "room:deleted") {
    // Forget its code
    liveCode.discard(roomId);
    // Take everyone out of the channel
    io?.in(roomChannel(roomId)).socketsLeave(roomChannel(roomId));
  }
}

// After a role change or removal, update open sockets so the new role
// applies right away. Removed members are sent out of the room.
export async function syncRoomMembers(roomId: number) {
  // Socket.IO has not started
  if (!io) return;
  // All open connections in the room
  const sockets = await io.in(roomChannel(roomId)).fetchSockets();

  // Check them one by one
  for (const socket of sockets) {
    // Read the current role from the database
    const result = await roomMemberRepository.findRole(
      roomId,
      socket.data.user.id,
    );
    // Still a member
    if (result?.role) {
      // Save the current role
      socket.data.role = result.role;
    } else {
      // No longer a member: tell their page
      socket.emit("room:removed");
      // Take them out of the channel
      socket.leave(roomChannel(roomId));
      // Forget the room
      socket.data.roomId = undefined;
      // Forget the role
      socket.data.role = undefined;
    }
  }
  // Tell the others to reload the member list
  notifyRoom(roomId, "members:changed");
  // Send the new list of people online
  await broadcastPresence(io, roomId);
}
