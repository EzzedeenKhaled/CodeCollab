import { useCallback } from "react";
import { getSocket } from "@/lib/socket";

export function useChat(roomId: number) {
  const send = useCallback(
    (text: string) =>
      new Promise<void>((resolve, reject) => {
        getSocket().emit("chat:send", text, (reply: { error?: string }) =>
          reply.error ? reject(new Error(reply.error)) : resolve(),
        );
      }),
    [],
  );

  return { send };
}
