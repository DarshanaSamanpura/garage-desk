// One conversation in the assistant panel: with an agent seat (it acts as itself,
// within its delegations) or, with none, the person's own memory. Streams through
// lib/sse.ts like the Chat page, with the same care over the last chunk.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { streamChat, type ChatStream } from "../../lib/sse";
import { useAuth } from "../../store/auth";

export interface Turn {
  id: string;
  role: "user" | "agent" | "error";
  text: string;
}

export interface Conversation {
  turns: Turn[];
  streaming: boolean;
  send: (text: string) => void;
}

export function useConversation(agentSeatId: string | null): Conversation {
  const token = useAuth((s) => s.token);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const streamRef = useRef<ChatStream | null>(null);
  const draftRef = useRef("");

  // A new seat or token is a new conversation; cancel what is in flight.
  useEffect(() => {
    setTurns([]);
    setStreaming(false);
    return () => streamRef.current?.cancel();
  }, [token, agentSeatId]);

  function send(text: string): void {
    const replyId = rid();
    setTurns((prev) => [...prev, { id: rid(), role: "user", text }, { id: replyId, role: "agent", text: "" }]);
    draftRef.current = "";
    setStreaming(true);
    streamRef.current = streamChat(token, text, {
      onChunk: (chunk) => {
        draftRef.current += chunk;
        const current = draftRef.current; // read now: onComplete may reset the ref first
        setTurns((prev) => prev.map((t) => (t.id === replyId ? { ...t, text: current } : t)));
      },
      onComplete: () => {
        draftRef.current = "";
        flushSync(() => setStreaming(false));
      },
      onError: (message) => {
        flushSync(() => {
          setStreaming(false);
          setTurns((prev) => [...prev.filter((t) => t.id !== replyId || t.text),
            { id: rid(), role: "error", text: message }]);
        });
      },
    }, agentSeatId ? { agentSeatId } : undefined);
  }

  return { turns, streaming, send };
}

function rid(): string {
  return Math.random().toString(36).slice(2);
}
