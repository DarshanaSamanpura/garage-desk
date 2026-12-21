import { useState, type ReactElement } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EstimateCard } from "./components/EstimateCard";
import { LabourPicker } from "./components/LabourPicker";
import { PriceDialog } from "./components/PriceDialog";
import { JobParts } from "./components/JobParts";
import { WorkActions } from "./components/WorkActions";
import { useAssign, useCreateEstimate, useDraftNotes, useEstimates, useJob, useJobStep, usePlanLabour, usePromise } from "./hooks";
import { JOB_WORDS, isLate, netOf } from "./words";
import { AgentIcon } from "../../components/AgentIcon";
import { useScreenRecord } from "../../components/shell/screen";
import { CaseRef } from "../../components/CaseRef";
import { FormDialog } from "../../components/FormDialog";
import { Empty, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/Dialog";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { useCan } from "../../lib/entitlements";
import { garageInput } from "../../lib/garageTime";
import { amount, lkr, when } from "../../lib/money";
import type { Estimate, JobDetail } from "../../types/garage";
import { useIssueInvoice } from "../Money/hooks";
import { JobMessages } from "../Messages/JobMessages";

/**
 * The job card (the reviewed design): who and what up top, the work and its
 * estimates in the middle, money and people beside, the history underneath.
 * Each control shows only with the capability behind it.
 */
export default function JobCard(): ReactElement {
  const { jobId = "" } = useParams();
  const job = useJob(jobId);
  const canEstimates = useCan("estimate:list");
  const estimates = useEstimates(jobId, canEstimates);
  if (job.isPending) return <div className="p-4"><Spinner label="Loading the job" /></div>;
  if (job.error) return <Refusal error={job.error} className="m-4" />;
  return <Card job={job.data} estimates={estimates.data ?? []} estimatesError={estimates.error} />;
}

function Card({ job, estimates, estimatesError }: { job: JobDetail; estimates: Estimate[]; estimatesError: unknown }): ReactElement {
  const [tab, setTab] = useState("work");
  const canCase = useCan("org_process:read_case");
  useScreenRecord({ type: "job", id: job.id, title: `${job.registration} · ${job.vehicle}` });
  const [label, tone] = JOB_WORDS[job.status];
  return (
    <div className="lg:flex">
      <div className="min-w-0 flex-1">
        <PageHeader
          title={<span className="flex flex-wrap items-center gap-2"><Link to="/jobs" className="text-muted hover:text-fg">Job board</Link> /
            <span className="font-mono">{job.registration}</span><StatusChip tone={tone}>{label}</StatusChip></span>}
          intro={<>{job.vehicle}{job.mileage_in_km ? ` · ${job.mileage_in_km.toLocaleString()} km` : ""} · opened {when(job.opened_at)} · {job.garage}
            {job.promised_at && <span className={isLate(job) ? "text-negative" : undefined}> · promised {when(job.promised_at)}{isLate(job) && " — late"}</span>}
            {job.advisor && ` · advisor ${job.advisor}`}
            {" · "}<Link to={`/vehicles/${job.vehicle_id}`} className="text-neutral hover:text-fg">vehicle</Link>
            {job.customer_name && <>{" · "}<Link to={`/customers/${job.customer_id}`} className="text-neutral hover:text-fg">{job.customer_name}</Link></>}</>}
          action={<JobSteps job={job} />} />
        <Tabs value={tab} onValueChange={setTab} className="px-4 py-3">
          <TabsList>
            <TabsTrigger value="work">Work & estimates</TabsTrigger>
            <TabsTrigger value="parts">Parts</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="work" className="space-y-3">
            <Notes job={job} />
            <PlannedLabourSection job={job} />
            <WorkActions job={job} estimates={estimates} />
            <Refusal error={estimatesError} />
            {estimates.map((e, i) => <EstimateCard key={e.id} estimate={e} index={i + 1} garage={job.garage}
              planned={(job.planned_labour ?? []).map((l) => l.code)} />)}
            <NewEstimate job={job} />
            <WorkLines job={job} />
          </TabsContent>
          <TabsContent value="parts"><JobParts jobId={job.id} /></TabsContent>
          <TabsContent value="messages"><JobMessages job={job} /></TabsContent>
          <TabsContent value="history" className="space-y-2">
            <p>Everything done on this job, by people and agents: <CaseRef caseRef={`job:${job.id}`} linked={canCase} /></p>
            <p><Link to={`/vehicles/${job.vehicle_id}`} className="text-neutral hover:text-fg">This vehicle's earlier jobs</Link></p>
          </TabsContent>
        </Tabs>
      </div>
      <Money job={job} estimates={estimates} />
    </div>
  );
}

function JobSteps({ job }: { job: JobDetail }): ReactElement {
  const can = { assign: useCan("job:assign"), complete: useCan("job:complete"), close: useCan("job:close"),
    on: useCan("job:clock_on"), off: useCan("job:clock_off") };
  const canInvoice = useCan("invoice:issue");
  const canPromise = useCan("job:promise");
  const promise = usePromise();
  const [promising, setPromising] = useState(false);
  const step = useJobStep(job.id);
  const assign = useAssign(job.id);
  const issue = useIssueInvoice(job.id);
  const navigate = useNavigate();
  const [assigning, setAssigning] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const working = job.status === "open" || job.status === "in_progress";
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {can.assign && working && <Button size="sm" variant="outline" onClick={() => { assign.reset(); setAssigning(true); }}>{job.assigned_to ? "Reassign" : "Assign a mechanic"}</Button>}
        {canPromise && working && <Button size="sm" variant="outline" onClick={() => { promise.reset(); setPromising(true); }}>{job.promised_at ? "Change the promise" : "Promise a time"}</Button>}
        {can.on && working && <Button size="sm" variant="outline" disabled={step.isPending} onClick={() => step.mutate("clock-on")}>Clock on</Button>}
        {can.off && working && <Button size="sm" variant="ghost" disabled={step.isPending} onClick={() => step.mutate("clock-off")}>Clock off</Button>}
        {can.complete && job.status === "in_progress" && <Button size="sm" disabled={step.isPending} onClick={() => step.mutate("complete")}>Work done — ready</Button>}
        {can.close && job.status === "completed" && <Button size="sm" disabled={step.isPending} onClick={() => step.mutate("close")}>Close the job</Button>}
        {canInvoice && job.status === "completed" && <Button size="sm" variant="outline" onClick={() => { issue.reset(); setInvoicing(true); }}>Issue the invoice…</Button>}
      </div>
      <Refusal error={step.error} />
      {promising && (
        <FormDialog title={`When is ${job.registration} promised?`} confirm="Save the promise" onClose={() => setPromising(false)}
          pending={promise.isPending} error={promise.error} description="The time the customer was told it would be ready."
          fields={[{ name: "at", label: "Ready by (Colombo time)", type: "datetime-local", required: true, initial: job.promised_at ? garageInput(job.promised_at) : "" }]}
          onSubmit={(v) => promise.mutate({ jobId: job.id, promised_at: v.at }, { onSuccess: () => setPromising(false) })} />
      )}
      {invoicing && (
        <FormDialog title={`Invoice ${job.registration}?`} confirm="Issue it — it cannot be changed" destructive fields={[]}
          description="The approved work becomes a stamped, read-only invoice. A correction is then a credit note."
          onClose={() => setInvoicing(false)} pending={issue.isPending} error={issue.error}
          onSubmit={() => issue.mutate(undefined, { onSuccess: (inv) => navigate(`/invoices/${inv.id}`) })} />
      )}
      {assigning && (
        <FormDialog title={`Assign ${job.registration}`} confirm="Assign" onClose={() => setAssigning(false)}
          pending={assign.isPending} error={assign.error}
          fields={[{ name: "mechanic", label: "Mechanic", required: true, initial: job.assigned_to ?? "", placeholder: "Kamal" }]}
          onSubmit={(v) => assign.mutate(v.mechanic, { onSuccess: () => setAssigning(false) })} />
      )}
    </div>
  );
}

