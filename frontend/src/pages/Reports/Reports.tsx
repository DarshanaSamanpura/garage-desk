import { useState, type ReactElement } from "react";
import { PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Label } from "../../components/ui/Label";
import { Spinner } from "../../components/ui/Spinner";
import { useCan, useHeldCapabilities } from "../../lib/entitlements";
import { apiBlob, saveBlob } from "../../lib/files";
import { useGarageQuery } from "../../lib/garage";
import { amount } from "../../lib/money";
import { useAuth } from "../../store/auth";
import type { GarageSummary } from "../../types/garage";
import { today } from "../Workshop/words";

/** Each export, and the list it comes from: offered only to a seat that may read that list. */
const EXPORTS = [["jobs", "Jobs on the board", "job:list"], ["invoices", "Invoices", "invoice:list"], ["stock", "Stock", "stock:read"],
  ["customers", "Customers", "customer:list"]] as const;

/**
 * Reports (AGENT.md §5): the garage summary for a week, and the lists as CSV —
 * each with only the rows and columns the seat may see.
 */
export default function Reports(): ReactElement {
  const canSummary = useCan("report:garage_summary");
  const canCsv = useCan("report:export_csv");
  const [weekOf, setWeekOf] = useState(today());
  const summary = useGarageQuery<GarageSummary>(["summary", weekOf], canSummary ? `/api/reports/garage-summary?week_of=${weekOf}` : null);
  return (
    <div>
      <PageHeader title="Reports" intro="Every figure covers only the garages and records your seat may see." />
      {canSummary && (
        <Section title={summary.data ? `Week ${summary.data.week}` : "The week"}
          action={<div className="flex items-center gap-2"><Label htmlFor="week-of" className="text-sm text-muted">Week of</Label>
            <Input id="week-of" type="date" value={weekOf} onChange={(e) => setWeekOf(e.target.value || today())} className="w-44 py-1" /></div>}>
          {summary.isPending ? <Spinner label="Loading the summary" /> : summary.error ? <Refusal error={summary.error} /> : <Summary s={summary.data} />}
        </Section>
      )}
      {canCsv && <Exports />}
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }): ReactElement {
  return (
    <div className="rounded-ds-lg border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`font-mono text-xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</dd>
    </div>
  );
}

function Summary({ s }: { s: GarageSummary }): ReactElement {
  const collected = Object.values(s.collected).reduce((t, v) => t + v, 0);
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Metric label="Jobs opened" value={String(s.jobs.opened)} />
      <Metric label="Jobs completed" value={String(s.jobs.completed)} />
      <Metric label="Open now" value={String(s.jobs.open_now)} />
      <Metric label="Invoices issued" value={String(s.invoices_issued)} />
      <Metric label="Invoiced (LKR)" value={amount(s.invoiced)} />
      <Metric label="Collected (LKR)" value={amount(collected)} />
      <Metric label="Hours clocked" value={s.hours_clocked.toFixed(1)} />
      <Metric label="Invoiced per clocked hour" value={s.invoiced_per_clocked_hour === null ? "—" : amount(s.invoiced_per_clocked_hour)} />
      <Metric label="Waiting on parts" value={String(s.waiting_on_parts)} tone={s.waiting_on_parts ? "text-accent" : undefined} />
      <Metric label="Waiting on customers" value={String(s.waiting_on_customer)} tone={s.waiting_on_customer ? "text-accent" : undefined} />
      <Metric label="Overdue invoices" value={String(s.overdue_invoices)} tone={s.overdue_invoices ? "text-negative" : undefined} />
      <Metric label="Overdue (LKR)" value={amount(s.overdue_amount)} tone={s.overdue_amount ? "text-negative" : undefined} />
    </dl>
  );
}

function Exports(): ReactElement {
  const token = useAuth((s) => s.token);
  const held = useHeldCapabilities();
  const offered = EXPORTS.filter(([, , needs]) => held.has(needs));
  const [error, setError] = useState<unknown>(null);
  async function download(report: string): Promise<void> {
    setError(null);
    try {
      saveBlob(await apiBlob(`/api/reports/${report}/csv`, token), `${report}-${today()}.csv`);
    } catch (err) {
      setError(err);
    }
  }
  return (
    <Section title="Export as CSV">
      <div className="flex flex-wrap gap-2">
        {offered.length === 0 && <p className="text-sm text-muted">None of the lists is open to your seat.</p>}
        {offered.map(([key, label]) => <Button key={key} size="sm" variant="outline" onClick={() => void download(key)}>{label}</Button>)}
      </div>
      <Refusal error={error} className="mt-2" />
    </Section>
  );
}
