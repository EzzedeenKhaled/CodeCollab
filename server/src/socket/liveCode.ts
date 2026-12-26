import { randomUUID } from "node:crypto";
import { ChangeSet, Text } from "@codemirror/state";
import { roomRepository } from "@/repositories/room.repository";

const SAVE_DELAY_MS = 1500;
export const MAX_CODE_LENGTH = 200_000;
const MAX_UPDATES_PER_PUSH = 500;
const MAX_HISTORY = 5000;

export type CodeUpdate = { clientID: string; changes: unknown };

type LiveRoom = {
  doc: Text;
  session: string;
  base: number; // the version of the first update in the history
  updates: CodeUpdate[]; // history
  timer?: NodeJS.Timeout;
};

const rooms = new Map<number, LiveRoom>();

const version = (live: LiveRoom) => live.base + live.updates.length;
const snapshot = (live: LiveRoom) => ({
  code: live.doc.toString(),
  version: version(live),
  session: live.session,
});

async function save(roomId: number) {
  const live = rooms.get(roomId);
  if (!live?.timer) return;
  clearTimeout(live.timer);
  live.timer = undefined;
  try {
    await roomRepository.saveCode(roomId, live.doc.toString());
  } catch (error) {
    console.error(`Autosave failed for room ${roomId}:`, error);
  }
}

function parseUpdates(raw: unknown): CodeUpdate[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  if (raw.length > MAX_UPDATES_PER_PUSH) return null;
  for (const update of raw) {
    if (typeof update?.clientID !== "string" || update.clientID.length > 64)
      return null;
  }
  return raw.map(({ clientID, changes }) => ({ clientID, changes }));
}

export const liveCode = {
  open(roomId: number, savedCode: string) {
    let live = rooms.get(roomId);
    if (!live) {
      live = {
        doc: Text.of(savedCode.split(/\r\n?|\n/)),
        session: randomUUID(),
        base: 0,
        updates: [],
      };
      rooms.set(roomId, live);
    }
    return snapshot(live);
  },

  push(roomId: number, clientVersion: unknown, rawUpdates: unknown) {
    const live = rooms.get(roomId);
    const updates = parseUpdates(rawUpdates);
    if (!live || !updates || clientVersion !== version(live)) return null;

    let doc = live.doc;
    try {
      for (const update of updates) {
        const changes = ChangeSet.fromJSON(update.changes);
        if (changes.length !== doc.length) return null;
        doc = changes.apply(doc);
      }
    } catch {
      return null;
    }
    if (doc.length > MAX_CODE_LENGTH) return null;

    live.doc = doc;
    live.updates.push(...updates);
    if (live.updates.length > MAX_HISTORY) {
      const drop = live.updates.length - MAX_HISTORY / 2;
      live.updates.splice(0, drop);
      live.base += drop;
    }
    clearTimeout(live.timer);
    live.timer = setTimeout(() => void save(roomId), SAVE_DELAY_MS);
    return { version: clientVersion, updates };
  },

  pull(roomId: number, session: unknown, clientVersion: unknown) {
    const live = rooms.get(roomId);
    if (!live) return null;
    const known =
      session === live.session &&
      typeof clientVersion === "number" &&
      Number.isInteger(clientVersion) &&
      clientVersion >= live.base &&
      clientVersion <= version(live);
    if (!known) return { reset: snapshot(live) };
    return {
      version: clientVersion,
      updates: live.updates.slice(clientVersion - live.base),
    };
  },
  save,

  discard(roomId: number) {
    clearTimeout(rooms.get(roomId)?.timer);
    rooms.delete(roomId);
  },
};
