import type { ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { useCase } from "./hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { CaseRef } from "../../components/CaseRef";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { cn } from "../../lib/utils";
import type { Case } from "../../types/process";
import { KIND_WORDS, STATE_WORDS, time } from "../Inbox/words";

/**
 * One case — a record and those handled with it (VIRTUAL-EMPLOYEES-FRONTEND.md
 * §4): where it stands, who is on it now, every step and who took it (agents
 * marked), refusals and inbox requests. Every reference through CaseRef (F11);
 * a case the viewer may not read is "Not found." (F3).
 */
export default function CaseView(): ReactElement {
  const { caseRef = "" } = useParams();
  const data = useCase(caseRef);
  if (data.isPending) return <div className="p-4"><Spinner label="Loading the case" /></div>;
  if (data.error) return <Refusal error={data.error} className="m-4" />;
  return <CaseBody c={data.data} />;
}

function CaseBody({ c }: { c: Case }): ReactElement {
  const canInbox = useCan("inbox:read");
  return (
    <div>
      <PageHeader title={<span className="flex items-center gap-2">Case <CaseRef caseRef={c.case} linked={false} /></span>}
        intro={<>Last step: {c.where.last_step ?? "none yet"}{c.where.waiting_on.length > 0 && <> · waiting on {c.where.waiting_on.join(", ")}</>}</>} />
      {c.working_now.length > 0 && (
        <Section title="On it now" count={c.working_now.length}>
          <ul className="space-y-1 text-sm">
            {c.working_now.map((w) => (
              <li key={`${w.seat}-${w.since}`}>
                <span className="font-medium">{w.seat}</span>{" "}
                <span className="text-muted">
                  {w.waiting === null ? `working since ${time(w.since)}`
                    : w.waiting === "person" ? "done with its part, waiting on a person"
                    : `waiting on someone outside${w.waiting_until ? ` until ${time(w.waiting_until)}` : ""}`}
                  {w.waiting_reason && ` — ${w.waiting_reason}`}
                </span>
                {w.waiting_item && canInbox && <> · <Link to={`/inbox/${w.waiting_item}`} className="text-neutral hover:text-fg">the request</Link></>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="What happened" count={c.history.length}>
        {c.history.length === 0 ? <Empty>Nothing recorded yet.</Empty> : (
          <ol className="space-y-2 text-sm">
            {c.history.map((s, i) => (
              <li key={`${s.at}-${i}`} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-mono text-xs text-muted">{time(s.at)}</span>
                <span className={cn("inline-flex items-center gap-1", s.actor_kind === "agent" ? "text-agent" : "text-fg")}>
                  {s.actor_kind === "agent" && <AgentIcon />}{s.seat ?? (s.actor_kind === "agent" ? "an agent" : "a person")}
                </span>
                <span className="font-mono text-xs">{s.capability}</span>
                <CaseRef caseRef={s.case} />
                {s.item_id && <span className="text-xs text-muted">· approved in the inbox{canInbox && <> (<Link to={`/inbox/${s.item_id}`} className="text-neutral hover:text-fg">request</Link>)</>}</span>}
                {s.preapproved_by && (
                  <span className="text-xs text-muted">
                    · without asking, under the rule “{s.preapproved_by.rule}”{s.preapproved_by.set_by && <>, set by {s.preapproved_by.set_by}</>}
                  </span>
                )}
                {s.related.length > 0 && <span className="flex flex-wrap gap-1">{s.related.map((r) => <CaseRef key={r} caseRef={r} />)}</span>}
              </li>
            ))}
          </ol>
        )}
      </Section>
      {c.refusals.length > 0 && (
        <Section title="Refused" count={c.refusals.length}>
          <ul className="space-y-1 text-sm">
            {c.refusals.map((r, i) => (
              <li key={`${r.occurred_at}-${i}`}>
                <span className="font-mono text-xs text-muted">{time(r.occurred_at)}</span>{" "}
                <span className="font-mono text-xs">{r.capability}</span> by {r.actor_kind === "agent" ? "an agent" : "a person"}
                {r.failure && <span className="text-negative"> — {r.failure}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {c.items.length > 0 && (
        <Section title="Inbox requests" count={c.items.length}>
          <ul className="space-y-1 text-sm">
            {c.items.map((it) => (
              <li key={it.id}>
                {canInbox ? <Link to={`/inbox/${it.id}`} className="text-neutral hover:text-fg">{it.title}</Link> : it.title}
                <span className="text-muted"> · {KIND_WORDS[it.kind]} · {STATE_WORDS[it.state]} · waiting on {it.waiting_on}</span>
                {it.overdue && <span className="text-negative"> · overdue</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
