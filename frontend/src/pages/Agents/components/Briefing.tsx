import type { ReactElement } from "react";
import { useAgentBriefing } from "../hooks";
import { Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Spinner } from "../../../components/ui/Spinner";

/**
 * What the agent is told at the start of every run, exactly as it reads it
 * (VIRTUAL-EMPLOYEES-FRONTEND.md, "Agent seat (detailed)"; AGENT.md §8, Decision 100):
 * what it may do, what it is waiting on, and the lessons people taught it by correcting
 * it (Decision 102). Shown as written, never reworded.
 */
export function Briefing({ seatId }: { seatId: string }): ReactElement {
  const briefing = useAgentBriefing(seatId, true);
  return (
    <Section title="What it is told">
      {briefing.isPending && <Spinner label="Loading what it is told" />}
      {briefing.error && <Refusal error={briefing.error} />}
      {briefing.data && (
        <div className="grid gap-3 md:grid-cols-2">
          <Told heading="What it may do" text={briefing.data.authority} />
          <Told heading="What it is waiting on" text={briefing.data.open_loops} />
          <Told heading="Lessons it has learned" text={briefing.data.lessons || "None yet: nobody has taught it by correcting it."} />
        </div>
      )}
    </Section>
  );
}

function Told({ heading, text }: { heading: string; text: string }): ReactElement {
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{heading}</h3>
      <p className="whitespace-pre-wrap break-words rounded-ds border border-line bg-raised p-2 text-xs text-fg">{text}</p>
    </div>
  );
}
