import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { AgentIcon } from "../AgentIcon";
import { Markdown } from "../Markdown";
import { Refusal } from "../Refusal";
import { Button } from "../ui/Button";
import { type ChatStream, streamChat } from "../../lib/sse";
import { useOpenForm, useScreen } from "../../lib/screen";
import { cn } from "../../lib/utils";
import { useAuth } from "../../store/auth";
import type { FillEvent, ScreenValue } from "../../types/screen";

type Message =
  | { id: string; kind: "person" | "agent" | "error"; text: string }
  | { id: string; kind: "refused"; error: unknown }
  | { id: string; kind: "fill"; fill: FillEvent; labels: Record<string, string>;
      applied: boolean; undone: boolean; undoError: unknown };

let next = 0;
const rid = (): string => `s${++next}`;

const shown = (value: ScreenValue): string => (value === null || value === "" ? "(empty)" : String(value));

/**
 * A conversation with the company's Screen Assistant about the screen the person is
 * on (CRADLE-DECISIONS.md #99–#102), the transport Cradle's AssistantPanel uses,
 * styled for Garage Desk. Each message carries the screen's description; nothing is
 * sent on its own. On a declared form it may fill it: each value with where it came
 * from, and Undo fill. Used in the Assistant panel's "This screen" tab and, `compact`,
 * inside the price dialog, which is modal and so keeps the panel out of reach.
 */
export function ScreenChat({ compact = false, className }: { compact?: boolean; className?: string }): ReactElement {
  const token = useAuth((s) => s.token);
  const registry = useScreen();
  const form = useOpenForm();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const streamRef = useRef<ChatStream | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => streamRef.current?.cancel(), [token]);
  // braces: scrollIntoView returns a Promise in current browsers, and an effect may return only a clean-up
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [messages]);

  const add = (message: Message): void => setMessages((prev) => [...prev, message]);
  const patch = (id: string, change: Partial<Extract<Message, { kind: "fill" }>>): void =>
    setMessages((prev) => prev.map((m) => (m.id === id && m.kind === "fill" ? { ...m, ...change } : m)));

  function send(e: FormEvent): void {
    e.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;
    const screen = registry.describe() ?? { page: window.location.pathname };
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
        const labels = Object.fromEntries((screen.form?.fields ?? []).map((f) => [f.name, f.label || f.name]));
        add({ id: rid(), kind: "fill", fill, labels, applied: registry.applyFill(fill), undone: false, undoError: null });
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
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div role="log" aria-live="polite" aria-label="Conversation with the Screen Assistant"
        className={cn("space-y-3 overflow-y-auto", compact ? "max-h-48" : "flex-1 p-3")}>
        {messages.length === 0 && (
          <p className="text-sm text-muted">
            {form ? `I can fill "${form.title}" from what you tell me, or help with this screen.`
              : "Ask how to do something here, where to find something, or who can do it."}
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id}>
            {m.kind === "refused" ? <Refusal error={m.error} />
              : m.kind === "fill" ? <FillNote message={m} onUndo={() => void undo(m)} />
              : m.kind === "error" ? <p role="alert" className="border-l-2 border-negative pl-3 text-sm text-negative">{m.text}</p>
              : m.kind === "agent" ? (
                <div className="border-l-2 border-system pl-3 text-sm">
                  <span className="mb-1 flex items-center gap-1 text-xs font-medium text-system"><AgentIcon /> Screen Assistant · AI</span>
                  <Markdown text={m.text} className="text-fg" />
                </div>
              ) : <p className="ml-8 whitespace-pre-wrap rounded-ds bg-raised px-3 py-2 text-sm text-fg">{m.text}</p>}
          </div>
        ))}
        {streaming && messages[messages.length - 1]?.kind !== "agent" && (
          <p className="text-sm text-muted">…</p>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className={cn("flex gap-2", compact ? "pt-2" : "border-t border-line p-3")}>
        <input value={input} onChange={(e) => setInput(e.target.value)} disabled={streaming}
          placeholder={compact ? "Ask the assistant to fill this" : "Ask about this screen"}
          aria-label="Message to the Screen Assistant"
          className="flex-1 rounded-ds border border-line bg-raised px-3 py-1.5 text-sm text-fg placeholder:text-muted focus-visible:border-accent focus-visible:outline-none disabled:opacity-50" />
        <Button type="submit" size="sm" disabled={streaming || !input.trim()}>Send</Button>
      </form>
    </div>
  );
}

function FillNote({ message, onUndo }: { message: Extract<Message, { kind: "fill" }>; onUndo: () => void }): ReactElement {
  return (
    <div className="rounded-ds bg-[var(--ds-fill)] p-2 text-sm text-fg">
      <p>{message.undone ? "Undone — the form is back as it was."
        : message.applied ? "I filled the form. Check it before you save:"
        : "I filled a form that is no longer open."}</p>
      <ul className="mt-1 space-y-0.5">
        {Object.entries(message.fill.fields).map(([name, f]) => (
          <li key={name}>{message.labels[name] ?? name}: {shown(f.value)} <span className="text-muted">— from {f.source}</span></li>
        ))}
      </ul>
      {message.applied && !message.undone && (
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onUndo}>Undo fill</Button>
      )}
      <Refusal error={message.undoError} className="mt-2" />
    </div>
  );
}
