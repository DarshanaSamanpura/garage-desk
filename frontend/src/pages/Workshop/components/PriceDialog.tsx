import { useId, type FormEvent, type ReactElement } from "react";
import { LabourPicker } from "./LabourPicker";
import { useLabourChoices, useLabourRates } from "../hooks";
import { codesOf } from "../words";
import { Refusal } from "../../../components/Refusal";
import { ScreenChat } from "../../../components/shell/ScreenChat";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Textarea } from "../../../components/ui/Textarea";
import { useCan } from "../../../lib/entitlements";
import { numberOrNull } from "../../../lib/forms";
import { lkr } from "../../../lib/money";
import { FILLED_CLASS, useFillableForm, type FillableField } from "../../../lib/screen";
import { cn } from "../../../lib/utils";

/**
 * Pricing an estimate (Decision 97): labour ticked from the standard list, each at
 * the garage's hourly rate, plus parts and other; the total is the two. The server
 * prices the lines; what this shows is the same sum, for the advisor to check.
 *
 * The Screen Assistant may fill it (Decision 106): "Price an estimate", or "Add an
 * estimate" with the work too. Only the fields this person sees are offered; a filled
 * field is tinted until they change it; saving sends the fill's id (Decision 107). The
 * dialog is modal, so the person asks from the box at its foot (Decision 110).
 */
export function PriceDialog(props: PriceDialogProps): ReactElement {
  const { title, garage, initialLabour, initialOther, describe, confirm, pending, error, onSubmit, onClose } = props;
  const canList = useCan("labour:list");
  const canAsk = useCan("org_screen_assistant:ask");
  const rates = useLabourRates(useCan("labour_rate:list"));
  const choices = useLabourChoices(canList);
  const fields: FillableField[] = [
    ...(describe ? [{ name: "work", label: "Work" }] : []),
    ...(canList ? [{ name: "labour", label: "Labour (codes from the standard list)" }] : []),
    { name: "other", label: "Parts and other (LKR)" },
  ];
  const form = useFillableForm(describe ? "estimate_new" : "estimate_price", fields, {
    title: describe ? "Add an estimate" : "Price an estimate",
    initial: { work: "", labour: initialLabour.join(", "), other: initialOther },
  });
  const text = (name: string): string => String(form.values[name] ?? "");
  const labour = codesOf(text("labour"));
  const other = text("other");
  const description = text("work");
  const baseId = useId();
  const rate = rates.data?.find((r) => r.garage === garage)?.rate ?? null;
  const hours = labour.reduce((t, code) => t + (choices.data?.find((o) => o.code === code)?.hours ?? 0), 0);
  const labourTotal = rate === null ? null : hours * rate;
  const otherAmount = numberOrNull(other);
  const ready = otherAmount !== null && otherAmount >= 0 && (!describe || description.trim() !== "");

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (otherAmount !== null) onSubmit({ description: description.trim(), amount: otherAmount, labour, fillId: form.fillId });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Labour is priced from the standard list at the garage's hourly rate. Once priced it waits on the customer's yes.</DialogDescription>
        </DialogHeader>
        {describe && (
          <div className="space-y-1">
            <Label htmlFor={`${baseId}-work`}>Work</Label>
            <Textarea id={`${baseId}-work`} rows={2} required value={description}
              className={cn(form.isFilled("work") && FILLED_CLASS)} onChange={(e) => form.setValue("work", e.target.value)} />
          </div>
        )}
        {canList && (
          <div className={cn("rounded-ds", form.isFilled("labour") && cn(FILLED_CLASS, "p-2"))}>
            <LabourPicker selected={labour} onChange={(codes) => form.setValue("labour", codes.join(", "))} rate={rate} />
          </div>
        )}
        {canList && labour.length > 0 && rates.data && rate === null && (
          <p role="note" className="text-sm text-accent">No labour rate is set for {garage} yet — the Garage Manager sets it on the labour list.</p>
        )}
        <div className="space-y-1">
          <Label htmlFor={`${baseId}-other`}>Parts and other (LKR)</Label>
          <Input id={`${baseId}-other`} type="number" step="any" min="0" required value={other}
            className={cn(form.isFilled("other") && FILLED_CLASS)} onChange={(e) => form.setValue("other", e.target.value)} />
        </div>
        <dl className="space-y-1 rounded-ds bg-raised p-2 text-sm font-mono tabular-nums">
          {canList && <div className="flex justify-between"><dt className="font-sans text-muted">Labour, {hours} h{rate !== null && ` at ${lkr(rate)}`}</dt><dd>{lkr(labourTotal ?? (labour.length ? null : 0))}</dd></div>}
          <div className="flex justify-between"><dt className="font-sans text-muted">Parts and other</dt><dd>{lkr(otherAmount)}</dd></div>
          <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt className="font-sans">Total</dt>
            <dd>{lkr(otherAmount === null || (labour.length > 0 && labourTotal === null) ? null : otherAmount + (labourTotal ?? 0))}</dd></div>
        </dl>
        <Refusal error={error} />
        <Refusal error={form.undoError} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending || !ready}>{confirm}</Button>
        </DialogFooter>
      </form>
      {/* outside the form: the ask box is a form of its own */}
      {canAsk && (
        <div className="mt-3 border-t border-line pt-2">
          <ScreenChat compact />
        </div>
      )}
    </Dialog>
  );
}

export interface Priced {
  /** Empty unless the dialog asks for the work. */
  description: string;
  /** Parts and other; the labour is priced by the server. */
  amount: number;
  labour: string[];
  /** The Screen Assistant's fill this save reports, if the form was filled (Decision 107). */
  fillId: string | null;
}

interface PriceDialogProps {
  title: string;
  garage: string;
  initialLabour: string[];
  initialOther: string;
  /** Ask for the work too — a new estimate. */
  describe?: boolean;
  confirm: string;
  pending: boolean;
  error: unknown;
  onSubmit: (priced: Priced) => void;
  onClose: () => void;
}
