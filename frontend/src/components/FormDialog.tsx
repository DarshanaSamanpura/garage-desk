import { useId, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { Refusal } from "./Refusal";
import { Button } from "./ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/Dialog";
import { Input } from "./ui/Input";
import { Label } from "./ui/Label";
import { Select } from "./ui/Select";
import { Textarea } from "./ui/Textarea";

export interface Field {
  name: string;
  label: string;
  type?: "text" | "number" | "email" | "tel" | "date" | "datetime-local" | "textarea" | "select";
  required?: boolean;
  placeholder?: string;
  initial?: string;
  /** For `select`: [value, label]. */
  options?: readonly (readonly [string, string])[];
  hint?: string;
}

/**
 * A small form in a dialog — the operational screens' one way to ask for a few
 * values. Every field is labelled; a refusal shows inside and the values stay
 * (checklist C1); the caller closes it on success. Values arrive as strings.
 */
export function FormDialog(props: FormDialogProps): ReactElement {
  const { title, description, fields, confirm, onSubmit, onClose, pending, error, children, destructive } = props;
  const baseId = useId();
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(fields.map((f) => [f.name, f.initial ?? (f.type === "select" ? f.options?.[0]?.[0] ?? "" : "")])));
  // A select whose options changed (a search refined them) falls back to the first one.
  const valueOf = (f: Field): string => f.type === "select" && !(f.options ?? []).some(([v]) => v === values[f.name])
    ? f.options?.[0]?.[0] ?? "" : values[f.name] ?? "";
  const missing = fields.some((f) => f.required && !valueOf(f).trim());

  function submit(e: FormEvent): void {
    e.preventDefault();
    onSubmit(Object.fromEntries(fields.map((f) => [f.name, valueOf(f).trim()])));
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {fields.map((f) => {
          const id = `${baseId}-${f.name}`;
          const set = (v: string): void => setValues((prev) => ({ ...prev, [f.name]: v }));
          return (
            <div key={f.name} className="space-y-1">
              <Label htmlFor={id}>{f.label}</Label>
              {f.type === "textarea" ? (
                <Textarea id={id} rows={3} value={valueOf(f)} required={f.required} placeholder={f.placeholder}
                  onChange={(e) => set(e.target.value)} />
              ) : f.type === "select" ? (
                <Select id={id} value={valueOf(f)} onChange={(e) => set(e.target.value)}>
                  {(f.options ?? []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              ) : (
                <Input id={id} type={f.type ?? "text"} value={valueOf(f)} required={f.required}
                  placeholder={f.placeholder} step={f.type === "number" ? "any" : undefined}
                  onChange={(e) => set(e.target.value)} />
              )}
              {f.hint && <p className="text-xs text-muted">{f.hint}</p>}
            </div>
          );
        })}
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={destructive ? "destructive" : "primary"} disabled={pending || missing}>{confirm}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

interface FormDialogProps {
  title: string;
  description?: ReactNode;
  fields: Field[];
  confirm: string;
  onSubmit: (values: Record<string, string>) => void;
  onClose: () => void;
  pending?: boolean;
  error?: unknown;
  children?: ReactNode;
  destructive?: boolean;
}
