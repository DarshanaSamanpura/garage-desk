import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Activity } from "./components/Activity";
import { Briefing } from "./components/Briefing";
import { Corrections } from "./components/Corrections";
import { Budgets } from "./components/Budgets";
import { Delegations } from "./components/Delegations";
import { MoveDialog } from "./components/MoveDialog";
import { Schedules } from "./components/Schedules";
import { StopControl } from "./components/StopControl";
import { Subscriptions } from "./components/Subscriptions";
import { useAgentSeat, useCapabilityWords, useRetireAgent, useSetJob } from "./hooks";
import { useChart } from "../Org/hooks";
import { AgentIcon } from "../../components/AgentIcon";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { MemoryField } from "../../components/MemoryField";
import { PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { Textarea } from "../../components/ui/Textarea";
import { useCan } from "../../lib/entitlements";
import { cn } from "../../lib/utils";
import type { AgentSeatDetail } from "../../types/org";

/**
 * One agent seat in detail (VIRTUAL-EMPLOYEES-FRONTEND.md §4): its job, what it
 * remembers (Decision 108), what it may do and its limits, the work that wakes it, its schedules, budget and
 * waiting time, and moving or retiring it. The form beside the setup conversation.
 */
export default function AgentSeatPage(): ReactElement {
  const { seatId = "" } = useParams();
  const seat = useAgentSeat(seatId);
  if (seat.isPending) return <div className="p-4"><Spinner label="Loading the agent" /></div>;
  if (seat.error) {
    return (
      <div className="space-y-3 p-4">
        <Refusal error={seat.error} />
        <Link to="/agents" className="text-sm text-neutral hover:text-fg">Back to my agents</Link>
      </div>
    );
  }
  return <SeatView seat={seat.data} />;
}

function SeatView({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const words = useCapabilityWords();
  const canChart = useCan("org_chart:read");
  const chart = useChart(canChart);
  const can = {
    chat: useCan("org_agent:chat"), converse: useCan("org_agent:converse"),
    briefing: useCan("org_agent:read_briefing"), activity: useCan("org_agent:read_activity"),
    runs: useCan("org_agent:list_runs"), memory: useCan("org_agent:set_memory"), corrections: useCan("org_agent:list_corrections"), policy: useCan("org_agent:set_compute_policy"), move: useCan("org_agent:move"), preview: useCan("org_agent:preview_move"), retire: useCan("org_agent:retire"),
  };
  const retire = useRetireAgent(seat.id);
  const navigate = useNavigate();
  const [moving, setMoving] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const system = seat.layer === "system";
  const parent = chart.data?.find((p) => p.id === seat.reports_to);

  return (
    <div>
      <PageHeader
        title={<span className={cn("flex items-center gap-2", system ? "text-system" : "text-agent")}>
          <Link to="/agents" className="text-muted hover:text-fg">My agents</Link> /
          <AgentIcon /> {seat.title}</span>}
        intro={<>AI · {seat.layer}{parent && <> · reports to {parent.title}</>}</>}
        action={<div className="flex flex-wrap gap-2">
          {can.chat && <Link to={`/agents/${seat.id}/talk`} className="text-sm text-neutral hover:text-fg">Talk to it</Link>}
          {can.converse && <Link to={`/agents/${seat.id}/setup`} className="text-sm text-neutral hover:text-fg">Change by conversation</Link>}
        </div>}
      />
      <StopControl seat={seat} />
      <Job seat={seat} />
      <MemoryField key={seat.id} seatId={seat.id} memory={seat.memory} editable={can.memory}
        className="border-b border-line px-4 py-3" />
      {can.briefing && <Briefing seatId={seat.id} />}
      <Delegations seat={seat} words={words} />
      <Subscriptions seat={seat} />
      <Schedules seat={seat} />
      <Budgets seat={seat} />
      {(can.activity || can.runs || can.policy) && <Activity seat={seat} />}
      {can.corrections && <Corrections seatId={seat.id} words={words} />}
      <div className="flex flex-wrap gap-2 px-4 py-3">
        {can.move && can.preview && canChart && <Button size="sm" variant="outline" onClick={() => setMoving(true)}>Move beneath another seat…</Button>}
        {can.retire && <Button size="sm" variant="ghost" onClick={() => { retire.reset(); setRetiring(true); }}>Retire this agent…</Button>}
      </div>
      {moving && chart.data && (
        <MoveDialog seatId={seat.id} title={seat.title} currentParent={seat.reports_to} seats={chart.data}
          words={words} onClose={() => setMoving(false)} />
      )}
      <ConfirmDialog open={retiring} onOpenChange={setRetiring} title={`Retire ${seat.title}?`}
        confirm="Retire the agent" destructive pending={retire.isPending} error={retire.error}
        onConfirm={() => retire.mutate(undefined, { onSuccess: () => navigate("/agents") })}>
        It stops working and leaves the chart. What it did stays in the records and the audit trail.
      </ConfirmDialog>
    </div>
  );
}

/** Its job — the standing instruction its model works from. */
function Job({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const canEdit = useCan("org_agent:set_description");
  const set = useSetJob(seat.id);
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(seat.description ?? "");
  useEffect(() => setText(seat.description ?? ""), [seat.description]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    set.mutate(text.trim(), { onSuccess: () => setEditing(false) });
  }

  return (
    <Section title="Its job" action={canEdit && !editing && (
      <Button size="sm" variant="outline" onClick={() => { set.reset(); setEditing(true); }}>Edit</Button>
    )}>
      {editing ? (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={id} className="sr-only">Its job</label>
          <Textarea id={id} rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          <Refusal error={set.error} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={set.isPending}>Save the job</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : seat.description ? (
        <p className="whitespace-pre-wrap text-sm">{seat.description}</p>
      ) : (
        <p className="text-sm text-muted">No job written yet — it does not know what it is for.</p>
      )}
    </Section>
  );
}
