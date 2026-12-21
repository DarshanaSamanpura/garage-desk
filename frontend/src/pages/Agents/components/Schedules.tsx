import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { Empty, LoadMore, Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { Textarea } from "../../../components/ui/Textarea";
import { useCan } from "../../../lib/entitlements";
import { GARAGE_ZONE } from "../../../lib/garageTime";
import { useCreateSchedule, useDeleteSchedule, useSchedules } from "../../../lib/schedules";
import type { AgentSeatDetail, Schedule, ScheduleInput } from "../../../types/org";

const DAYS = [["MO", "Monday"], ["TU", "Tuesday"], ["WE", "Wednesday"], ["TH", "Thursday"], ["FR", "Friday"],
  ["SA", "Saturday"], ["SU", "Sunday"]] as const;

/**
 * The agent's schedules: each instruction, its label, and its next runs in the
 * viewer's own time zone — the dates are what will happen. Agents manage their
 * own in chat too, so the list refreshes when the page regains focus.
 */
export function Schedules({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const canList = useCan("org_schedule:list");
  const canCreate = useCan("org_schedule:create");
  const canDelete = useCan("org_schedule:delete");
  const schedules = useSchedules(canList ? seat.id : null);
  const remove = useDeleteSchedule(seat.id);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Schedule | null>(null);
  const { refetch } = schedules.query;

  useEffect(() => {
    const onFocus = (): void => void refetch();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetch]);

  if (!canList) return <></>;
  return (
    <Section title="Schedules" count={schedules.query.isSuccess ? schedules.items.length : undefined}
      action={canCreate && <Button size="sm" variant="outline" onClick={() => setAdding(true)}>Add a schedule…</Button>}>
      {schedules.query.isPending ? <p className="text-sm text-muted">Loading…</p>
        : schedules.query.error ? <Refusal error={schedules.query.error} />
        : schedules.items.length === 0 ? <Empty>No schedules.</Empty> : (
          <>
          <ul className="divide-y divide-line">
            {schedules.items.map((s) => (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-fg">{s.instruction}</p>
                  <p className="text-xs text-muted">{s.description} · set by {s.created_by === seat.agent_id ? "the agent" : "a person"}</p>
                  <p className="font-mono text-xs">
                    {s.next_runs.length ? <>Next: {s.next_runs.map(local).join(" · ")}</> : <span className="text-muted">No more runs</span>}
                  </p>
                </div>
                {canDelete && <Button size="sm" variant="ghost" onClick={() => { remove.reset(); setDeleting(s); }}>Delete…</Button>}
              </li>
            ))}
          </ul>
          <LoadMore list={schedules} noun="schedules" />
          </>
        )}
      {adding && <ScheduleDialog seatId={seat.id} onClose={() => setAdding(false)} />}
      <ConfirmDialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this schedule?" confirm="Delete it" destructive pending={remove.isPending} error={remove.error}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}>
        “{deleting?.instruction}” stops for good.
      </ConfirmDialog>
    </Section>
  );
}

function local(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { timeZone: GARAGE_ZONE, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const REPEATS = ["daily", "weekdays", "weekly", "once"] as const;
type Repeat = (typeof REPEATS)[number];
const toRepeat = (v: string): Repeat => REPEATS.find((r) => r === v) ?? "weekly";

/** The RFC 5545 rule for a simple repeat, read in the viewer's time zone. */
function ruleFor(repeat: Exclude<Repeat, "once">, day: string, at: string): string {
  const [hour, minute] = at.split(":").map(Number);
  const time = `BYHOUR=${hour};BYMINUTE=${minute}`;
  if (repeat === "daily") return `FREQ=DAILY;${time}`;
  if (repeat === "weekdays") return `FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;${time}`;
  return `FREQ=WEEKLY;BYDAY=${day};${time}`;
}

function ScheduleDialog({ seatId, onClose }: { seatId: string; onClose: () => void }): ReactElement {
  const ids = { what: useId(), repeat: useId(), day: useId(), at: useId(), once: useId() };
  const create = useCreateSchedule(seatId);
  // the garage's zone, as AGENT.md §10 → Change policy sets for every schedule
  const timezone = GARAGE_ZONE;
  const [instruction, setInstruction] = useState("");
  const [repeat, setRepeat] = useState<Repeat>("weekly");
  const [day, setDay] = useState("MO");
  const [at, setAt] = useState("08:00");
  const [once, setOnce] = useState("");

  const input: ScheduleInput = repeat === "once"
    ? { instruction: instruction.trim(), at: once || null, timezone }
    : { instruction: instruction.trim(), rrule: ruleFor(repeat, day, at), timezone };

  function submit(e: FormEvent): void {
    e.preventDefault();
    create.mutate(input, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Add a schedule</DialogTitle>
          <DialogDescription>Times are the garage's, {timezone}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={ids.what}>What it does then</Label>
          <Textarea id={ids.what} rows={2} required value={instruction} onChange={(e) => setInstruction(e.target.value)}
            placeholder="Send me the jobs waiting on customers." />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <Label htmlFor={ids.repeat}>When</Label>
            <Select id={ids.repeat} value={repeat} onChange={(e) => setRepeat(toRepeat(e.target.value))}>
              <option value="daily">Every day</option>
              <option value="weekdays">Every weekday</option>
              <option value="weekly">Every week</option>
              <option value="once">Once</option>
            </Select>
          </div>
          {repeat === "weekly" && (
            <div className="space-y-1">
              <Label htmlFor={ids.day}>On</Label>
              <Select id={ids.day} value={day} onChange={(e) => setDay(e.target.value)}>
                {DAYS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </Select>
            </div>
          )}
          {repeat === "once" ? (
            <div className="col-span-2 space-y-1">
              <Label htmlFor={ids.once}>At</Label>
              <Input id={ids.once} type="datetime-local" required value={once} onChange={(e) => setOnce(e.target.value)} />
            </div>
          ) : (
            <div className="space-y-1">
              <Label htmlFor={ids.at}>At</Label>
              <Input id={ids.at} type="time" required value={at} onChange={(e) => setAt(e.target.value)} />
            </div>
          )}
        </div>
        {input.rrule && (
          <details className="text-xs text-muted">
            <summary className="cursor-pointer">The rule that runs</summary>
            <code className="font-mono">{input.rrule}</code>
          </details>
        )}
        <Refusal error={create.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={create.isPending || !instruction.trim()}>Add the schedule</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
