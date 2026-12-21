import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Empty, Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Progress } from "../../../components/ui/Progress";
import { Select } from "../../../components/ui/Select";
import { useCan } from "../../../lib/entitlements";
import { cn } from "../../../lib/utils";
import type { AgentSeatDetail, Budget, BudgetPeriod } from "../../../types/org";
import { useSetBudget, useSetDeadline } from "../hooks";

const PERIODS: readonly BudgetPeriod[] = ["day", "week", "month"];
const toPeriod = (v: string): BudgetPeriod => PERIODS.find((p) => p === v) ?? "day";

/**
 * Budgets with this period's spend, and how long its requests wait before
 * moving up. At the warning share the owner hears; at the cap it stops and asks.
 */
export function Budgets({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const canBudget = useCan("org_agent:set_budget");
  const canDeadline = useCan("org_agent:set_deadline");
  const [editing, setEditing] = useState<Budget | "new" | null>(null);
  const [deadline, setDeadline] = useState(false);

  return (
    <Section title="Budget and waiting" count={seat.budgets.length}
      action={<div className="flex gap-2">
        {canBudget && <Button size="sm" variant="outline" onClick={() => setEditing("new")}>Add a budget…</Button>}
        {canDeadline && <Button size="sm" variant="outline" onClick={() => setDeadline(true)}>How long requests wait…</Button>}
      </div>}>
      {seat.budgets.length === 0 ? <Empty>No budget set.</Empty> : (
        <ul className="space-y-2">
          {seat.budgets.map((b) => {
            const share = b.cap > 0 ? b.spent / b.cap : 0;
            return (
              <li key={`${b.metric}-${b.period}`} className="space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span>{b.metric} this {b.period}</span>
                  <span className={cn("font-mono tabular-nums", share >= 1 ? "text-negative" : share >= b.warn_at ? "text-accent" : "text-fg")}>
                    {b.spent.toLocaleString()} / {b.cap.toLocaleString()}
                  </span>
                </div>
                <Progress value={Math.min(100, Math.round(share * 100))} aria-label={`${b.metric} this ${b.period}`} />
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Warns at {Math.round(b.warn_at * 100)}%</span>
                  {canBudget && <Button size="sm" variant="ghost" onClick={() => setEditing(b)}>Change</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <BudgetDialog seatId={seat.id} budget={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {deadline && <DeadlineDialog seatId={seat.id} onClose={() => setDeadline(false)} />}
    </Section>
  );
}

function BudgetDialog({ seatId, budget, onClose }: { seatId: string; budget: Budget | null; onClose: () => void }): ReactElement {
  const ids = { metric: useId(), period: useId(), cap: useId(), warn: useId() };
  const set = useSetBudget(seatId);
  const [metric, setMetric] = useState(budget?.metric ?? "calls");
  const [period, setPeriod] = useState<BudgetPeriod>(budget?.period ?? "day");
  const [cap, setCap] = useState(budget ? String(budget.cap) : "");
  const [warn, setWarn] = useState(String(Math.round((budget?.warn_at ?? 0.8) * 100)));

  function save(e: FormEvent, remove = false): void {
    e.preventDefault();
    set.mutate({ metric: metric.trim(), period, cap: remove ? null : Number(cap), warn_at: Number(warn) / 100 },
      { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-md">
      <form onSubmit={save} className="space-y-3">
        <DialogHeader>
          <DialogTitle>{budget ? `Budget for ${budget.metric}` : "Add a budget"}</DialogTitle>
          <DialogDescription>At the cap it stops and asks you; for tokens (model use), as set under Activity.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor={ids.metric}>Measure</Label>
            <Input id={ids.metric} value={metric} disabled={!!budget} required onChange={(e) => setMetric(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={ids.period}>Per</Label>
            <Select id={ids.period} value={period} disabled={!!budget} onChange={(e) => setPeriod(toPeriod(e.target.value))}>
              {PERIODS.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={ids.cap}>Cap</Label>
            <Input id={ids.cap} type="number" min={0} required value={cap} onChange={(e) => setCap(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={ids.warn}>Warn at (%)</Label>
            <Input id={ids.warn} type="number" min={1} max={100} required value={warn} onChange={(e) => setWarn(e.target.value)} />
          </div>
        </div>
        <Refusal error={set.error} />
        <DialogFooter>
          {budget && <Button type="button" variant="ghost" disabled={set.isPending} onClick={(e) => save(e, true)}>Remove the budget</Button>}
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={set.isPending || !metric.trim() || !cap}>Save</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function DeadlineDialog({ seatId, onClose }: { seatId: string; onClose: () => void }): ReactElement {
  const id = useId();
  const set = useSetDeadline(seatId);
  const [hours, setHours] = useState("24");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-sm">
      <form onSubmit={(e) => { e.preventDefault(); set.mutate(Number(hours), { onSuccess: onClose }); }} className="space-y-3">
        <DialogHeader>
          <DialogTitle>How long its requests wait</DialogTitle>
          <DialogDescription>After this, an undecided request moves up to the seat above yours.</DialogDescription>
        </DialogHeader>
        <Label htmlFor={id}>Hours</Label>
        <Input id={id} type="number" min={1} required value={hours} onChange={(e) => setHours(e.target.value)} />
        <Refusal error={set.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={set.isPending || !hours}>Save</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
