import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { useCan } from "../../../lib/entitlements";
import { cn } from "../../../lib/utils";
import type { AgentSeatDetail } from "../../../types/org";
import { useResumeAgent, useStopAgent } from "../hooks";
import { stopWords } from "../words";

/**
 * Whether the agent is working, and Stop (with a reason) or Resume (Decision 101,
 * CRADLE-DECISIONS.md #92). Resuming here clears only this agent's own stop: a stop
 * of the whole company is lifted by its administrator.
 */
export function StopControl({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const can = { stop: useCan("org_agent:stop"), resume: useCan("org_agent:resume") };
  const resume = useResumeAgent(seat.id);
  const [stopping, setStopping] = useState(false);
  const { stop } = seat;
  const own = stop?.scope === "seat";

  return (
    <div role="status" className={cn("flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm",
      stop ? "border-negative bg-raised" : "border-line")}>
      <span className={stop ? "text-negative" : "text-muted"}>{stop ? stopWords(stop) : "Working."}</span>
      <span className="flex items-center gap-2">
        {own && can.resume && (
          <Button size="sm" variant="outline" disabled={resume.isPending} onClick={() => resume.mutate()}>Resume</Button>
        )}
        {!own && can.stop && (
          <Button size="sm" variant="outline" onClick={() => setStopping(true)}>Stop…</Button>
        )}
      </span>
      <Refusal error={resume.error} />
      {stopping && <StopDialog seat={seat} onClose={() => setStopping(false)} />}
    </div>
  );
}

function StopDialog({ seat, onClose }: { seat: AgentSeatDetail; onClose: () => void }): ReactElement {
  const id = useId();
  const stop = useStopAgent(seat.id);
  const [reason, setReason] = useState("");

  function submit(e: FormEvent): void {
    e.preventDefault();
    stop.mutate(reason.trim(), { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Stop {seat.title}?</DialogTitle>
          <DialogDescription>
            It does nothing until it is resumed. What woke it waits, and its schedules run once on resume.
          </DialogDescription>
        </DialogHeader>
        <Label htmlFor={id}>Why</Label>
        <Input id={id} required value={reason} placeholder="e.g. sending duplicate reminders"
          onChange={(e) => setReason(e.target.value)} />
        <Refusal error={stop.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={stop.isPending || !reason.trim()}>Stop the agent</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
