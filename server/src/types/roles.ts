// The roles a member can have in a room
export enum RoomRole {
  // Created the room and controls it
  Owner = "owner",
  // Can write code, chat and comment
  Editor = "editor",
  // Can only watch
  Guest = "guest",
}

// The roles that can make changes
export const WRITER_ROLES = [RoomRole.Owner, RoomRole.Editor];
