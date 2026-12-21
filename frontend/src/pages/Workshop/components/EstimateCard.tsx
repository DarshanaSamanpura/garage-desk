import { useState, type ReactElement } from "react";
import { Photos } from "./Photos";
import { PriceDialog } from "./PriceDialog";
import { useCustomerDecision, useDiscount, useEstimate, usePrice } from "../hooks";
import { ESTIMATE_WORDS } from "../words";
import { FormDialog } from "../../../components/FormDialog";
import { numberOrNull } from "../../../lib/forms";
import { Refusal } from "../../../components/Refusal";
import { StatusChip } from "../../../components/StatusChip";
import { Button } from "../../../components/ui/Button";
import { useCan } from "../../../lib/entitlements";
import { amount, when } from "../../../lib/money";
import type { Estimate } from "../../../types/garage";
import { netOf } from "../words";

/**
 * One estimate on the job card: the work, its labour from the standard list and
 * its price and discount (hidden from workshop roles), where the customer's yes
 * stands, and its photos. The advisor prices it from the labour list plus parts
 * and other (Decision 97), discounts it (beyond 10% needs the manager's
 * capability — the server decides) and records a yes or no taken by phone.
 */
export function EstimateCard({ estimate: e, index, garage, planned = [] }: EstimateCardProps): ReactElement {
  const can = { price: useCan("estimate:price"), discount: useCan("estimate:apply_discount"),
    large: useCan("estimate:apply_large_discount"), decide: useCan("estimate:record_customer_approval"),
    read: useCan("estimate:read") };
  const detail = useEstimate(e.id, can.read);
  const price = usePrice(e.id);
  const discount = useDiscount(e.id);
  const decision = useCustomerDecision(e.id);
  const [open, setOpen] = useState<"price" | "discount" | null>(null);
  const [label, tone] = ESTIMATE_WORDS[e.status];
  const open_ = e.status === "draft" || e.status === "awaiting_customer";
  const labour = e.labour ?? [];
  const labourTotal = labour.reduce((t, l) => t + (l.amount ?? 0), 0);
  const priced = labour.length > 0 ? labour.map((l) => l.code) : e.kind === "initial" ? planned : [];

  return (
    <section aria-label={`Estimate ${index}`} className="space-y-2 rounded-ds-lg border border-line bg-surface p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Estimate {index} · {e.kind === "initial" ? "as booked" : "extra work found"}</h3>
        <StatusChip tone={tone}>{label}</StatusChip>
      </div>
      <div className="flex items-start justify-between gap-3">
        <p className="whitespace-pre-wrap">{e.description}</p>
        {e.amount !== undefined && (
          <p className="shrink-0 text-right font-mono tabular-nums">
            {amount(netOf(e))}
            {e.discount_pct ? <span className="block text-xs text-muted">{amount(e.amount)} less {e.discount_pct}%</span> : null}
          </p>
        )}
      </div>
      {labour.length > 0 && (
        <table aria-label={`Labour on estimate ${index}`} className="w-full text-xs">
          <tbody>
            {labour.map((l) => (
              <tr key={l.code} className="border-t border-line">
                <td className="py-1 pr-2 font-mono">{l.code}</td>
                <td className="py-1 pr-2">{l.name}</td>
                <td className="py-1 pr-2 text-right font-mono tabular-nums">{l.hours} h</td>
                {l.amount !== undefined && <td className="py-1 text-right font-mono tabular-nums">{amount(l.amount)}</td>}
              </tr>
            ))}
            {e.amount != null && (
              <tr className="border-t border-line text-muted">
                <td colSpan={3} className="py-1 pr-2">Parts and other</td>
                <td className="py-1 text-right font-mono tabular-nums">{amount(e.amount - labourTotal)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {e.decided_at && <p className="text-xs text-muted">Decided {when(e.decided_at)}{e.approval_source ? ` · ${e.approval_source}` : ""}</p>}
      {detail.data && <Photos estimateId={e.id} photoIds={detail.data.photo_ids} />}
      {open_ && (
        <div className="flex flex-wrap gap-2">
          {can.price && <Button size="sm" variant="outline" onClick={() => { price.reset(); setOpen("price"); }}>{e.status === "draft" ? "Price it" : "Change the price"}</Button>}
          {(can.discount || can.large) && e.amount != null && <Button size="sm" variant="outline" onClick={() => { discount.reset(); setOpen("discount"); }}>Apply a discount</Button>}
          {can.decide && e.status === "awaiting_customer" && <>
            <Button size="sm" disabled={decision.isPending} onClick={() => decision.mutate(true)}>Customer said yes</Button>
            <Button size="sm" variant="ghost" disabled={decision.isPending} onClick={() => decision.mutate(false)}>Customer said no</Button>
          </>}
        </div>
      )}
      <Refusal error={decision.error} />
      {open === "price" && (
        <PriceDialog title={`Price estimate ${index}`} confirm="Save the price" garage={garage}
          initialLabour={priced} initialOther={e.amount != null ? String(e.amount - labourTotal) : ""}
          pending={price.isPending} error={price.error} onClose={() => setOpen(null)}
          onSubmit={(p) => price.mutate({ amount: p.amount, labour: p.labour, fillId: p.fillId }, { onSuccess: () => setOpen(null) })} />
      )}
      {open === "discount" && (
        <FormDialog title={`Discount on estimate ${index}`} confirm="Apply the discount" onClose={() => setOpen(null)}
          pending={discount.isPending} error={discount.error}
          description="Up to 10% is the advisor's; more needs the garage manager."
          fields={[{ name: "percent", label: "Discount (%)", type: "number", required: true }]}
          onSubmit={(v) => { const n = numberOrNull(v.percent); if (n !== null) discount.mutate({ percent: n, large: n > 10 }, { onSuccess: () => setOpen(null) }); }} />
      )}
    </section>
  );
}

interface EstimateCardProps {
  estimate: Estimate;
  index: number;
  /** The job's garage, whose labour rate prices it. */
  garage: string;
  /** The job's planned labour codes, ticked when an initial estimate with no labour is priced. */
  planned?: string[];
}
