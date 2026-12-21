import { Button, RoleBadge } from "@/components/ui";
import { timeAgoInline } from "@/lib/format";
import type { Room, RoomRole } from "../rooms.types";
import { useEffect } from "react";
type RoomHeaderProps = {
  room: Room;
  role: RoomRole | null;
  canRun: boolean;
  running: boolean;
  onRun?: () => void;
  onOpenSettings?: () => void;
  onLeave?: () => void;
};
export function RoomHeader({
  room,
  role,
  canRun,
  running,
  onRun,
}: RoomHeaderProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey && event.code === "KeyN") {
        event.preventDefault();
        if (canRun && !running && !event.repeat) onRun?.();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canRun, running, onRun]);
  return (
    <div className="mb-8 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {role && <RoleBadge role={role} />}
        <span className="text-muted text-sm">
          {room.mainLanguage}, {room.visibility}. Saved{" "}
          {timeAgoInline(room.updatedAt)}.
        </span>
      </div>
      <h1 className="ink-fade font-display text-5xl leading-[0.95] font-bold tracking-[-0.045em] sm:text-6xl">
        {room.name}
      </h1>
      {room.description && (
        <p className="text-ink-2 max-w-[60ch] text-lg">{room.description}</p>
      )}
      {onRun && (
        <Button disabled={!canRun} loading={running} onClick={onRun}>
          Run
        </Button>
      )}
    </div>
  );
}
