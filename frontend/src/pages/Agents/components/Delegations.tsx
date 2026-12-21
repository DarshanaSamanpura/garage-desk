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
import type { AgentSeatDetail, PreapprovalRule } from "../../../types/org";
import { askingWords } from "../words";
import { useDelegate, useRemoveLimit, useRevokeDelegation, useSetLimit, useSetPreauthorized } from "../hooks";

/**
 * What the agent may do: each delegation with its limit as a sentence (F10),
 * marked when the seat above no longer holds it. "Give it more" offers only
 * `delegable` — the server checks again (rule 1). What it does without asking —
 * always, or under a rule — shows on its line; only the administrator sets a rule
 * (org_agent:preauthorize, Decision 102), and the server refuses one on anything that
 * can't be undone or must always ask.
 */
export function Delegations({ seat, words }: { seat: AgentSeatDetail; words: (k: string) => string }): ReactElement {
  const canDelegate = useCan("org_agent:delegate");
  const canRevoke = useCan("org_agent:revoke");
  const canLimit = useCan("org_agent:set_condition");
  const canRule = useCan("org_agent:preauthorize");
  const preauthorize = useSetPreauthorized(seat.id);
  const [ruling, setRuling] = useState<string | null>(null);
  const delegate = useDelegate(seat.id);
  const revoke = useRevokeDelegation(seat.id);
  const removeLimit = useRemoveLimit(seat.id);
  const [giving, setGiving] = useState(false);
  const [limiting, setLimiting] = useState<string | null>(null);
  const offered = seat.delegable.filter((k) => !seat.delegated.includes(k));

  return (
    <Section title="What it may do" count={seat.delegated.length}
      action={canDelegate && offered.length > 0 && (
        <Button size="sm" variant="outline" onClick={() => { delegate.reset(); setGiving(true); }}>Give it more…</Button>
      )}>
      <Refusal error={revoke.error ?? removeLimit.error ?? preauthorize.error} className="mb-2"
        onDismiss={() => { revoke.reset(); removeLimit.reset(); preauthorize.reset(); }} />
      {seat.delegated.length === 0 ? <Empty>Nothing yet — it cannot act until you give it something.</Empty> : (
        <ul className="divide-y divide-line">
          {seat.delegated.map((key) => {
            const limit = seat.limits[key];
            const without = key in seat.preauthorized;
            const rule = seat.preauthorized[key] ?? null;
            return (
              <li key={key} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
                <div className="min-w-0 space-y-1">
                  <p className="text-fg">{words(key)} <span className="font-mono text-xs text-muted">{key}</span></p>
                  {!seat.effective.includes(key) && (
                    <p className="text-xs text-accent">Not usable now — the seat above no longer holds it.</p>
                  )}
                  <RuleText sentence={limit?.description ?? null} expression={limit?.condition ?? null} empty="No limit" className="text-xs" />
                  {without ? <WithoutAsking rule={rule} /> : <p className="text-xs text-muted">{askingWords(seat.asking[key], !!limit)}</p>}
                </div>
                <div className="flex gap-1">
                  {canLimit && <Button size="sm" variant="ghost" onClick={() => setLimiting(key)}>{limit ? "Change limit" : "Add a limit"}</Button>}
                  {canLimit && limit && <Button size="sm" variant="ghost" disabled={removeLimit.isPending} onClick={() => removeLimit.mutate(key)}>Remove limit</Button>}
                  {canRule && seat.asking[key]?.preauthorizable && (
                    <Button size="sm" variant="ghost" onClick={() => setRuling(key)}>{rule ? "Change rule" : "Set a rule…"}</Button>
                  )}
                  {canRule && without && (
                    <Button size="sm" variant="ghost" disabled={preauthorize.isPending}
                      onClick={() => preauthorize.mutate({ capability: key, preauthorized: false })}>Always ask</Button>
                  )}
                  {canRevoke && <Button size="sm" variant="ghost" disabled={revoke.isPending} onClick={() => revoke.mutate(key)}
                    aria-label={`Take away ${key}`}>Take away</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {giving && (
        <GiveDialog offered={offered} words={words} pending={delegate.isPending} error={delegate.error}
          onClose={() => setGiving(false)} onGive={(k) => delegate.mutate(k, { onSuccess: () => setGiving(false) })} />
      )}
      {ruling && <RuleDialog seatId={seat.id} capability={ruling} words={words}
        current={seat.preauthorized[ruling] ?? null} onClose={() => setRuling(null)} />}
      {limiting && <LimitDialog seatId={seat.id} capability={limiting} words={words}
        current={seat.limits[limiting] ?? null} onClose={() => setLimiting(null)} />}
    </Section>
  );
}

function GiveDialog(props: { offered: string[]; words: (k: string) => string; pending: boolean; error: unknown;
  onClose: () => void; onGive: (key: string) => void }): ReactElement {
  const id = useId();
  const [key, setKey] = useState(props.offered[0] ?? "");
  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>Give it more</DialogTitle>
        <DialogDescription>Only what your seat may do can be given. Outside or irreversible actions still ask you first.</DialogDescription>
      </DialogHeader>
      <Label htmlFor={id} className="mt-3 block">Capability</Label>
      <Select id={id} value={key} onChange={(e) => setKey(e.target.value)}>
        {props.offered.map((k) => <option key={k} value={k}>{props.words(k)} ({k})</option>)}
      </Select>
      <Refusal error={props.error} className="mt-3" />
      <DialogFooter>
        <Button variant="outline" onClick={props.onClose}>Cancel</Button>
        <Button disabled={!key || props.pending} onClick={() => props.onGive(key)}>Give it</Button>
      </DialogFooter>
    </Dialog>
  );
}

/** A limit is the sentence a person approves and the rule that runs — both required. */
function LimitDialog(props: { seatId: string; capability: string; words: (k: string) => string;
  current: { condition: string; description: string } | null; onClose: () => void }): ReactElement {
  const sentenceId = useId();
  const ruleId = useId();
  const set = useSetLimit(props.seatId);
  const [sentence, setSentence] = useState(props.current?.description ?? "");
  const [rule, setRule] = useState(props.current?.condition ?? "");

  function submit(e: FormEvent): void {
    e.preventDefault();
    set.mutate({ capability: props.capability, condition: rule.trim(), description: sentence.trim() },
      { onSuccess: props.onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Limit on {props.words(props.capability)}</DialogTitle>
          <DialogDescription>Within the limit it acts alone; beyond it, it asks you.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={sentenceId}>In words</Label>
          <Input id={sentenceId} value={sentence} required onChange={(e) => setSentence(e.target.value)}
            placeholder="Purchase orders up to LKR 50,000; a larger one goes to your supervisor." />
        </div>
        <div className="space-y-1">
          <Label htmlFor={ruleId}>The rule that runs</Label>
          <Input id={ruleId} value={rule} required onChange={(e) => setRule(e.target.value)}
            placeholder="facts.po_value <= 50000" className="font-mono" />
        </div>
        <Refusal error={set.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={props.onClose}>Cancel</Button>
          <Button type="submit" disabled={set.isPending || !sentence.trim() || !rule.trim()}>Save the limit</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** "Goes ahead without asking", always or under a rule: the sentence, the rule behind it. */
function WithoutAsking({ rule }: { rule: PreapprovalRule | null }): ReactElement {
  if (!rule) return <p className="text-xs text-agent">Goes ahead without asking.</p>;
  const by = rule.set_by ? `, set by ${rule.set_by}` : "";
  return (
    <div className="text-xs text-agent">
      <span>Without asking, under a rule{by}:</span>
      <RuleText sentence={rule.description} expression={rule.when} className="text-xs" />
    </div>
  );
}

/** A rule is the sentence a person approves and the condition that runs — both required. */
function RuleDialog(props: { seatId: string; capability: string; words: (k: string) => string;
  current: PreapprovalRule | null; onClose: () => void }): ReactElement {
  const sentenceId = useId();
  const ruleId = useId();
  const set = useSetPreauthorized(props.seatId);
  const [sentence, setSentence] = useState(props.current?.description ?? "");
  const [rule, setRule] = useState(props.current?.when ?? "");

  function submit(e: FormEvent): void {
    e.preventDefault();
    set.mutate({ capability: props.capability, preauthorized: true, when: rule.trim(), when_description: sentence.trim() },
      { onSuccess: props.onClose });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Rule for {props.words(props.capability)}</DialogTitle>
          <DialogDescription>
            When the rule holds, it goes ahead without asking; otherwise it asks as before. A rule never lifts
            a limit, and nothing that can't be undone goes without asking.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor={sentenceId}>In words</Label>
          <Input id={sentenceId} value={sentence} required onChange={(e) => setSentence(e.target.value)}
            placeholder="The invoice is more than 14 days overdue and no reminder went in the last 7 days." />
        </div>
        <div className="space-y-1">
          <Label htmlFor={ruleId}>The rule that runs</Label>
          <Input id={ruleId} value={rule} required onChange={(e) => setRule(e.target.value)}
            placeholder="facts.days_overdue > 14 && facts.reminders_in_last_7_days == 0" className="font-mono" />
        </div>
        <Refusal error={set.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={props.onClose}>Cancel</Button>
          <Button type="submit" disabled={set.isPending || !sentence.trim() || !rule.trim()}>Save the rule</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
