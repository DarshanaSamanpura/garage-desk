import { useId, type ReactElement } from "react";
import { CaseRef } from "../../../components/CaseRef";
import { Empty, LoadMore, Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { Spinner } from "../../../components/ui/Spinner";
import { useCan } from "../../../lib/entitlements";
import { day as dayWords, when } from "../../../lib/money";
import type { AgentRun, AgentSeatDetail, ComputeAtCap } from "../../../types/org";
import { useAgentActivity, useAgentRuns, useSetComputeAtCap } from "../hooks";
import { OUTCOME_WORDS, TRIGGER_WORDS, dayLines, tokens } from "../words";

/**
 * How hard it has been working (Decision 101, CRADLE-DECISIONS.md #89): the last
 * week a line a day, then its latest runs. For the administrator, what happens
 * at its model-use (tokens) cap.
 */
export function Activity({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const can = { activity: useCan("org_agent:read_activity"), runs: useCan("org_agent:list_runs"),
                policy: useCan("org_agent:set_compute_policy") };
  const activity = useAgentActivity(seat.id, can.activity);
  const runs = useAgentRuns(seat.id, can.runs);

  return (
    <Section title="Activity">
      {can.policy && <AtCap seat={seat} />}
      {can.activity && (
        <>
          <h3 className="mb-1 mt-2 text-xs font-semibold uppercase tracking-wide text-muted">The last 7 days</h3>
          {activity.isPending ? <Spinner label="Loading its activity" />
            : activity.error ? <Refusal error={activity.error} />
            : activity.data.by_day.length === 0 ? <Empty>It has not run in the last 7 days.</Empty>
            : (
              <ul className="divide-y divide-line text-sm">
                {dayLines(activity.data.by_day).map((d) => (
                  <li key={d.day} className="flex flex-wrap justify-between gap-2 py-1">
                    <span>{dayWords(d.day)}: {d.runs} {d.runs === 1 ? "run" : "runs"} <span className="text-muted">({d.woke})</span>
                      {d.failed > 0 && <span className="text-negative"> · {d.failed} failed</span>}</span>
                    <span className="font-mono tabular-nums text-muted">{d.tokens.toLocaleString()} tokens</span>
                  </li>
                ))}
              </ul>
            )}
        </>
      )}
      {can.runs && (
        <>
          <h3 className="mb-1 mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Latest runs</h3>
          {runs.query.isPending ? <Spinner label="Loading its runs" />
            : runs.query.error ? <Refusal error={runs.query.error} />
            : runs.items.length === 0 ? <Empty>No runs yet.</Empty>
            : (
              <>
                <ul className="divide-y divide-line text-sm">{runs.items.map((r) => <RunRow key={r.id} run={r} />)}</ul>
                <LoadMore list={runs} noun="runs" />
              </>
            )}
        </>
      )}
    </Section>
  );
}

function RunRow({ run }: { run: AgentRun }): ReactElement {
  const outcome = run.outcome ? OUTCOME_WORDS[run.outcome] : "running";
  return (
    <li className="flex flex-wrap justify-between gap-2 py-1">
      <span>
        {when(run.started_at)} · {TRIGGER_WORDS[run.trigger]}
        {run.case_ref && <> · <CaseRef caseRef={run.case_ref} /></>}
        {" · "}<span className={run.outcome && run.outcome !== "done" ? "text-negative" : undefined}>{outcome}</span>
        {run.refused_why && <span className="text-muted"> ({run.refused_why})</span>}
      </span>
      <span className="font-mono tabular-nums text-muted">{tokens(run).toLocaleString()} tokens</span>
    </li>
  );
}

const CHOICES: { value: string; at: ComputeAtCap | null; words: string }[] = [
  { value: "", at: null, words: "Follow Garage Desk's setting" },
  { value: "measure", at: "measure", words: "Keep counting" },
  { value: "stop", at: "stop", words: "Stop" },
];

/** The administrator's choice at its tokens cap; Garage Desk's own setting counts only. */
function AtCap({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const id = useId();
  const set = useSetComputeAtCap(seat.id);
  const effective = seat.compute_at_cap_effective === "stop" ? "it stops" : "it keeps counting";
  return (
    <div className="space-y-1 text-sm">
      <Label htmlFor={id}>When it reaches its model-use cap</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Select id={id} value={seat.compute_at_cap ?? ""} disabled={set.isPending}
          onChange={(e) => set.mutate(CHOICES.find((c) => c.value === e.target.value)?.at ?? null)}>
          {CHOICES.map((c) => <option key={c.value} value={c.value}>{c.words}</option>)}
        </Select>
        <span className="text-muted">Now {effective}.</span>
      </div>
      <Refusal error={set.error} />
    </div>
  );
}
