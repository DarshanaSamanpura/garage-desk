import { useId, useState, type FormEvent, type ReactElement } from "react";
import { AgentIcon } from "../../../components/AgentIcon";
import { Markdown } from "../../../components/Markdown";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Textarea } from "../../../components/ui/Textarea";
import { useSendMessage } from "../../../lib/inbox";
import { cn } from "../../../lib/utils";
import type { Item, MessageResult } from "../../../types/inbox";
import { time } from "../words";

/**
 * Talk to the agent about the item. Only the person's own words, never
 * pre-filled (rule 4); each message says which version it was written
 * against. If an approval classifier is installed, "go ahead" in their own
 * words approves the version on screen.
 */
export function Conversation({ item, versionSeen, canWrite }: ConversationProps): ReactElement {
  const send = useSendMessage(item.id);
  const boxId = useId();
  const [body, setBody] = useState("");

  function submit(e: FormEvent): void {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    send.mutate({ body: text, versionSeen }, { onSuccess: () => setBody("") });
  }

  return (
    <section aria-labelledby={`${boxId}-title`} className="space-y-2">
      <h3 id={`${boxId}-title`} className="text-sm font-semibold">Conversation</h3>
      {item.messages.length === 0 ? (
        <p className="text-sm text-muted">No messages yet.</p>
      ) : (
        <ol className="space-y-2">
          {item.messages.map((m) => (
            <li key={m.seq} className={cn("text-sm", m.author_kind === "agent" ? "border-l-2 border-agent pl-3" : "border-l-2 border-line pl-3")}>
              <span className="flex items-center gap-1 text-xs text-muted">
                {m.author_kind === "agent" ? <span className="flex items-center gap-1 text-agent"><AgentIcon /> Agent</span>
                  : m.author_kind === "system" ? "Garage Desk" : "Person"}
                · {time(m.created_at)}
                {m.version_seen !== null && <span className="font-mono"> · on v{m.version_seen}</span>}
              </span>
              {m.author_kind === "agent" ? <Markdown text={m.body} /> : <p className="whitespace-pre-wrap">{m.body}</p>}
            </li>
          ))}
        </ol>
      )}
      {canWrite && item.state === "open" && (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={boxId} className="block text-xs text-muted">
            Your reply{versionSeen !== null && <>, about version {versionSeen}</>}.
          </label>
          <Textarea id={boxId} rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
          <Button type="submit" size="sm" variant="outline" disabled={send.isPending || !body.trim()}>Send reply</Button>
          <Refusal error={send.error} />
          {send.data && <Heard result={send.data} />}
        </form>
      )}
    </section>
  );
}

function Heard({ result }: { result: MessageResult }): ReactElement | null {
  if (result.stale) {
    return <p role="status" className="text-sm text-accent">Your reply approved an older version, so nothing ran. Read the new one.</p>;
  }
  if (result.verdict === "approve" && result.state === "approved") {
    return <p role="status" className="text-sm text-positive">Taken as your approval — it ran.</p>;
  }
  if (result.verdict === "reject") return <p role="status" className="text-sm text-muted">Taken as a no.</p>;
  return null;
}

interface ConversationProps {
  item: Item;
  /** The proposal version on screen, or null when the item proposes nothing. */
  versionSeen: number | null;
  canWrite: boolean;
}
