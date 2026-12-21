import { useState, type ReactElement } from "react";
import { useReportFinding, useRequestParts, useRecordWork, useStockSearch } from "../hooks";
import { FormDialog } from "../../../components/FormDialog";
import { numberOrNull } from "../../../lib/forms";
import { Button, type ButtonSize } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { useCan } from "../../../lib/entitlements";
import type { Estimate, JobDetail } from "../../../types/garage";

/**
 * What a mechanic does on a job in progress: record work, ask for parts, report
 * extra work found. Shared by the job card and the workshop tablet; the tablet
 * passes size "lg" for gloved hands. Work under extra work waits for the
 * customer's yes — the server refuses it before then.
 */
export function WorkActions({ job, estimates, size = "sm" }: { job: JobDetail; estimates: Estimate[]; size?: ButtonSize }): ReactElement | null {
  const can = { work: useCan("job:record_work"), parts: useCan("job:request_parts"),
    finding: useCan("estimate:create_supplementary"), stock: useCan("stock:read") };
  const record = useRecordWork(job.id);
  const parts = useRequestParts(job.id);
  const finding = useReportFinding(job.id);
  const [open, setOpen] = useState<"work" | "parts" | "finding" | null>(null);
  if (job.status !== "in_progress") return null;
  const approved = estimates.filter((e) => e.status === "approved");

  return (
    <div className="flex flex-wrap gap-2">
      {can.work && <Button size={size} onClick={() => { record.reset(); setOpen("work"); }}>Record work</Button>}
      {can.parts && can.stock && <Button size={size} variant="outline" onClick={() => { parts.reset(); setOpen("parts"); }}>Ask for parts</Button>}
      {can.finding && <Button size={size} variant="outline" onClick={() => { finding.reset(); setOpen("finding"); }}>Report extra work</Button>}
      {open === "work" && (
        <FormDialog title={`Record work on ${job.registration}`} confirm="Record it" onClose={() => setOpen(null)}
          pending={record.isPending} error={record.error}
          fields={[{ name: "description", label: "What was done", type: "textarea", required: true },
            { name: "kind", label: "Kind", type: "select", options: [["labour", "Labour"], ["part", "A part fitted"], ["note", "A note"]] },
            { name: "estimate", label: "Under", type: "select",
              options: [["", "The job as booked"], ...approved.map((e) => [e.id, e.description.slice(0, 60)] as const)] }]}
          onSubmit={(v) => record.mutate({ description: v.description, kind: v.kind, estimate_id: v.estimate || null },
            { onSuccess: () => setOpen(null) })} />
      )}
      {open === "parts" && <PartsDialog registration={job.registration} parts={parts} onClose={() => setOpen(null)} />}
      {open === "finding" && (
        <FormDialog title="Report extra work found" confirm="Report it" onClose={() => setOpen(null)}
          pending={finding.isPending} error={finding.error}
          description="It becomes an estimate for the advisor to price and the customer to approve. Add photos once it is reported."
          fields={[{ name: "description", label: "What you found", type: "textarea", required: true, placeholder: "Rear wiper motor seized" }]}
          onSubmit={(v) => finding.mutate(v.description, { onSuccess: () => setOpen(null) })} />
      )}
    </div>
  );
}

function PartsDialog({ registration, parts, onClose }: { registration: string;
  parts: ReturnType<typeof useRequestParts>; onClose: () => void }): ReactElement {
  const [q, setQ] = useState("");
  const stock = useStockSearch(q, q.trim().length > 0);
  const items = stock.data ?? [];
  return (
    <FormDialog title={`Ask for parts for ${registration}`} confirm="Ask the stores"
      onClose={onClose} pending={parts.isPending} error={parts.error}
      fields={[{ name: "item", label: "Part", type: "select",
        options: items.length ? items.map((i) => [i.id, `${i.part_no} ${i.name} · ${i.on_hand - i.reserved} free`] as const) : [["", "Search for a part above"]] },
        { name: "quantity", label: "Quantity", type: "number", required: true, initial: "1" }]}
      onSubmit={(v) => { const n = numberOrNull(v.quantity); if (v.item && n) parts.mutate({ stock_item_id: v.item, quantity: n }, { onSuccess: onClose }); }}>
      <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Part number or name"
        aria-label="Search stock" autoFocus />
      <span className="sr-only" aria-live="polite">{q.trim() ? `${items.length} parts found` : ""}</span>
    </FormDialog>
  );
}
