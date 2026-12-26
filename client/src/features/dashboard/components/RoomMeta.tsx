import { plural } from "@/lib/format";
import type { Room } from "@/features/room/rooms.types";

export function RoomMeta({ room }: { room: Room }) {
  return <>{plural(room.members.length, "member")}.</>;
}
