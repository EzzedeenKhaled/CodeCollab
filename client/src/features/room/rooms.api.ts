import { request } from "@/lib/http";
import type { Room, RoomRole, RoomStats } from "./rooms.types";

export type RunResult = {
  status:
    | "success"
    | "runtime_error"
    | "time_limit"
    | "memory_limit"
    | "output_limit";
  stdout: string;
  stderr: string;
  exitCode: number | null;
};

export const roomsApi = {
  list() {
    return request<{ rooms: Room[] }>("/api/rooms");
  },
  stats() {
    return request<{ stats: RoomStats }>("/api/rooms/stats");
  },
  getOne(roomId: number) {
    return request<{ room: Room; role: RoomRole }>(`/api/rooms/${roomId}`);
  },
  runCode(roomId: number, code: string) {
    return request<{ result: RunResult }>(`/api/rooms/${roomId}/run`, {
      method: "POST",
      body: { code },
    });
  },
};
