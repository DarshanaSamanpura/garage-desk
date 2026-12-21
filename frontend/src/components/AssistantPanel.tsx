import { type FormEvent, type ReactElement, useEffect, useRef, useState } from "react";
import { AgentIcon } from "./AgentIcon";
import { Refusal } from "./Refusal";
import { Button } from "./ui/Button";
import { Textarea } from "./ui/Textarea";
import { type ChatStream, streamChat } from "../lib/sse";
import { useOpenForm, useScreen } from "../lib/screen";
import { cn } from "../lib/utils";
import { useAuth } from "../store/auth";
import type { FillEvent, ScreenDescription, ScreenValue } from "../types/screen";

type Message =
  | { id: string; kind: "person" | "agent" | "error"; text: string }
  | { id: string; kind: "refused"; error: unknown }
  | { id: string; kind: "fill"; fill: FillEvent; labels: Record<string, string>;
      applied: boolean; undone: boolean; undoError: unknown };

let next = 0;
const rid = (): string => `m${++next}`;

function shown(value: ScreenValue): string {
  return value === null || value === "" ? "(empty)" : String(value);
}

/**
 * The Assistant panel: always on, collapsible, talking to the company's Screen
 * Assistant about the screen the person is on (CRADLE-DECISIONS.md #99–#102). Each
 * message carries the current screen's description; nothing is sent on its own.
 * On a declared form it may fill it — each value shown with where it came from,
 * and an Undo. A refusal (not set up, turned off, not permitted) is shown in the
 * server's words; a stopped assistant says so in its reply.
 */
export function AssistantPanel({ className, defaultOpen = false, title = "Assistant" }:
  AssistantPanelProps): ReactElement {
  const token = useAuth((s) => s.token);
  const registry = useScreen();
  const form = useOpenForm();
  const [open, setOpen] = useState(defaultOpen);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const streamRef = useRef<ChatStream | null>(null);

  useEffect(() => () => streamRef.current?.cancel(), [token]);

  const add = (message: Message): void => setMessages((prev) => [...prev, message]);
  const patch = (id: string, change: Partial<Extract<Message, { kind: "fill" }>>): void =>
    setMessages((prev) => prev.map((m) => (m.id === id && m.kind === "fill" ? { ...m, ...change }
      : m)));

  function send(e: FormEvent): void {
    e.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;
    const screen: ScreenDescription = registry.describe() ?? { page: window.location.pathname };
    const agentId = rid();
    let draft = "";
    add({ id: rid(), kind: "person", text });
    setInput("");
    setStreaming(true);
    streamRef.current = streamChat(token, text, {
      onChunk: (chunk) => {
        draft += chunk;
        const sofar = draft;
        setMessages((prev) => (prev.some((m) => m.id === agentId)
          ? prev.map((m) => (m.id === agentId ? { ...m, text: sofar } : m))
          : [...prev, { id: agentId, kind: "agent", text: sofar }]));
      },
      onFill: (fill) => {
        const labels = Object.fromEntries((screen.form?.fields ?? [])
          .map((f) => [f.name, f.label || f.name]));
        add({ id: rid(), kind: "fill", fill, labels, applied: registry.applyFill(fill),
          undone: false, undoError: null });
      },
      onComplete: () => setStreaming(false),
      onError: (message) => {
        add({ id: rid(), kind: "error", text: message });
        setStreaming(false);
      },
      onRefused: (error) => {
        add({ id: rid(), kind: "refused", error });
        setStreaming(false);
      },
    }, { screen });
  }

  async function undo(message: Extract<Message, { kind: "fill" }>): Promise<void> {
    const target = registry.openForm();
    if (target === null || target.id !== message.fill.form_id) return;
    const error = await target.undo(message.fill.fill_id);
    patch(message.id, error === null ? { undone: true, undoError: null } : { undoError: error });
  }

  return (
    <aside aria-label={title} className={cn(
      "flex flex-col border-l border-[var(--ds-border)] bg-[var(--ds-surface)]",
      open ? "w-full md:w-96" : "w-auto", className)}>
      <div className="flex items-center justify-between gap-2 p-3">
        <span className="flex items-center gap-2 font-medium">
          <AgentIcon />
          {title}
        </span>
        <Button type="button" variant="ghost" size="sm" aria-expanded={open}
          onClick={() => setOpen((o) => !o)}>
          {open ? "Hide" : "Show"}
        </Button>
      </div>
      {open && (
        <>
          <p className="px-3 text-sm text-[var(--ds-text-muted)]">
            {form ? `I can fill "${form.title}" when you ask, or help with this screen.`
              : "Ask how to do something here."}
          </p>
          <div role="log" aria-live="polite" className="flex-1 space-y-2 overflow-y-auto p-3">
            {messages.map((m) => (
              <div key={m.id}>
                {m.kind === "refused" ? <Refusal error={m.error} />
                  : m.kind === "fill" ? <FillNote message={m} onUndo={() => void undo(m)} />
                    : (
                      <p className={cn("whitespace-pre-wrap text-sm",
                        m.kind === "person" && "text-right",
                        m.kind === "error" && "text-[var(--ds-error)]")}>
                        {m.text}
                      </p>
                    )}
              </div>
            ))}
          </div>
          <form onSubmit={send} className="flex gap-2 p-3">
            <Textarea aria-label="Message to the assistant" rows={2} value={input}
              onChange={(e) => setInput(e.target.value)} className="flex-1" />
            <Button type="submit" disabled={streaming || !input.trim()}>Send</Button>
          </form>
        </>
      )}
    </aside>
  );
}

function FillNote({ message, onUndo }: { message: Extract<Message, { kind: "fill" }>;
  onUndo: () => void }): ReactElement {
  const entries = Object.entries(message.fill.fields);
  return (
    <div className="rounded-[var(--ds-radius)] bg-[var(--ds-fill)] p-2 text-sm">
      <p>{message.undone ? "Undone — the form is back as it was."
        : message.applied ? "I filled the form. Check it before you save:"
          : "I filled a form that is no longer open."}</p>
      <ul className="mt-1 space-y-0.5">
        {entries.map(([name, f]) => (
          <li key={name}>
            {message.labels[name] ?? name}: {shown(f.value)}{" "}
            <span className="text-[var(--ds-text-muted)]">— from {f.source}</span>
          </li>
        ))}
      </ul>
      {message.applied && !message.undone && (
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onUndo}>
          Undo fill
        </Button>
      )}
      <Refusal error={message.undoError} className="mt-2" />
    </div>
  );
}

interface AssistantPanelProps {
  className?: string;
  defaultOpen?: boolean;
  /** The panel's name on screen. */
  title?: string;
}
