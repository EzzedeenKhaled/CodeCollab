const COLORS = [
  "#ff8a5c",
  "#5cc8ff",
  "#9be37a",
  "#f5c451",
  "#c792ea",
  "#ff6f91",
];

export const userColor = (userId: number) => COLORS[userId % COLORS.length];
