import { useState, type FormEvent, type ReactElement } from "react";
import { useCashupPreview, useCashups, useCloseDay } from "./hooks";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Empty, LoadMore, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Label } from "../../components/ui/Label";
import { Select } from "../../components/ui/Select";
import { Spinner } from "../../components/ui/Spinner";
import { Textarea } from "../../components/ui/Textarea";
import { useCompany } from "../../lib/company";
import { useEntitlements } from "../../lib/entitlements";
import { useCan } from "../../lib/entitlements";
import { amount, day } from "../../lib/money";
import { cn } from "../../lib/utils";
import type { RowFilter } from "../../types/authz";
import type { CashupPreview } from "../../types/garage";
import { today } from "../Workshop/words";

/** Sri Lankan notes and coins, in rupees (the cash-up service's DENOMINATIONS). */
const DENOMINATIONS = [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] as const;

/**
 * Closing the day (AGENT.md §5, Decision 80): count the drawer by note and coin;
 * the garage's takings come from the records, shown before the count. Any difference
 * needs a written reason — the server says by how much and refuses until one is given.
 * A closed day is final and the garage takes no more money that day, so closing asks
 * first (Decision 87).
 */
export default function CashUp(): ReactElement {
  const cashups = useCashups();
  const canClose = useCan("cashup:close");
  return (
    <div>
      <PageHeader title="Cash-up" intro="Count the drawer; the takings come from the day's payments. A closed day cannot be changed." />
      {canClose && <CloseDay />}
      <Section title="Closed days">
        {cashups.isPending ? <Spinner label="Loading" /> : cashups.error ? <Refusal error={cashups.error} />
          : cashups.data.length === 0 ? <Empty>No days closed yet.</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Day</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Cash in</th>
                <th scope="col" className="hidden py-1.5 pr-3 text-right font-medium md:table-cell">Card</th>
                <th scope="col" className="hidden py-1.5 pr-3 text-right font-medium md:table-cell">Bank</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Counted</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Difference</th>
                <th scope="col" className="py-1.5 font-medium">Why</th>
              </tr></thead>
              <tbody>
                {cashups.data.map((c) => (
                  <tr key={c.id} className="border-b border-line">
                    <td className="py-2 pr-3">{day(c.day)} <span className="text-xs text-muted">{c.garage}</span></td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(c.cash_in)}</td>
                    <td className="hidden py-2 pr-3 text-right font-mono tabular-nums md:table-cell">{amount(c.card_in)}</td>
                    <td className="hidden py-2 pr-3 text-right font-mono tabular-nums md:table-cell">{amount(c.bank_in)}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{amount(c.counted_cash)}</td>
                    <td className={cn("py-2 pr-3 text-right font-mono tabular-nums", c.difference !== 0 && "text-negative")}>{amount(c.difference)}</td>
                    <td className="py-2 text-muted">{c.difference_reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        <LoadMore list={cashups.list} noun="closed days" />
      </Section>
    </div>
  );
}

function CloseDay(): ReactElement {
  const close = useCloseDay();
  const company = useCompany();
  const garages = company.data?.garages ?? [];
  const entitlements = useEntitlements();
  // A garage seat closes its own garage's day; a company-wide seat says which (Decision 87).
  const companyWide = !!entitlements.data && ownGarage(entitlements.data.row_filters.cashup) === null && garages.length > 1;
  const [garage, setGarage] = useState("");
  const [date, setDate] = useState(today());
  const [confirming, setConfirming] = useState(false);
  const chosen = !companyWide || garage !== "";
  // which kind of seat, before asking for any takings: the company answered (or could not)
  const known = !!entitlements.data && (!!company.data || !!company.error);
  const preview = useCashupPreview(date, garage, known && chosen);
  const expected = preview.data?.expected_cash;
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [reason, setReason] = useState("");
  const total = DENOMINATIONS.reduce((t, d) => t + d * (Number(counts[d]) || 0), 0);

  function submit(e: FormEvent): void {
    e.preventDefault();
    close.reset();
    setConfirming(true);
  }

  function closeIt(): void {
    const notes = Object.fromEntries(DENOMINATIONS.filter((d) => Number(counts[d]) > 0).map((d) => [String(d), Number(counts[d])]));
    close.mutate({ day: date, counted_cash: Object.keys(notes).length ? null : 0, notes: Object.keys(notes).length ? notes : null,
      reason: reason.trim() || null, garage: garage || null },
    { onSuccess: () => { setCounts({}); setReason(""); setConfirming(false); } });
  }

  return (
    <Section title="Close a day">
      <form onSubmit={submit} className="space-y-3">
        {companyWide && (
          <div className="max-w-xs space-y-1">
            <Label htmlFor="cashup-garage">Garage</Label>
            <Select id="cashup-garage" value={garage} onChange={(e) => setGarage(e.target.value)}>
              <option value="">Choose a garage</option>
              {garages.map((g) => <option key={g.garage} value={g.garage}>{g.name}</option>)}
            </Select>
            {!chosen && <p className="text-xs text-muted">Choose the garage whose day you are closing to see its takings.</p>}
          </div>
        )}
        <div className="max-w-xs space-y-1">
          <Label htmlFor="cashup-day">Day</Label>
          <Input id="cashup-day" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Takings preview={preview.data} error={preview.error} />
        <fieldset>
          <legend className="mb-1 text-sm font-medium">The drawer, by note and coin</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {DENOMINATIONS.map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm">
                <span className="w-14 text-right font-mono">{d.toLocaleString()}</span>
                <span aria-hidden>×</span>
                <Input type="number" min={0} inputMode="numeric" value={counts[d] ?? ""} aria-label={`Number of ${d} rupee notes or coins`}
                  onChange={(e) => setCounts({ ...counts, [d]: e.target.value })} className="w-20 py-1" />
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm">Counted: <span className="font-mono font-semibold tabular-nums">LKR {amount(total)}</span>
            {expected !== undefined && total !== expected && (
              <span className="ml-2 text-negative">LKR {amount(Math.abs(total - expected))} {total < expected ? "short" : "over"}: give the reason below.</span>)}</p>
        </fieldset>
        <div className="max-w-xl space-y-1">
          <Label htmlFor="cashup-reason">Why it differs from the takings (needed when it does)</Label>
          <Textarea id="cashup-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {close.isSuccess && (
          <p role="status" className="text-sm text-positive">
            {day(close.data.day)} closed. {close.data.difference === 0 ? "The cash matched." : `Difference ${amount(close.data.difference)}.`}
          </p>
        )}
        <Button type="submit" disabled={close.isPending || !chosen || preview.data?.closed}>Close the day…</Button>
      </form>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={`Close ${day(date)}?`} confirm="Close it — it is final"
        onConfirm={closeIt} pending={close.isPending} error={close.error}>
        Counted LKR {amount(total)}{expected !== undefined ? ` against LKR ${amount(expected)} expected` : ""}. A closed day cannot be
        changed, and no more payments or refunds can be taken in this garage today.
      </ConfirmDialog>
    </Section>
  );
}

/** What the day's payments say the drawer should hold, before anyone counts it. */
function Takings({ preview, error }: { preview: CashupPreview | undefined; error: unknown }): ReactElement | null {
  if (error) return <Refusal error={error} />;
  if (!preview) return null;
  if (preview.closed) return <p className="text-sm text-muted">This day is already closed; see Closed days below.</p>;
  return (
    <dl aria-label="Taken so far" className="grid max-w-xl grid-cols-2 gap-x-4 gap-y-1 rounded-ds border border-line p-3 text-sm sm:grid-cols-4">
      <div><dt className="text-xs text-muted">Cash in</dt><dd className="font-mono tabular-nums">{amount(preview.cash_in)}</dd></div>
      <div><dt className="text-xs text-muted">Cash refunded</dt><dd className="font-mono tabular-nums">{amount(preview.cash_out)}</dd></div>
      <div><dt className="text-xs text-muted">Card</dt><dd className="font-mono tabular-nums">{amount(preview.card_in)}</dd></div>
      <div><dt className="text-xs text-muted">Bank</dt><dd className="font-mono tabular-nums">{amount(preview.bank_in)}</dd></div>
      <div className="col-span-2 sm:col-span-4"><dt className="inline text-muted">Expected in the drawer: </dt>
        <dd className="inline font-mono font-semibold tabular-nums">LKR {amount(preview.expected_cash)}</dd></div>
    </dl>
  );
}


/** The one garage a seat's row filter pins it to, or null for a company-wide seat. */
function ownGarage(filter: RowFilter | undefined): string | null {
  const pinned = (filter?.all_of ?? []).filter((p) => p.field === "garage" && p.op === "eq");
  return pinned.length === 1 && typeof pinned[0].value === "string" ? pinned[0].value : null;
}
