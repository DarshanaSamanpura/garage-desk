import type { ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { useCan } from "../../../lib/entitlements";
import { useDryRun, verdictWords } from "../../../lib/dryRun";
import type { Item, Proposal } from "../../../types/inbox";

/**
 * "Why this is asking you": the dry run of the agent's proposal, as the agent
 * (Decision 102, CRADLE-DECISIONS.md #94) — which limit or risk sends it to a person.
 * Nothing is done. Shown only to a viewer who may dry-run the agent.
 */
export function WhyAsking({ item, proposal }: { item: Item; proposal: Proposal }): ReactElement | null {
  const allowed = useCan("org_agent:dry_run") && item.raised_by_seat_id !== null;
  const why = useDryRun(item.raised_by_seat_id, proposal.capability, proposal.arguments, allowed);
  if (!allowed) return null;
  return (
    <section className="space-y-1 text-sm" aria-labelledby={`why-${item.id}`}>
      <h3 id={`why-${item.id}`} className="font-semibold">Why this is asking you</h3>
      {why.isPending && <p className="text-xs text-muted">Checking…</p>}
      {why.error && <Refusal error={why.error} />}
      {why.data && <p>{verdictWords(why.data)}</p>}
    </section>
  );
}

/** After the decision: whether the agent learns from what the person changed. */
export function Learned({ item }: { item: Item }): ReactElement | null {
  const c = item.correction;
  if (!c) return null;
  const words = c.withdrawn_at ? "Your edit was kept; its lesson was withdrawn."
    : c.teach ? "Learned from your edit." : "Your edit was kept, not taught.";
  return <p role="status" className="text-sm text-agent">{words}</p>;
}
