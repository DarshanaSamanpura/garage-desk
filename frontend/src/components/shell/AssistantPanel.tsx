import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useAllMyAgents } from "./api";
import { ScreenChat } from "./ScreenChat";
import { useConversation, type Turn } from "./useConversation";
import { AgentIcon } from "../AgentIcon";
import { Markdown } from "../Markdown";
import { Refusal } from "../Refusal";
import { Button } from "../ui/Button";
import { Select } from "../ui/Select";
import { Spinner } from "../ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { useActingSeatId } from "../../lib/seats";
import { useUi } from "../../store/ui";
import { cn } from "../../lib/utils";

const OWN_NOTES = "";

type Side = "screen" | "agents";

/**
 * The assistant side panel (AGENT.md §8, Decision 110), in two parts. **This screen**:
 * the company's Screen Assistant, about the screen you are on — help, and filling
 * the form open on it (CRADLE-DECISIONS.md #99–#102). **My agents**: talk to an
 * agent beneath your seat — your personal assistant first — or, with none, to your
 * own notes; anything it may not settle alone comes back to your inbox. Both stay
 * mounted, so switching never loses a conversation. The other is hidden, and only the
 * part shown is flex: Tailwind's flex would override the hidden attribute.
 */
export function AssistantPanel(): ReactElement {
  const setOpen = useUi((s) => s.setAssistantOpen);
  const canAsk = useCan("org_screen_assistant:ask");
  const [side, setSide] = useState<Side>("screen");
  const shown: Side = canAsk ? side : "agents";

  return (
    <aside
      aria-label="Assistant"
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-line bg-surface animate-fade-in md:static md:w-96"
    >
      <div className="flex items-center gap-1 border-b border-line px-3 py-2">
        {canAsk && (["screen", "agents"] as const).map((s) => (
          <Button key={s} size="sm" variant={shown === s ? "outline" : "ghost"} aria-pressed={shown === s}
            onClick={() => setSide(s)}>{s === "screen" ? "This screen" : "My agents"}</Button>
        ))}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setOpen(false)} aria-label="Close the assistant">
          Close
        </Button>
      </div>
      {canAsk && (
        <div data-part="screen" hidden={shown !== "screen"}
          className={cn("min-h-0 flex-1 flex-col", shown === "screen" && "flex")}>
          <ScreenChat className="flex-1" />
        </div>
      )}
      <div data-part="agents" hidden={shown !== "agents"}
        className={cn("min-h-0 flex-1 flex-col", shown === "agents" && "flex")}>
        <MyAgents />
      </div>
    </aside>
  );
}

function MyAgents(): ReactElement {
  const pickerId = useId();
  const agents = useAllMyAgents();
  const acting = useActingSeatId();
  const [chosen, setChosen] = useState<string | null>(null);

  const list = agents.data ?? [];
  const mine = list.find((a) => a.reports_to === acting) ?? list[0];
  const target = chosen ?? mine?.id ?? OWN_NOTES;
  const agent = list.find((a) => a.id === target);

  return (
    <>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <label htmlFor={pickerId} className="whitespace-nowrap text-sm text-muted">Talk to</label>
        <Select id={pickerId} value={target} onChange={(e) => setChosen(e.target.value)} className="py-1 text-sm">
          {list.map((a) => (
            <option key={a.id} value={a.id}>{a.title}</option>
          ))}
          <option value={OWN_NOTES}>My own notes (no actions)</option>
        </Select>
      </div>
      <Refusal error={agents.error} className="m-3" />
      {/* Wait for the agents: a message sent first would go to the notes, then vanish when the default switches */}
      {agents.isPending
        ? <div className="p-3"><Spinner label="Loading your agents" /></div>
        : <Thread key={target} agentSeatId={target || null} agentTitle={agent?.title ?? null} />}
    </>
  );
}

function Thread({ agentSeatId, agentTitle }: ThreadProps): ReactElement {
  const { turns, streaming, send } = useConversation(agentSeatId);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  // braces: scrollIntoView returns a Promise in current browsers, and an effect may return only a clean-up
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;
    send(text);
    setInput("");
  }

  return (
    <>
      <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {turns.length === 0 && (
          <p className="text-sm text-muted">
            {agentTitle
              ? `Ask ${agentTitle} to look something up or do a task. What it may not do alone comes to your inbox.`
              : "No assistant here — this keeps your own notes but cannot act."}
          </p>
        )}
        {turns.map((t) => <TurnView key={t.id} turn={t} agentTitle={agentTitle} />)}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={streaming}
          placeholder="Type a message"
          aria-label="Message to the assistant"
          className="flex-1 rounded-ds border border-line bg-raised px-3 py-1.5 text-sm text-fg placeholder:text-muted focus-visible:border-accent focus-visible:outline-none disabled:opacity-50"
        />
        <Button type="submit" size="sm" disabled={streaming || !input.trim()}>Send</Button>
      </form>
    </>
  );
}

interface ThreadProps {
  agentSeatId: string | null;
  agentTitle: string | null;
}

function TurnView({ turn, agentTitle }: { turn: Turn; agentTitle: string | null }): ReactElement {
  if (turn.role === "error") {
    return <p role="alert" className="border-l-2 border-negative pl-3 text-sm text-negative">{turn.text}</p>;
  }
  const fromAgent = turn.role === "agent";
  return (
    <div className={cn("text-sm", fromAgent ? "border-l-2 border-agent pl-3" : "ml-8 rounded-ds bg-raised px-3 py-2")}>
      {fromAgent && (
        <span className="mb-1 flex items-center gap-1 text-xs font-medium text-agent">
          <AgentIcon /> {agentTitle ? `${agentTitle} · AI` : "Notes"}
        </span>
      )}
      {!turn.text ? <p className="text-muted">…</p>
        : fromAgent ? <Markdown text={turn.text} className="text-fg" />
        : <p className="whitespace-pre-wrap leading-relaxed text-fg">{turn.text}</p>}
    </div>
  );
}
