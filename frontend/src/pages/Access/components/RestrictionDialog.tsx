import { useId, useMemo, useState, type FormEvent, type ReactElement } from "react";
import { useCapabilities } from "../hooks";
import { columnsFor } from "../columns";
import { LIST_OPS, NULL_OPS, OP_WORDS, predicateSentence, resourceName, resourceOf } from "../words";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { useCan, useHeldCapabilities } from "../../../lib/entitlements";
import { PREDICATE_OPS, type Predicate, type RestrictionCreate } from "../../../types/authz";

/**
 * Hide columns of one resource and/or limit its rows by ONE condition (rule 7):
 * a second condition is a second restriction. The resource is chosen from the
 * capability keys, never typed. The result is shown in words, and the exact
 * request body one click away.
 */
export function RestrictionDialog(props: RestrictionDialogProps): ReactElement {
  const { open, onOpenChange, scope, targetId, targetName, onCreate, pending, error } = props;
  const ids = { resource: useId(), column: useId(), field: useId(), op: useId(), value: useId(), list: useId() };
  const resources = useResourceChoices();
  const [resource, setResource] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [column, setColumn] = useState("");
  const [field, setField] = useState("");
  const [op, setOp] = useState<string>("eq");
  const [value, setValue] = useState("");

  const predicate: Predicate | null = field.trim()
    ? { field: field.trim(), op, value: NULL_OPS.has(op) ? null
        : LIST_OPS.has(op) ? value.split(",").map((v) => v.trim()).filter(Boolean) : value.trim() }
    : null;
  const body: RestrictionCreate = { scope, target_id: targetId, resource, denied_columns: columns, row_predicate: predicate };
  const empty = columns.length === 0 && !predicate;

  function addColumn(): void {
    const c = column.trim();
    if (c && !columns.includes(c)) setColumns([...columns, c]);
    setColumn("");
  }

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (resource && !empty) onCreate(body);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader><DialogTitle>Add a restriction for {targetName}</DialogTitle></DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={ids.resource}>On</Label>
          <Select id={ids.resource} value={resource} required onChange={(e) => { setResource(e.target.value); setColumns([]); }}>
            <option value="">Choose a kind of record</option>
            {resources.map((r) => <option key={r} value={r}>{resourceName(r)}</option>)}
          </Select>
        </div>
        <datalist id={ids.list}>{columnsFor(resource).map((c) => <option key={c} value={c} />)}</datalist>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Hide these columns</legend>
          <div className="flex gap-2">
            <Input id={ids.column} list={ids.list} value={column} aria-label="Column to hide"
              onChange={(e) => setColumn(e.target.value)} placeholder="e.g. phone" />
            <Button type="button" variant="outline" onClick={addColumn} disabled={!column.trim()}>Add</Button>
          </div>
          <ul className="flex flex-wrap gap-1" aria-label="Columns hidden">
            {columns.map((c) => (
              <li key={c}>
                <button type="button" onClick={() => setColumns(columns.filter((x) => x !== c))}
                  aria-label={`Stop hiding ${c}`}
                  className="rounded-ds border border-line px-2 font-mono text-xs leading-6 hover:border-negative">
                  {c} ×
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Only rows where (one condition)</legend>
          <div className="grid grid-cols-3 gap-2">
            <Input id={ids.field} list={ids.list} value={field} aria-label="Field"
              onChange={(e) => setField(e.target.value)} placeholder="e.g. garage" />
            <Select id={ids.op} value={op} aria-label="Condition" onChange={(e) => setOp(e.target.value)}>
              {PREDICATE_OPS.map((o) => <option key={o} value={o}>{OP_WORDS[o]}</option>)}
            </Select>
            <Input id={ids.value} value={value} aria-label="Value" disabled={NULL_OPS.has(op)}
              onChange={(e) => setValue(e.target.value)}
              placeholder={LIST_OPS.has(op) ? "colombo, jaffna" : "colombo"} />
          </div>
        </fieldset>
        <p className="text-sm text-muted">
          {!resource ? "Choose a kind of record."
            : empty ? "Hide a column or add a condition."
            : `${resourceName(resource)}: ${[columns.length ? `hide ${columns.join(", ")}` : "",
                predicate ? `only where ${predicateSentence(predicate)}` : ""].filter(Boolean).join("; ")}.`}
        </p>
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">Exact request</summary>
          <pre className="mt-1 overflow-x-auto bg-raised p-2 font-mono">{JSON.stringify(body, null, 2)}</pre>
        </details>
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={pending || !resource || empty}>Add restriction</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** Resources from the capability catalog, or — without it — from what you hold. */
function useResourceChoices(): string[] {
  const canCatalog = useCan("authz_capability:list");
  const catalog = useCapabilities(canCatalog);
  const held = useHeldCapabilities();
  return useMemo(() => {
    const keys = catalog.data ? catalog.data.filter((c) => !c.retired).map((c) => c.key) : Array.from(held);
    return Array.from(new Set(keys.map(resourceOf))).sort();
  }, [catalog.data, held]);
}

interface RestrictionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: "group" | "principal";
  targetId: string;
  targetName: string;
  onCreate: (body: RestrictionCreate) => void;
  pending?: boolean;
  error?: unknown;
}
