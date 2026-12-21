import { ChatPanel } from "@/features/chat/ChatPanel";
import { canWrite, Room, RoomRole } from "@/features/room/rooms.types";
import { useState } from "react";

type Tab = "people" | "chat" | "comments";

const TABS: { value: Tab; label: string }[] = [
  { value: "chat", label: "Chat" },
];

type RoomSidePanelProps = {
  room: Room;
  role: RoomRole;
  myUserId: number;
  online: OnlineUser[];
  comments: ReturnType<typeof useComments>;
  cursorLine: number;
  onMembersChanged: () => void;
};

export function RoomSidePanel(props: RoomSidePanelProps) {
  const { room, role } = props;
  const [tab, setTab] = useState<Tab>("people");

  return (
    <section className="border-line bg-surface rounded-panel flex flex-col gap-5 border p-5">
      {tab === "chat" && (
        <ChatPanel roomId={room.id} canSend={canWrite(role)} />
      )}
    </section>
  );
}
