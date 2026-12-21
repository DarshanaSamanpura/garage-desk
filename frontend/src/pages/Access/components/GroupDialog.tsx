import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Textarea } from "../../../components/ui/Textarea";

/**
 * A group's name and what it is for — to create one, or rename it. A refusal
 * (a duplicate name is a 409) shows inside and keeps what was typed (C1).
 */
export function GroupDialog(props: GroupDialogProps): ReactElement {
  const { open, onOpenChange, title, confirm, initial, onSubmit, pending, error } = props;
  const nameId = useId();
  const descriptionId = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setDescription(initial?.description ?? "");
    }
  }, [open, initial?.name, initial?.description]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    onSubmit({ name: name.trim(), description: description.trim() || null });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={nameId}>Name</Label>
          <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor={descriptionId}>What it is for</Label>
          <Textarea id={descriptionId} value={description} rows={3}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={pending || !name.trim()}>{confirm}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

interface GroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirm: string;
  initial?: { name: string; description: string | null };
  onSubmit: (values: { name: string; description: string | null }) => void;
  pending?: boolean;
  error?: unknown;
}
