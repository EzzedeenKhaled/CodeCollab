import { useCallback, useEffect, useState } from "react";
import { request } from "@/lib/http";

export type CodeComment = {
  id: number;
  userId: number;
  username: string;
  lineNumber: number;
  text: string;
  createdAt: string;
};

export function useComments(roomId: number) {
  const [comments, setComments] = useState<CodeComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const path = `/api/rooms/${roomId}/comments`;

  async function add(lineNumber: number, text: string) {
    await request(path, { method: "POST", body: { lineNumber, text } });
    await load();
  }

  return { add };
}
