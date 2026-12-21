import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { useClassify } from "./hooks";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { useCan } from "../../lib/entitlements";
import { when } from "../../lib/money";
import { cn } from "../../lib/utils";
import type { CustomerMessage } from "../../types/garage";

const VERDICT_TONE = { yes: "good", no: "bad", unclear: "attention" } as const;

/** Messages as a conversation list: replies marked, readable as yes / no / unclear. */
export function MessageList({ messages, linkJobs = true }: { messages: CustomerMessage[]; linkJobs?: boolean }): ReactElement {
  return (
    <ul className="divide-y divide-line">
      {messages.map((m) => <Row key={m.id} message={m} linkJobs={linkJobs} />)}
    </ul>
  );
}

function Row({ message: m, linkJobs }: { message: CustomerMessage; linkJobs: boolean }): ReactElement {
  const canClassify = useCan("customer_message:classify_reply");
  const canJob = useCan("job:read");
  const classify = useClassify();
  const inbound = m.direction === "in";
  return (
    <li className={cn("space-y-1 py-2 text-sm", inbound && "border-l-2 border-neutral pl-3")}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {inbound ? "From the customer" : "To the customer"} · {m.channel.toUpperCase()}
          {m.address && <span className="font-mono"> · {m.address}</span>}
          {m.kind !== "message" && ` · ${m.kind}`}
          {linkJobs && canJob && m.job_id && <> · <Link to={`/jobs/${m.job_id}`} className="text-neutral hover:text-fg">the job</Link></>}
        </span>
        <span className="flex items-center gap-2">
          {m.status === "stubbed" && <StatusChip tone="quiet">SMS stub</StatusChip>}
          <span className="font-mono">{when(m.created_at)}</span>
        </span>
      </div>
      {m.subject && <p className="font-medium">{m.subject}</p>}
      <p className="whitespace-pre-wrap">{m.body}</p>
      {inbound && canClassify && (
        <div className="flex items-center gap-2">
          {classify.data
            ? <StatusChip tone={VERDICT_TONE[classify.data.verdict]}>{`Read as: ${classify.data.verdict}`}</StatusChip>
            : <Button size="sm" variant="ghost" disabled={classify.isPending} onClick={() => classify.mutate(m.id)}>Read the reply</Button>}
          <Refusal error={classify.error} />
        </div>
      )}
    </li>
  );
}
