import { useState, type ReactElement } from "react";
import { useLabour, useLabourRates, useSaveOperation, useSetRate } from "./hooks";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore, PageHeader, Section } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Checkbox";
import { Input } from "../../components/ui/Input";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";
import { numberOrNull } from "../../lib/forms";
import { lkr, when } from "../../lib/money";
import type { LabourOperation, LabourRate } from "../../types/garage";

/**
 * The standard labour list (Decision 97): the company's operations and their
 * standard hours, by code, a page at a time with search on top. Service
 * management adds and changes them; each garage's hourly rate sits beside,
 * set by its Garage Manager or by service management. Estimates price labour
 * at hours × the garage's rate.
 */
export default function Labour(): ReactElement {
  const [q, setQ] = useState("");
  const [retired, setRetired] = useState(false);
  const list = useLabour(q, retired);
  const canManage = useCan("labour:manage");
  const save = useSaveOperation();
  const [editing, setEditing] = useState<LabourOperation | "new" | null>(null);
  return (
    <div>
      <PageHeader title="Labour list" intro="The company's standard operations and hours. Estimates price labour at the hours times the garage's rate."
        action={canManage && <Button size="sm" onClick={() => { save.reset(); setEditing("new"); }}>Add an operation</Button>} />
      <div className="space-y-3 px-4 py-3">
        <Rates />
        <div className="flex flex-wrap items-center gap-3">
          <Input aria-label="Search the labour list" placeholder="Search by code or name" value={q}
            onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <label className="flex items-center gap-2 text-sm text-muted">
            <Checkbox checked={retired} onChange={(e) => setRetired(e.target.checked)} /> Show retired
          </label>
        </div>
        {list.isPending ? <Spinner label="Loading the labour list" /> : list.error ? <Refusal error={list.error} />
          : list.data.length === 0 ? <Empty>{q.trim() ? "No operation matches." : "No operations yet."}</Empty> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">Code</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Operation</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Standard hours</th>
                {canManage && <th scope="col" className="py-1.5 font-medium"><span className="sr-only">Change</span></th>}
              </tr></thead>
              <tbody>
                {list.data.map((o) => (
                  <tr key={o.id} className="border-b border-line">
                    <td className="py-2 pr-3 font-mono">{o.code}</td>
                    <td className="py-2 pr-3">{o.name}{o.retired && <span className="ml-2 text-xs text-muted">retired</span>}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{o.hours}</td>
                    {canManage && <td className="py-2 text-right">
                      <Button size="sm" variant="ghost" aria-label={`Change ${o.code}`} onClick={() => { save.reset(); setEditing(o); }}>Change</Button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        <LoadMore list={list.list} noun="operations" />
      </div>
      {editing && <OperationDialog operation={editing === "new" ? null : editing} pending={save.isPending} error={save.error}
        onClose={() => setEditing(null)}
        onSave={(o) => save.mutate(o, { onSuccess: () => setEditing(null) })} />}
    </div>
  );
}

function OperationDialog({ operation, pending, error, onClose, onSave }: {
  operation: LabourOperation | null; pending: boolean; error: unknown; onClose: () => void;
  onSave: (o: { code: string; name: string; hours: number; retired: boolean }) => void;
}): ReactElement {
  const fields = [
    ...(operation ? [] : [{ name: "code", label: "Code", required: true, placeholder: "BRK-01",
      hint: "Up to 16 capital letters, digits and -. It cannot be changed later." }]),
    { name: "name", label: "Operation", required: true, initial: operation?.name ?? "", placeholder: "Replace front brake pads" },
    { name: "hours", label: "Standard hours", type: "number" as const, required: true, initial: operation ? String(operation.hours) : "" },
    ...(operation ? [{ name: "retired", label: "In use", type: "select" as const, initial: operation.retired ? "retired" : "in_use",
      options: [["in_use", "In use"], ["retired", "Retired — no longer planned or priced"]] as const }] : []),
  ];
  return (
    <FormDialog title={operation ? `Change ${operation.code}` : "Add an operation"} confirm={operation ? "Save" : "Add it"}
      description="Estimates already priced keep the hours they were priced with."
      fields={fields} pending={pending} error={error} onClose={onClose}
      onSubmit={(v) => {
        const hours = numberOrNull(v.hours);
        if (hours !== null) onSave({ code: operation?.code ?? v.code, name: v.name, hours, retired: v.retired === "retired" });
      }} />
  );
}

/** Each garage's hourly labour rate the seat may see; a garage seat sees and sets only its own. */
function Rates(): ReactElement | null {
  const canRead = useCan("labour_rate:list");
  const canSet = useCan("labour_rate:set");
  const rates = useLabourRates(canRead);
  const set = useSetRate();
  const [garage, setGarage] = useState<LabourRate | null>(null);
  if (!canRead) return null;
  return (
    <Section title="Labour rates" className="rounded-ds-lg border px-3">
      {rates.isPending ? <Spinner label="Loading the rates" /> : rates.error ? <Refusal error={rates.error} /> : (
        <ul className="divide-y divide-line text-sm">
          {(rates.data ?? []).map((r) => (
            <li key={r.garage} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span>{r.name}</span>
              <span className="flex items-center gap-3">
                <span className="font-mono tabular-nums">{r.rate === null ? <span className="text-accent">not set</span> : `${lkr(r.rate)} an hour`}</span>
                {r.set_at && <span className="text-xs text-muted">since {when(r.set_at)}</span>}
                {canSet && <Button size="sm" variant="ghost" aria-label={`Set ${r.name}'s rate`} onClick={() => { set.reset(); setGarage(r); }}>Set</Button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {garage && (
        <FormDialog title={`${garage.name}'s labour rate`} confirm="Save the rate" onClose={() => setGarage(null)}
          pending={set.isPending} error={set.error} description="Estimates priced from now on use it; those already priced keep theirs."
          fields={[{ name: "rate", label: "LKR an hour", type: "number", required: true, initial: garage.rate === null ? "" : String(garage.rate) }]}
          onSubmit={(v) => { const n = numberOrNull(v.rate); if (n !== null) set.mutate({ garage: garage.garage, rate: n }, { onSuccess: () => setGarage(null) }); }} />
      )}
    </Section>
  );
}