function Notes({ job }: { job: JobDetail }): ReactElement {
  const canDraft = useCan("job:draft");
  const draft = useDraftNotes(job.id);
  const [editing, setEditing] = useState(false);
  return (
    <Section title="What the customer said" className="rounded-ds-lg border px-3"
      action={canDraft && (job.status === "open" || job.status === "in_progress") &&
        <Button size="sm" variant="ghost" onClick={() => { draft.reset(); setEditing(true); }}>{job.notes ? "Edit the job card" : "Write the job card"}</Button>}>
      <p className="text-sm">“{job.complaint || "Nothing recorded"}”</p>
      {job.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{job.notes}</p>}
      {editing && (
        <FormDialog title="The job card" confirm="Save" onClose={() => setEditing(false)} pending={draft.isPending} error={draft.error}
          fields={[{ name: "notes", label: "What to check and do", type: "textarea", required: true, initial: job.notes ?? "" }]}
          onSubmit={(v) => draft.mutate(v.notes, { onSuccess: () => setEditing(false) })} />
      )}
    </Section>
  );
}

function NewEstimate({ job }: { job: JobDetail }): ReactElement | null {
  const allowed = useCan("estimate:create");
  const create = useCreateEstimate(job.id);
  const [open, setOpen] = useState(false);
  if (!allowed || job.status === "closed") return null;
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => { create.reset(); setOpen(true); }}>Add an estimate</Button>
      {open && (
        <PriceDialog title="Add an estimate" confirm="Add it" describe garage={job.garage}
          initialLabour={(job.planned_labour ?? []).map((l) => l.code)} initialOther=""
          pending={create.isPending} error={create.error} onClose={() => setOpen(false)}
          onSubmit={(p) => create.mutate(p, { onSuccess: () => setOpen(false) })} />
      )}
    </>
  );
}

