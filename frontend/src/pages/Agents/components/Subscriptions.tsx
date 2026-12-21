import { useId, useState, type FormEvent, type ReactElement } from "react";
import { Empty, Section } from "../../../components/Page";
import { Refusal } from "../../../components/Refusal";
import { RuleText } from "../../../components/RuleText";
import { Button } from "../../../components/ui/Button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Select } from "../../../components/ui/Select";
import { useCan } from "../../../lib/entitlements";
import type { AgentSeatDetail } from "../../../types/org";
import { useSubscribe, useUnsubscribe } from "../hooks";

/** The business events that wake the agent, in words, each filter as a sentence (F10). */
export function Subscriptions({ seat }: { seat: AgentSeatDetail }): ReactElement {
  const canSubscribe = useCan("org_agent:subscribe");
  const canUnsubscribe = useCan("org_agent:unsubscribe");
  const unsubscribe = useUnsubscribe(seat.id);
  const [adding, setAdding] = useState(false);
  const words = (key: string): string => seat.event_descriptions[key] ?? key;
  const offered = seat.subscribable.filter((k) => !seat.subscriptions.some((s) => s.event_key === k));

  return (
    <Section title="Work it picks up" count={seat.subscriptions.length}
      action={canSubscribe && offered.length > 0 && (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>Wake it when…</Button>
      )}>
      <Refusal error={unsubscribe.error} className="mb-2" onDismiss={() => unsubscribe.reset()} />
      {seat.subscriptions.length === 0 ? <Empty>Nothing wakes it on its own; it works when asked or scheduled.</Empty> : (
        <ul className="divide-y divide-line">
          {seat.subscriptions.map((s) => (
            <li key={s.event_key} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
              <div className="min-w-0 space-y-1">
                <p>When {words(s.event_key)}</p>
                {s.filter && <RuleText sentence={s.filter_description} expression={s.filter} className="text-xs" />}
                {s.pile && (
                  <p className="text-xs text-muted">
                    Checks {s.pile} for missed work{s.stuck_after_hours ? `; waiting over ${s.stuck_after_hours} h raises "stuck"` : ""}
                  </p>
                )}
              </div>
              {canUnsubscribe && (
                <Button size="sm" variant="ghost" disabled={unsubscribe.isPending} onClick={() => unsubscribe.mutate(s.event_key)}>
                  Stop
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && <SubscribeDialog seat={seat} offered={offered} words={words} onClose={() => setAdding(false)} />}
    </Section>
  );
}

function SubscribeDialog({ seat, offered, words, onClose }: { seat: AgentSeatDetail; offered: string[];
  words: (k: string) => string; onClose: () => void }): ReactElement {
  const ids = { event: useId(), sentence: useId(), rule: useId(), pile: useId(), stuck: useId() };
  const subscribe = useSubscribe(seat.id);
  const [event, setEvent] = useState(offered[0] ?? "");
  const [sentence, setSentence] = useState("");
  const [rule, setRule] = useState("");
  const [pile, setPile] = useState("");
  const [stuck, setStuck] = useState("");
  const halfFilter = !!sentence.trim() !== !!rule.trim();

  function submit(e: FormEvent): void {
    e.preventDefault();
    subscribe.mutate({
      event_key: event, filter: rule.trim() || null, filter_description: sentence.trim() || null,
      pile: pile || null, stuck_after_hours: stuck ? Number(stuck) : null,
    }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Wake {seat.title} when…</DialogTitle>
          <DialogDescription>It starts work on its own when this happens, within what it may do.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={ids.event}>Event</Label>
          <Select id={ids.event} value={event} onChange={(e) => setEvent(e.target.value)}>
            {offered.map((k) => <option key={k} value={k}>{words(k)}</option>)}
          </Select>
        </div>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Only some of them (optional)</legend>
          <Input id={ids.sentence} aria-label="Which ones, in words" value={sentence} onChange={(e) => setSentence(e.target.value)}
            placeholder="Only for the Colombo garage" />
          <Input id={ids.rule} aria-label="The rule that runs" value={rule} onChange={(e) => setRule(e.target.value)}
            placeholder='event.garage == "colombo"' className="font-mono" />
          {halfFilter && <p className="text-xs text-accent">Give both the words and the rule, or neither.</p>}
        </fieldset>
        {seat.piles.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor={ids.pile}>Check for missed work in</Label>
              <Select id={ids.pile} value={pile} onChange={(e) => setPile(e.target.value)}>
                <option value="">No pile</option>
                {seat.piles.map((p) => <option key={p.name} value={p.name}>{p.description ?? p.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={ids.stuck}>Stuck after (hours)</Label>
              <Input id={ids.stuck} type="number" min={1} value={stuck} disabled={!pile} onChange={(e) => setStuck(e.target.value)} />
            </div>
          </div>
        )}
        <Refusal error={subscribe.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={subscribe.isPending || !event || halfFilter}>Wake it</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
