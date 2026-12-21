import type { ReactElement, ReactNode } from "react";
import { Refusal } from "./Refusal";
import { Button } from "./ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/Dialog";

/**
 * Asks before a write that is hard to take back. A refusal shows inside and the
 * dialog stays open (checklist C1); the caller closes it on success.
 */
export function ConfirmDialog(props: ConfirmDialogProps): ReactElement {
  const { open, onOpenChange, title, children, confirm, onConfirm, pending, error, destructive } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{children}</DialogDescription>
      </DialogHeader>
      <Refusal error={error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant={destructive ? "destructive" : "primary"} disabled={pending} onClick={onConfirm}>
          {confirm}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  confirm: string;
  onConfirm: () => void;
  pending?: boolean;
  error?: unknown;
  destructive?: boolean;
}
