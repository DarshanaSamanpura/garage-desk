import type { ReactElement } from "react";
import { CaseRef } from "../../../components/CaseRef";
import { Empty, LoadMore, Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Spinner } from "../../../components/ui/Spinner";
import { useCan } from "../../../lib/entitlements";
import { when } from "../../../lib/money";
import type { AgentCorrection } from "../../../types/org";
import { useAgentCorrections, useWithdrawCorrection } from "../hooks";
import { correctionState, correctionSubject, fieldWords, shownValue } from "../words";

/**
 * What people corrected in its proposals before approving them (Decision 102,
 * CRADLE-DECISIONS.md #96–#97), or in a form the Screen Assistant filled before
 * saving it (#102, Decision 107): what changed, before and after, who, and whether
 * it is taught. Withdrawing a lesson stops the agent being told it.
 */
export function Corrections({ seatId, words }: { seatId: string; words: (k: string) => string }): ReactElement {
  const list = useAgentCorrections(seatId, true);
  const canWithdraw = useCan("org_agent:withdraw_correction");
  const withdraw = useWithdrawCorrection(seatId);
  return (
    <Section title="What people corrected">
      <Refusal error={withdraw.error} className="mb-2" onDismiss={() => withdraw.reset()} />
      {list.query.isPending ? <Spinner label="Loading what people corrected" />
        : list.query.error ? <Refusal error={list.query.error} />
        : list.items.length === 0 ? <Empty>Nothing yet. When you change one of its proposals before approving it, the change shows here.</Empty>
        : (
          <>
            <ul className="divide-y divide-line text-sm">
              {list.items.map((c) => (
                <CorrectionRow key={c.id} correction={c} words={words}
                  onWithdraw={canWithdraw && c.teach && !c.withdrawn_at ? () => withdraw.mutate(c.id) : undefined}
                  pending={withdraw.isPending} />
              ))}
            </ul>
            <LoadMore list={list} noun="corrections" />
          </>
        )}
    </Section>
  );
}

function CorrectionRow(props: { correction: AgentCorrection; words: (k: string) => string;
  onWithdraw?: () => void; pending: boolean }): ReactElement {
  const c = props.correction;
  return (
    <li className="space-y-1 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p>
          {correctionSubject(c, props.words)} · {when(c.created_at)}{c.corrected_by && <> · by {c.corrected_by}</>}
          {c.case_ref && <> · <CaseRef caseRef={c.case_ref} /></>}
        </p>
        <span className="flex items-center gap-2 text-xs text-muted">
          {correctionState(c)}
          {props.onWithdraw && (
            <Button size="sm" variant="ghost" disabled={props.pending} onClick={props.onWithdraw}
              aria-label={`Withdraw the lesson from ${when(c.created_at)}`}>Withdraw</Button>
          )}
        </span>
      </div>
      <dl className="grid gap-1 text-xs">
        {c.changed.map((field) => (
          <div key={field} className="grid gap-1 md:grid-cols-[8rem_1fr_1fr]">
            <dt className="font-medium text-muted">
              {fieldWords(c, field)}
              {c.untaught.includes(field) && <span className="block font-normal">kept, not taught</span>}
            </dt>
            <dd className="whitespace-pre-wrap break-words rounded-ds bg-raised p-1 text-muted line-through">{shownValue(c.before[field])}</dd>
            <dd className="whitespace-pre-wrap break-words rounded-ds bg-raised p-1 text-fg">{shownValue(c.after[field])}</dd>
          </div>
        ))}
      </dl>
      {c.note && <p className="text-xs text-muted">“{c.note}”</p>}
    </li>
  );
}
