import { useId, useState, type ReactElement } from "react";
import { CorrectDialog } from "./CorrectDialog";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Checkbox } from "../../../components/ui/Checkbox";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Label } from "../../../components/ui/Label";
import { Textarea } from "../../../components/ui/Textarea";
import { useDecideItem, type DecideVars } from "../../../lib/inbox";
import type { DecisionResult, Item, Proposal } from "../../../types/inbox";

/**
 * Approve the version on screen, correct it, reject it, or take it over — all
 * through useDecideItem (F8). With nothing to approve: reply (in the
 * conversation), take over ("I'll handle it") or reject ("No"). A refusal or a
 * 409 (the item moved on) shows in the server's words. When an agent's proposal
 * was revised, approving it can teach the agent the change (Decision 102).
 */
export function Decisions({ item, shown }: { item: Item; shown: Proposal | null }): ReactElement {
  const decide = useDecideItem(item.id);
  const noteId = useId();
  const [correcting, setCorrecting] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [teach, setTeach] = useState(true);
  const teachId = useId();
  const teachable = shown !== null && teaches(item, shown);

  const run = (vars: DecideVars, after?: () => void): void => {
    decide.mutate(vars, { onSuccess: () => after?.() });
  };
  const approvable = shown !== null && shown.executable;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {approvable && (
          <Button disabled={decide.isPending}
            onClick={() => run({ decision: "approve", version: shown.version, ...(teachable && shown.version > 1 ? { teach } : {}) })}>
            Approve version {shown.version}
          </Button>
        )}
        {shown && (
          <Button variant="outline" disabled={decide.isPending} onClick={() => { decide.reset(); setCorrecting(true); }}>
            Correct…
          </Button>
        )}
        <Button variant="outline" disabled={decide.isPending} onClick={() => { decide.reset(); setRejecting(true); }}>
          {shown ? "Reject…" : "No — reject…"}
        </Button>
        <Button variant="ghost" disabled={decide.isPending} onClick={() => run({ decision: "take_over" })}>
          {shown ? "Take over" : "I'll handle it"}
        </Button>
      </div>
      {approvable && teachable && shown.version > 1 && (
        <div className="flex items-center gap-2 text-sm">
          <Checkbox id={teachId} checked={teach} onChange={(e) => setTeach(e.target.checked)} />
          <Label htmlFor={teachId}>Teach the agent what changed since its first version</Label>
        </div>
      )}
      {!correcting && !rejecting && <Refusal error={decide.error} />}
      {decide.data && <Outcome result={decide.data} />}
      {shown && (
        <CorrectDialog
          open={correcting}
          onOpenChange={setCorrecting}
          proposal={shown}
          pending={decide.isPending}
          error={correcting ? decide.error : null}
          seatId={item.raised_by_seat_id}
          teachable={teachable}
          onCorrect={(args, teachIt) => run({ decision: "correct", version: shown.version, arguments: args,
            ...(teachIt === undefined ? {} : { teach: teachIt }) }, () => setCorrecting(false))}
        />
      )}
      <Dialog open={rejecting} onOpenChange={setRejecting} className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>Reject</DialogTitle>
          <DialogDescription>Nothing runs. Say why, so the agent learns what you want instead.</DialogDescription>
        </DialogHeader>
        <label htmlFor={noteId} className="mt-3 block text-sm font-medium">Why (optional)</label>
        <Textarea id={noteId} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        <Refusal error={rejecting ? decide.error : null} className="mt-2" />
        <DialogFooter>
          <Button variant="outline" onClick={() => setRejecting(false)}>Cancel</Button>
          <Button variant="destructive" disabled={decide.isPending}
            onClick={() => run({ decision: "reject", note: note.trim() || undefined }, () => setRejecting(false))}>
            Reject
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}

function Outcome({ result }: { result: DecisionResult }): ReactElement | null {
  if (result.escalated) {
    return <p role="status" className="text-sm text-accent">You cannot carry this out yourself, so it went up the chart.</p>;
  }
  if (result.failure) {
    return <p role="alert" className="text-sm text-negative">It ran and failed: {result.failure}</p>;
  }
  return null;
}

/** An agent's proposal of a capability that learns from corrections; absent counts as learning (Decision 102). */
function teaches(item: Item, proposal: Proposal): boolean {
  return item.raised_by_seat_id !== null && proposal.learns !== false;
}
