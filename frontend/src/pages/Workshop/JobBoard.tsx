import { useMemo, useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { useJobs } from "./hooks";
import { JOB_WORDS, isLate } from "./words";
import { Empty, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { StatusChip } from "../../components/StatusChip";
import { Label } from "../../components/ui/Label";
import { Select } from "../../components/ui/Select";
import { Spinner } from "../../components/ui/Spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { day, when } from "../../lib/money";
import { cn } from "../../lib/utils";
import type { Job, JobStatus } from "../../types/garage";

const COLUMNS: { status: JobStatus; hint: string }[] = [
  { status: "open", hint: "Waiting for a mechanic" },
  { status: "in_progress", hint: "Being worked on" },
  { status: "completed", hint: "Invoice and hand back" },
];
const NOBODY = "—";

/** Every job not yet closed, as a board by stage or a list, filtered by mechanic. */
export default function JobBoard(): ReactElement {
  const jobs = useJobs();
  const [view, setView] = useState("board");
  const [mechanic, setMechanic] = useState("");
  const [advisor, setAdvisor] = useState("");
  const all = useMemo(() => jobs.data ?? [], [jobs.data]);
  const mechanics = useMemo(() => [...new Set(all.map((j) => j.assigned_to ?? NOBODY))].sort(), [all]);
  const advisors = useMemo(() => [...new Set(all.map((j) => j.advisor ?? NOBODY))].sort(), [all]);
  const shown = all.filter((j) => (!mechanic || (j.assigned_to ?? NOBODY) === mechanic)
    && (!advisor || (j.advisor ?? NOBODY) === advisor));
  const late = shown.filter((j) => isLate(j)).length;

  return (
    <div>
      <PageHeader title="Job board" intro={jobs.data ? `${all.length} open jobs${late ? ` · ${late} past their promised time` : ""}` : undefined}
        action={<div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="board-mechanic" className="text-sm text-muted">Mechanic</Label>
          <Select id="board-mechanic" value={mechanic} onChange={(e) => setMechanic(e.target.value)} className="w-40 py-1">
            <option value="">Everyone</option>
            {mechanics.map((m) => <option key={m} value={m}>{m === NOBODY ? "Not assigned" : m}</option>)}
          </Select>
          <Label htmlFor="board-advisor" className="text-sm text-muted">Advisor</Label>
          <Select id="board-advisor" value={advisor} onChange={(e) => setAdvisor(e.target.value)} className="w-52 py-1">
            <option value="">Everyone</option>
            {advisors.map((a) => <option key={a} value={a}>{a === NOBODY ? "Not recorded" : a}</option>)}
          </Select>
        </div>} />
      {jobs.isPending ? <div className="p-4"><Spinner label="Loading the board" /></div>
        : jobs.error ? <Refusal error={jobs.error} className="m-4" /> : (
          <Tabs value={view} onValueChange={setView} className="px-4 py-3">
            <TabsList><TabsTrigger value="board">Board</TabsTrigger><TabsTrigger value="list">List</TabsTrigger></TabsList>
            <TabsContent value="board">
              <div className="grid gap-3 md:grid-cols-3">
                {COLUMNS.map((col) => {
                  const cards = shown.filter((j) => j.status === col.status);
                  return (
                    <section key={col.status} aria-label={JOB_WORDS[col.status][0]} className="rounded-ds-lg border border-line bg-surface p-2">
                      <h2 className="text-sm font-semibold">{JOB_WORDS[col.status][0]} <span className="font-mono text-muted">{cards.length}</span></h2>
                      <p className="mb-2 text-xs text-muted">{col.hint}</p>
                      {cards.length === 0 ? <Empty>None.</Empty> : <ul className="space-y-2">{cards.map((j) => <Card key={j.id} job={j} />)}</ul>}
                    </section>
                  );
                })}
              </div>
            </TabsContent>
            <TabsContent value="list">
              {shown.length === 0 ? <Empty>No jobs.</Empty> : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs text-muted">
                    <th scope="col" className="py-1.5 pr-3 font-medium">Plate</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">Vehicle · customer</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">Stage</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">Mechanic</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">Advisor</th>
                    <th scope="col" className="py-1.5 font-medium">Promised</th>
                  </tr></thead>
                  <tbody>
                    {shown.map((j) => (
                      <tr key={j.id} className="border-b border-line hover:bg-raised">
                        <td className="py-2 pr-3"><Link to={`/jobs/${j.id}`} className="font-mono text-neutral hover:text-fg">{j.registration}</Link></td>
                        <td className="py-2 pr-3">{j.vehicle}{j.customer_name ? ` · ${j.customer_name}` : ""}</td>
                        <td className="py-2 pr-3"><StatusChip tone={JOB_WORDS[j.status][1]}>{JOB_WORDS[j.status][0]}</StatusChip></td>
                        <td className="py-2 pr-3">{j.assigned_to ?? "—"}</td>
                        <td className="py-2 pr-3">{j.advisor ?? "—"}</td>
                        <td className={cn("py-2 font-mono text-xs", isLate(j) && "text-negative")}>{j.promised_at ? when(j.promised_at) : "—"}{isLate(j) && " · late"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </TabsContent>
          </Tabs>
        )}
    </div>
  );
}

function Card({ job: j }: { job: Job }): ReactElement {
  return (
    <li>
      <Link to={`/jobs/${j.id}`} className="block rounded-ds border border-line bg-canvas p-2 text-sm hover:border-line-strong">
        <span className="flex justify-between gap-2">
          <span className="font-mono font-semibold">{j.registration}</span>
          <span className={cn("font-mono text-xs", isLate(j) ? "text-negative" : "text-muted")}>
            {j.promised_at ? `${isLate(j) ? "late · " : ""}${when(j.promised_at)}` : day(j.opened_at)}
          </span>
        </span>
        <span className="block text-xs text-muted">{j.vehicle}{j.customer_name ? ` · ${j.customer_name}` : ""}</span>
        <span className="block truncate">{j.complaint || "No complaint recorded"}</span>
        <span className="block text-xs text-muted">
          {j.assigned_to ? `Mechanic ${j.assigned_to}` : "Not assigned"}{j.advisor && ` · advisor ${j.advisor}`}
        </span>
      </Link>
    </li>
  );
}
