import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { AgentIcon } from "../../components/AgentIcon";
import { Markdown } from "../../components/Markdown";
import { PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { useAllMyAgents } from "../../components/shell/api";
import { useConversation } from "../../components/shell/useConversation";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { cn } from "../../lib/utils";

/**
 * Talking to one agent (VIRTUAL-EMPLOYEES-FRONTEND.md §4): it answers from its
 * own memory and acts as itself, within what it is given. What it may not do
 * alone goes to the inbox, not through this chat. A refusal before the stream
 * (not yours to talk to, a vacant seat) shows as the server said it.
 */
export default function TalkToAgent(): ReactElement {
  const { seatId = "" } = useParams();
  const agents = useAllMyAgents();
  const { turns, streaming, send } = useConversation(seatId);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  // braces: scrollIntoView returns a Promise in current browsers, and an effect may return only a clean-up
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns]);

  if (agents.isPending) return <div className="p-4"><Spinner label="Loading the agent" /></div>;
  if (agents.error) return <div className="p-4"><Refusal error={agents.error} /></div>;
  const agent = (agents.data ?? []).find((a) => a.id === seatId);
  if (!agent) return <p className="p-4 text-sm">Not found.</p>;
  const title = agent.title;

  function submit(e: FormEvent): void {
    e.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;
    send(text);
    setInput("");
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={<span className="flex items-center gap-2 text-agent"><AgentIcon /> Talk to {title}</span>}
        intro={<>It acts as itself, within what you gave it. Anything it may not do alone waits in your{" "}
          <Link to="/inbox" className="text-neutral hover:text-fg">inbox</Link>.</>}
        action={<Link to={`/agents/${seatId}`} className="text-sm text-neutral hover:text-fg">Agent details</Link>}
      />
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {turns.length === 0 && <p className="text-sm text-muted">Ask it something, or give it a task.</p>}
        {turns.map((t) => t.role === "error" ? (
          <p key={t.id} role="alert" className="border-l-2 border-negative pl-3 text-sm text-negative">{t.text}</p>
        ) : (
          <div key={t.id} className={cn("max-w-3xl text-sm", t.role === "agent" ? "border-l-2 border-agent pl-3" : "ml-auto rounded-ds bg-raised px-3 py-2")}>
            {t.role === "agent" && <span className="mb-1 flex items-center gap-1 text-xs text-agent"><AgentIcon /> {title} · AI</span>}
            {!t.text ? <p className="text-muted">…</p>
              : t.role === "agent" ? <Markdown text={t.text} />
              : <p className="whitespace-pre-wrap leading-relaxed">{t.text}</p>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} disabled={streaming}
          aria-label={`Message to ${title}`} placeholder="Type a message"
          className="flex-1 rounded-ds border border-line bg-raised px-3 py-2 text-sm text-fg placeholder:text-muted focus-visible:border-accent focus-visible:outline-none disabled:opacity-50" />
        <Button type="submit" disabled={streaming || !input.trim()}>Send</Button>
      </form>
    </div>
  );
}
