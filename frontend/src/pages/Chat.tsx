import { FormEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Health } from "../lib/api";
import { ChatStream, streamChat } from "../lib/sse";
import { useAuth } from "../store/auth";

interface Message {
  id: string;
  role: "user" | "agent" | "error";
  text: string;
}

export default function Chat({ health }: { health: Health }) {
  const token = useAuth((s) => s.token);
  const clear = useAuth((s) => s.clear);
  const userEmail = useAuth((s) => s.email);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const streamRef = useRef<ChatStream | null>(null);
  const draftRef = useRef<string>("");

  // Cancel any in-flight stream on unmount or token change. cancel() marks the
  // abort as intentional inside lib/sse.ts, so the AbortError it raises never
  // reaches onError and a late chunk never lands on the next stream's state.
  useEffect(() => {
    return () => streamRef.current?.cancel();
  }, [token]);

  function send(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    const agentId = rid();
    setMessages((prev) => [
      ...prev,
      { id: rid(), role: "user", text },
      { id: agentId, role: "agent", text: "" },
    ]);
    draftRef.current = "";
    setStreaming(true);
    streamRef.current = streamChat(token, text, {
      onChunk: (chunk) => {
        draftRef.current += chunk;
        // Capture now: React runs the updater later, possibly after onComplete
        // has reset the ref — a fast reply's last chunk and "complete" arrive in
        // one read, and reading the ref inside the updater blanked the answer.
        const text = draftRef.current;
        setMessages((prev) => upsertAgentDraft(prev, agentId, text));
      },
      // flushSync on both terminal transitions: React's concurrent scheduler
      // is free to defer a state update made from an async stream callback, so
      // without it the composer can stay disabled and the last message can
      // still look mid-stream after the final chunk already arrived. Both
      // updates go inside one flushSync so this is a single forced commit
      // rather than two.
      onComplete: () => {
        draftRef.current = "";
        flushSync(() => {
          setStreaming(false);
          setMessages((prev) => prev.map((m) => ({ ...m })));
        });
      },
      onError: (msg) => {
        flushSync(() => {
          setStreaming(false);
          setMessages((prev) => [...prev, { id: rid(), role: "error", text: msg }]);
        });
      },
    });
    setInput("");
  }

  return (
    <div className="h-full flex flex-col max-w-3xl mx-auto">
      <header className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
        <div>
          <h1 className="font-semibold">{health.agent}</h1>
          <p className="text-xs text-gray-500">{health.fabric_strategy}</p>
        </div>
        {userEmail && (
          <div className="text-xs text-gray-500 flex items-center gap-3">
            <span>{userEmail}</span>
            <button
              onClick={clear}
              className="text-cradle-700 underline"
              aria-label="sign out"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-3" data-testid="messages">
        {messages.length === 0 && (
          <div className="text-sm text-gray-400 text-center mt-8">
            Say something to get started.
          </div>
        )}
        {messages.map((m) => (
          <Bubble key={m.id} role={m.role} text={m.text} />
        ))}
      </div>

      <form onSubmit={send} className="p-4 border-t border-gray-200 bg-white flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          disabled={streaming}
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 disabled:bg-gray-50"
          aria-label="message"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="rounded-md bg-cradle-500 hover:bg-cradle-700 text-white px-4 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}

function Bubble({ role, text }: { role: Message["role"]; text: string }) {
  const cls =
    role === "user"
      ? "bg-cradle-50 text-ink ml-12"
      : role === "agent"
        ? "bg-white border border-gray-200 mr-12"
        : "bg-red-50 text-red-700 border border-red-200";
  return (
    <div className={`rounded-xl p-3 text-sm whitespace-pre-wrap ${cls}`}>
      {text || <span className="opacity-40">…</span>}
    </div>
  );
}

function upsertAgentDraft(prev: Message[], id: string, current: string): Message[] {
  const draftIdx = prev.findIndex((m) => m.id === id);
  if (draftIdx < 0) {
    return [...prev, { id, role: "agent", text: current }];
  }
  const next = [...prev];
  next[draftIdx] = { ...next[draftIdx], text: current };
  return next;
}

function rid(): string {
  return Math.random().toString(36).slice(2);
}
