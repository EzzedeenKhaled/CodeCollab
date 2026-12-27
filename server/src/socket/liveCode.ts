// Creates random ids
import { randomUUID } from "node:crypto";
// CodeMirror's types for code changes and documents
import { ChangeSet, Text } from "@codemirror/state";
// Saves the code in the database
import { roomRepository } from "@/repositories/room.repository";

// Save 1.5 seconds after the last change
const SAVE_DELAY_MS = 1500;
// Longest code allowed
export const MAX_CODE_LENGTH = 200_000;
// Most changes accepted in one message
const MAX_UPDATES_PER_PUSH = 500;
// Most changes kept in memory per room
const MAX_HISTORY = 5000;

// One change, and the browser tab it came from
export type CodeUpdate = { clientID: string; changes: unknown };

// A room that is open right now
type LiveRoom = {
  // The current code
  doc: Text;
  // Changes when the room is opened again after closing
  session: string;
  // Changes older than this were dropped
  base: number; // the version of the first update in the history
  // The latest changes
  updates: CodeUpdate[]; // history
  // Waiting autosave, if there is one
  timer?: NodeJS.Timeout;
};

// Open rooms by room id
const rooms = new Map<number, LiveRoom>();

// Version = how many changes were made since the room opened
const version = (live: LiveRoom) => live.base + live.updates.length;
// The full state sent to someone who joins
const snapshot = (live: LiveRoom) => ({
  // The code as text
  code: live.doc.toString(),
  // Its version
  version: version(live),
  // Its session id
  session: live.session,
});

// Saves the code of a room now
async function save(roomId: number) {
  // Find the open room
  const live = rooms.get(roomId);
  // Nothing new to save
  if (!live?.timer) return;
  // Stop the waiting autosave
  clearTimeout(live.timer);
  // Mark it as saved
  live.timer = undefined;
  try {
    // Write the code to the database
    await roomRepository.saveCode(roomId, live.doc.toString());
  } catch (error) {
    // Log it. The code is still in memory.
    console.error(`Autosave failed for room ${roomId}:`, error);
  }
}

// Checks the changes sent by a browser. Returns null if they are not valid.
function parseUpdates(raw: unknown): CodeUpdate[] | null {
  // Must be a list with something in it
  if (!Array.isArray(raw) || raw.length === 0) return null;
  // Too many changes at once
  if (raw.length > MAX_UPDATES_PER_PUSH) return null;
  // Check every change
  for (const update of raw) {
    // It needs a short client id
    if (typeof update?.clientID !== "string" || update.clientID.length > 64)
      // Refuse the whole list
      return null;
  }
  // Keep only the two fields we need
  return raw.map(({ clientID, changes }) => ({ clientID, changes }));
}

// Live editing of the code in the open rooms
export const liveCode = {
  // Called when someone joins. Returns the current code.
  open(roomId: number, savedCode: string) {
    // Is the room already open?
    let live = rooms.get(roomId);
    // No, this is the first person
    if (!live) {
      // Start from the code saved in the database
      live = {
        // Split the text into lines
        doc: Text.of(savedCode.split(/\r\n?|\n/)),
        // New session id
        session: randomUUID(),
        // The history starts at 0
        base: 0,
        // No changes yet
        updates: [],
      };
      // Remember the room
      rooms.set(roomId, live);
    }
    // Send the current state
    return snapshot(live);
  },

  // Adds changes made by one user. Returns null if they are refused.
  push(roomId: number, clientVersion: unknown, rawUpdates: unknown) {
    // Find the open room
    const live = rooms.get(roomId);
    // Check the changes
    const updates = parseUpdates(rawUpdates);
    // Refuse if the user did not have the latest version
    if (!live || !updates || clientVersion !== version(live)) return null;

    // Work on a copy, so a bad change breaks nothing
    let doc = live.doc;
    try {
      // Apply the changes in order
      for (const update of updates) {
        // Read the change
        const changes = ChangeSet.fromJSON(update.changes);
        // It was made for a text of another length
        if (changes.length !== doc.length) return null;
        // Apply it
        doc = changes.apply(doc);
      }
    } catch {
      // The change could not be read
      return null;
    }
    // The code became too long
    if (doc.length > MAX_CODE_LENGTH) return null;

    // Everything is fine: keep the new code
    live.doc = doc;
    // Add the changes to the history
    live.updates.push(...updates);
    // The history is too long
    if (live.updates.length > MAX_HISTORY) {
      // How many to remove, so half of the limit is left
      const drop = live.updates.length - MAX_HISTORY / 2;
      // Remove the oldest ones
      live.updates.splice(0, drop);
      // Remember how many were removed
      live.base += drop;
    }
    // Cancel the previous autosave
    clearTimeout(live.timer);
    // Save later, when the typing stops
    live.timer = setTimeout(() => void save(roomId), SAVE_DELAY_MS);
    // The accepted changes, to send to everyone
    return { version: clientVersion, updates };
  },

  // Returns the changes a user missed
  pull(roomId: number, session: unknown, clientVersion: unknown) {
    // Find the open room
    const live = rooms.get(roomId);
    // The room is not open
    if (!live) return null;
    // Can we continue from the version the user has?
    const known =
      // Same session
      session === live.session &&
      // The version is a number
      typeof clientVersion === "number" &&
      // Without decimals
      Number.isInteger(clientVersion) &&
      // Not older than our history
      clientVersion >= live.base &&
      // Not newer than the current version
      clientVersion <= version(live);
    // No: send the full code again
    if (!known) return { reset: snapshot(live) };
    // Yes: send only what is missing
    return {
      // The version the user has
      version: clientVersion,
      // Everything after that version
      updates: live.updates.slice(clientVersion - live.base),
    };
  },
  // The save function from above
  save,

  // Forgets a room without saving it
  discard(roomId: number) {
    // Cancel the waiting autosave
    clearTimeout(rooms.get(roomId)?.timer);
    // Remove it from memory
    rooms.delete(roomId);
  },
};