/** The labour the job is expected to need, from the standard list: Intake drafts it, an advisor changes it (Decision 97). */
function PlannedLabourSection({ job }: { job: JobDetail }): ReactElement | null {
  const canPlan = useCan("job:plan_labour");
  const canList = useCan("labour:list");
  const plan = usePlanLabour(job.id);
  const [editing, setEditing] = useState(false);
  const planned = job.planned_labour ?? [];
  const working = job.status === "open" || job.status === "in_progress";
  if (planned.length === 0 && !(canPlan && canList && working)) return null;
  return (
    <Section title="Planned labour" count={planned.length} className="rounded-ds-lg border px-3"
      action={canPlan && canList && working &&
        <Button size="sm" variant="ghost" onClick={() => { plan.reset(); setEditing(true); }}>{planned.length ? "Change the planned labour" : "Plan the labour"}</Button>}>
      {planned.length === 0 ? <Empty>None planned yet.</Empty> : (
        <ul className="divide-y divide-line text-sm">
          {planned.map((l) => (
            <li key={l.code} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span><span className="font-mono text-xs">{l.code}</span> {l.name}
                {l.by_agent && <span className="ml-2 inline-flex items-center gap-1 text-xs text-agent"><AgentIcon /> planned by Intake</span>}</span>
              <span className="font-mono text-xs text-muted tabular-nums">{l.hours} h</span>
            </li>
          ))}
        </ul>
      )}
      {editing && <PlanDialog initial={planned.map((l) => l.code)} pending={plan.isPending} error={plan.error}
        onClose={() => setEditing(false)} onSave={(codes) => plan.mutate(codes, { onSuccess: () => setEditing(false) })} />}
    </Section>
  );
}

function PlanDialog({ initial, pending, error, onClose, onSave }: {
  initial: string[]; pending: boolean; error: unknown; onClose: () => void; onSave: (codes: string[]) => void;
}): ReactElement {
  const [codes, setCodes] = useState(initial);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-lg">
      <form onSubmit={(e) => { e.preventDefault(); onSave(codes); }} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Planned labour</DialogTitle>
          <DialogDescription>The operations this job is expected to need. The estimate is priced from them.</DialogDescription>
        </DialogHeader>
        <LabourPicker selected={codes} onChange={setCodes} />
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending}>Save the plan</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function WorkLines({ job }: { job: JobDetail }): ReactElement {
  return (
    <Section title="Work done" count={job.lines.length} className="rounded-ds-lg border px-3">
      {job.lines.length === 0 ? <Empty>Nothing recorded yet.</Empty> : (
        <ul className="divide-y divide-line text-sm">
          {job.lines.map((l) => (
            <li key={l.id} className="flex flex-wrap justify-between gap-2 py-1.5">
              <span>{l.description} <span className="text-xs text-muted">· {l.kind}</span></span>
              <span className="font-mono text-xs text-muted">{when(l.recorded_at)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">Time clocked: <span className="font-mono">{Math.floor(job.clocked_minutes / 60)} h {job.clocked_minutes % 60} min</span></p>
    </Section>
  );
}

/** Money on this job — shown only where the seat may see estimate amounts. */
function Money({ job, estimates }: { job: JobDetail; estimates: Estimate[] }): ReactElement | null {
  if (!estimates.some((e) => e.amount !== undefined)) return null;
  const sum = (s: Estimate["status"][]): number => estimates.filter((e) => s.includes(e.status)).reduce((t, e) => t + (netOf(e) ?? 0), 0);
  const approved = sum(["approved"]);
  const waiting = sum(["awaiting_customer", "draft"]);
  return (
    <aside aria-label="Money on this job" className="space-y-2 border-l border-line bg-surface p-4 text-sm lg:w-72">
      <h2 className="font-semibold">Money on this job</h2>
      <dl className="space-y-1 font-mono tabular-nums">
        <div className="flex justify-between"><dt className="font-sans text-muted">Approved work</dt><dd>{amount(approved)}</dd></div>
        <div className="flex justify-between"><dt className="font-sans text-muted">Waiting on customer</dt><dd>{amount(waiting)}</dd></div>
        <div className="flex justify-between"><dt className="font-sans text-muted">Declined</dt><dd>{amount(sum(["declined"]))}</dd></div>
        <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt className="font-sans">Invoice if approved</dt><dd>{lkr(approved + waiting)}</dd></div>
      </dl>
      <p className="text-xs text-muted">{job.status === "completed" || job.status === "closed" ? "Invoice it from Money." : "Nothing is invoiced until the job is complete."}</p>
    </aside>
  );
}

