import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import type { Position } from "../../../types/org";

/**
 * A position's title, and — when moving is offered — who it reports to. The
 * server decides whether the move is allowed (rule 1); its reason shows here and
 * the dialog keeps what was entered (C1).
 */
export function PositionDialog(props: PositionDialogProps): ReactElement {
  const { open, onOpenChange, title, confirm, initialTitle, reportsTo, choices, onSubmit, pending, error } = props;
  const titleId = useId();
  const parentId = useId();
  const [name, setName] = useState(initialTitle);
  const [parent, setParent] = useState(reportsTo ?? "");

  useEffect(() => {
    if (open) {
      setName(initialTitle);
      setParent(reportsTo ?? "");
    }
  }, [open, initialTitle, reportsTo]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    onSubmit({ title: name.trim(), reportsTo: parent || null });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={titleId}>Title</Label>
          <Input id={titleId} value={name} required onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Service Advisor — Kandy" />
        </div>
        {choices && (
          <div className="space-y-1">
            <Label htmlFor={parentId}>Reports to</Label>
            <Select id={parentId} value={parent} onChange={(e) => setParent(e.target.value)}>
              {choices.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
          </div>
        )}
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={pending || !name.trim()}>{confirm}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

interface PositionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirm: string;
  initialTitle: string;
  reportsTo?: string | null;
  /** Offered as "Reports to" when moving is allowed; left out, no move. */
  choices?: Position[];
  onSubmit: (values: { title: string; reportsTo: string | null }) => void;
  pending?: boolean;
  error?: unknown;
}
