import type { Server, Socket } from "socket.io";
import { chatService } from "@/services/chat.service";
import { WRITER_ROLES } from "@/types/roles";

const channel = (roomId: number) => `room:${roomId}`;
type Ack = (reply: object) => void;

export function registerRoomHandlers(io: Server, socket: Socket) {
  const user = socket.data.user as { id: number; username: string };
  const canWrite = () => WRITER_ROLES.includes(socket.data.role);
  const roomId = () => socket.data.roomId as number | undefined;

  socket.on("chat:send", async (text: unknown, ack: Ack) => {
    const id = roomId();
    if (!id || !canWrite())
      return ack({ error: "You can't send messages here" });
    try {
      const message = await chatService.send(id, user.id, text);
      io.to(channel(id)).emit("chat:message", message);
      ack({});
    } catch (error) {
      ack({ error: (error as Error).message });
    }
  });
}
