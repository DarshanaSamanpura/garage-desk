import type { ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { Photos } from "./components/Photos";
import { WorkActions } from "./components/WorkActions";
import { useEstimates, useEstimate, useJob, useJobs, useJobStep } from "./hooks";
import { ESTIMATE_WORDS } from "./words";
import { Empty, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import type { Estimate, JobDetail } from "../../types/garage";

/**
 * The workshop tablet (the reviewed design): the jobs in the workshop as large
 * cards, and one job with big buttons — clock on and off, record work, ask for
 * parts, report extra work with photos. It shows no prices and no customer
 * contact, whatever the seat could otherwise see.
 */
export default function Tablet(): ReactElement {
  const { jobId } = useParams();
  return jobId ? <TabletJob jobId={jobId} /> : <TabletJobs />;
}

function TabletJobs(): ReactElement {
  const jobs = useJobs();
  const working = (jobs.data ?? []).filter((j) => j.status === "in_progress" || j.status === "open");
  return (
    <div>
      <PageHeader title="Workshop" intro="Tap a job to work on it." />
      <div className="p-4">
        {jobs.isPending ? <Spinner label="Loading jobs" /> : jobs.error ? <Refusal error={jobs.error} />
          : working.length === 0 ? <Empty>No jobs in the workshop.</Empty> : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {working.map((j) => (
                <li key={j.id}>
                  <Link to={`/workshop/${j.id}`} className="block rounded-ds-lg border border-line bg-surface p-4 hover:border-line-strong">
                    <span className="block font-mono text-2xl font-semibold">{j.registration}</span>
                    <span className="block text-muted">{j.vehicle}</span>
                    <span className="mt-2 block text-base">{j.complaint || "No complaint recorded"}</span>
                    <span className="mt-2 block text-sm text-muted">{j.assigned_to ? `With ${j.assigned_to}` : "Not assigned yet"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}

function TabletJob({ jobId }: { jobId: string }): ReactElement {
  const job = useJob(jobId);
  const canEstimates = useCan("estimate:list");
  const estimates = useEstimates(jobId, canEstimates);
  if (job.isPending) return <div className="p-4"><Spinner label="Loading the job" /></div>;
  if (job.error) return <Refusal error={job.error} className="m-4" />;
  return <TabletCard job={job.data} estimates={estimates.data ?? []} />;
}

function TabletCard({ job, estimates }: { job: JobDetail; estimates: Estimate[] }): ReactElement {
  const can = { on: useCan("job:clock_on"), off: useCan("job:clock_off") };
  const step = useJobStep(job.id);
  const findings = estimates.filter((e) => e.kind === "supplementary");
  return (
    <div className="space-y-4 p-4">
      <Link to="/workshop" className="text-neutral hover:text-fg">← All jobs</Link>
      <div>
        <h1 className="font-mono text-3xl font-semibold">{job.registration}</h1>
        <p className="text-muted">{job.vehicle}</p>
      </div>
      <p className="text-lg">“{job.complaint || "No complaint recorded"}”</p>
      {job.notes && <p className="whitespace-pre-wrap text-base text-muted">{job.notes}</p>}
      <div className="flex flex-wrap gap-3">
        {can.on && <Button size="lg" disabled={step.isPending} onClick={() => step.mutate("clock-on")}>Clock on</Button>}
        {can.off && <Button size="lg" variant="outline" disabled={step.isPending} onClick={() => step.mutate("clock-off")}>Clock off</Button>}
        <span className="self-center font-mono text-muted">{Math.floor(job.clocked_minutes / 60)} h {job.clocked_minutes % 60} min on this job</span>
      </div>
      <Refusal error={step.error} />
      <WorkActions job={job} estimates={estimates} size="lg" />
      {findings.length > 0 && (
        <section aria-label="Extra work found" className="space-y-3">
          <h2 className="text-lg font-semibold">Extra work found</h2>
          {findings.map((e) => <Finding key={e.id} estimate={e} />)}
        </section>
      )}
      <section aria-label="Work done" className="space-y-1">
        <h2 className="text-lg font-semibold">Work done</h2>
        {job.lines.length === 0 ? <Empty>Nothing recorded yet.</Empty>
          : <ul className="space-y-1 text-base">{job.lines.map((l) => <li key={l.id}>✓ {l.description}</li>)}</ul>}
      </section>
    </div>
  );
}

/** A finding with its customer answer and photos — never its price. */
function Finding({ estimate: e }: { estimate: Estimate }): ReactElement {
  const canRead = useCan("estimate:read");
  const detail = useEstimate(e.id, canRead);
  const [label, tone] = ESTIMATE_WORDS[e.status];
  return (
    <div className="space-y-2 rounded-ds-lg border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base">{e.description}</p>
        <StatusChip tone={tone}>{e.status === "approved" ? "Customer said yes — go ahead" : label}</StatusChip>
      </div>
      {detail.data && <Photos estimateId={e.id} photoIds={detail.data.photo_ids} large />}
    </div>
  );
}
