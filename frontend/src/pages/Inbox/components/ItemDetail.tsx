import type { ReactElement } from "react";
import { Conversation } from "./Conversation";
import { Decisions } from "./Decisions";
import { EarlierVersions, ProposalView } from "./ProposalView";
import { Learned, WhyAsking } from "./WhyAsking";
import { AgentIcon } from "../../../components/AgentIcon";
import { CaseRef } from "../../../components/CaseRef";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Spinner } from "../../../components/ui/Spinner";
import { useCan } from "../../../lib/entitlements";
import { useInboxItem, usePinnedProposal } from "../../../lib/inbox";
import { useActingSeatId } from "../../../lib/seats";
import type { Item } from "../../../types/inbox";
import { KIND_WORDS, STATE_WORDS, dueWords, raisedWords, time } from "../words";

/** One request: what will happen, why, what the agent did, and the decision. */
export function ItemDetail({ itemId }: { itemId: string }): ReactElement {
  const item = useInboxItem(itemId);
  if (item.isPending) return <div className="p-4"><Spinner label="Loading the request" /></div>;
  if (item.error) return <div className="p-4"><Refusal error={item.error} /></div>;
  return <ItemView item={item.data} />;
}

function ItemView({ item }: { item: Item }): ReactElement {
  const { shown, latest, revised, showLatest } = usePinnedProposal(item);
  const acting = useActingSeatId();
  const canDecide = useCan("inbox:decide");
  const canMessage = useCan("inbox:message");
  const canOpenCases = useCan("org_process:read_case");
  const due = dueWords(item.deadline);
  const open = item.state === "open";

  return (
    <article className="space-y-4 p-4" aria-labelledby="item-title">
      <header className="space-y-1">
        <p className="flex flex-wrap items-center gap-1 text-xs">
          {item.raised_by_seat
            ? <span className="flex items-center gap-1 text-agent"><AgentIcon /> {item.raised_by_seat} · AI</span>
            : <span className="text-muted">Garage Desk</span>}
          <span className="text-muted">
            · asks {item.addressed_to_id === acting ? "you" : `for ${item.addressed_to} (vacant)`}
          </span>
        </p>
        <h2 id="item-title" className="text-lg font-semibold">{item.title}</h2>
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{KIND_WORDS[item.kind]}{raisedWords(item.times_raised)}</span>
          {item.case_ref && <CaseRef caseRef={item.case_ref} linked={canOpenCases} />}
          <span>Raised {time(item.created_at)}</span>
          {open
            ? <span className={due.overdue ? "text-negative" : undefined}>· moves up the chart {due.overdue ? "now — overdue" : `in ${due.text.replace(" left", "")}`} if undecided</span>
            : <span className="font-medium text-fg">· {STATE_WORDS[item.state]}</span>}
        </p>
      </header>

      {revised && latest && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-ds border border-accent bg-accent-dim p-2 text-sm">
          <span>The agent revised this to version {latest.version} since you opened it. You are reading version {shown?.version}.</span>
          <Button size="sm" variant="outline" onClick={showLatest}>Show version {latest.version}</Button>
        </div>
      )}

      {shown && <ProposalView proposal={shown} title={open ? "What will happen if you approve" : "What was proposed"} />}
      {shown && <EarlierVersions proposals={item.proposals} shown={shown.version} />}

      {open && shown && <WhyAsking item={item} proposal={shown} />}
      {open && canDecide && <Decisions item={item} shown={shown} />}
      <Learned item={item} />

      {item.executions.length > 0 && (
        <section className="space-y-1 text-sm">
          <h3 className="font-semibold">What ran</h3>
          <ul className="space-y-1">
            {item.executions.map((e) => (
              <li key={`${e.version}-${e.executed_at}`} className={e.outcome === "succeeded" ? "text-positive" : "text-negative"}>
                Version {e.version} {e.outcome} · {time(e.executed_at)}{e.failure && ` — ${e.failure}`}
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.what_the_agent_did.length > 0 && (
        <section className="space-y-1 text-sm">
          <h3 className="font-semibold">What the agent did first <span className="font-normal text-muted">(from the audit log)</span></h3>
          <ol className="space-y-0.5 font-mono text-xs">
            {item.what_the_agent_did.map((a, i) => (
              <li key={`${a.occurred_at}-${i}`}>
                <span className="text-muted">{time(a.occurred_at)}</span> {a.capability}{" "}
                <span className={a.outcome === "succeeded" ? "text-positive" : "text-negative"}>
                  {a.outcome === "succeeded" ? "✓" : `✗ ${a.failure ?? ""}`}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <Conversation item={item} versionSeen={shown?.version ?? null} canWrite={canMessage} />
    </article>
  );
}
