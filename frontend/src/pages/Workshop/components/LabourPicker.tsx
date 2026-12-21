import { useId, useState, type ReactElement } from "react";
import { useLabourChoices } from "../hooks";
import { Refusal } from "../../../components/Refusal";
import { Checkbox } from "../../../components/ui/Checkbox";
import { Input } from "../../../components/ui/Input";
import { Spinner } from "../../../components/ui/Spinner";
import { amount } from "../../../lib/money";
import type { LabourOperation } from "../../../types/garage";

/**
 * Operations from the standard labour list to tick (Decision 97): every one still in
 * use, narrowed by typing. With a `rate`, each shows what it costs at that rate.
 */
export function LabourPicker({ selected, onChange, rate }: LabourPickerProps): ReactElement {
  const choices = useLabourChoices();
  const [q, setQ] = useState("");
  const searchId = useId();
  if (choices.isPending) return <Spinner label="Loading the labour list" />;
  if (choices.error) return <Refusal error={choices.error} />;
  const all = choices.data ?? [];
  const needle = q.trim().toLowerCase();
  const shown = all.filter((o) => !needle || o.code.toLowerCase().includes(needle) || o.name.toLowerCase().includes(needle)
    || selected.includes(o.code));
  const toggle = (o: LabourOperation, on: boolean): void =>
    onChange(on ? [...selected, o.code] : selected.filter((c) => c !== o.code));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Labour from the standard list</legend>
      {all.length === 0 ? <p className="text-sm text-muted">The labour list is empty — service management adds operations to it.</p> : <>
        <Input id={searchId} aria-label="Search the labour list" placeholder="Search by code or name" value={q}
          onChange={(e) => setQ(e.target.value)} />
        <ul className="max-h-56 space-y-1 overflow-y-auto text-sm">
          {shown.map((o) => (
            <li key={o.id}>
              <label className="flex items-center gap-2">
                <Checkbox checked={selected.includes(o.code)} onChange={(e) => toggle(o, e.target.checked)} />
                <span className="font-mono text-xs">{o.code}</span>
                <span className="flex-1">{o.name}</span>
                <span className="font-mono text-xs text-muted tabular-nums">{o.hours} h{rate != null && ` · ${amount(o.hours * rate)}`}</span>
              </label>
            </li>
          ))}
        </ul>
      </>}
    </fieldset>
  );
}

interface LabourPickerProps {
  selected: string[];
  onChange: (codes: string[]) => void;
  /** The garage's hourly rate, when the seat may see it. */
  rate?: number | null;
}
