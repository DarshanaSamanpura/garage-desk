import { useId, useState, type ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { Spinner } from "../../../components/ui/Spinner";
import type { Position } from "../../../types/org";
import { useMoveAgent, useMovePreview } from "../hooks";

/**
 * Move an agent beneath another person's seat. What it would lose — what the
 * new seat above cannot cover — is shown before the person confirms (C12).
 */
export function MoveDialog(props: MoveDialogProps): ReactElement {
  const { seatId, title, currentParent, seats, words, onClose } = props;
  const id = useId();
  const [to, setTo] = useState<string | null>(null);
  const preview = useMovePreview(seatId, to);
  const move = useMoveAgent(seatId);
  const choices = seats.filter((p) => p.seat_type === "human" && p.id !== currentParent);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>Move {title}</DialogTitle>
        <DialogDescription>Its open requests stay with the seat they were raised to.</DialogDescription>
      </DialogHeader>
      <Label htmlFor={id} className="mt-3 block">Beneath</Label>
      <Select id={id} value={to ?? ""} onChange={(e) => setTo(e.target.value || null)}>
        <option value="">Choose a seat</option>
        {choices.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
      </Select>
      <div className="mt-3 text-sm" aria-live="polite">
        {!to ? null : preview.isPending ? <Spinner label="Checking what it would lose" />
          : preview.error ? <Refusal error={preview.error} />
          : preview.data.would_lose.length === 0 ? <p className="text-positive">It keeps everything it may do now.</p>
          : (
            <div className="space-y-1">
              <p className="text-accent">It would lose what the new seat above cannot give:</p>
              <ul className="list-inside list-disc">{preview.data.would_lose.map((k) => <li key={k}>{words(k)}</li>)}</ul>
            </div>
          )}
      </div>
      <Refusal error={move.error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={!to || !preview.data || move.isPending}
          variant={preview.data?.would_lose.length ? "destructive" : "primary"}
          onClick={() => to && move.mutate(to, { onSuccess: onClose })}>
          {preview.data?.would_lose.length ? `Move and lose ${preview.data.would_lose.length}` : "Move"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface MoveDialogProps {
  seatId: string;
  title: string;
  currentParent: string;
  seats: Position[];
  words: (k: string) => string;
  onClose: () => void;
}
