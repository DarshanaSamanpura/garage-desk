import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { Checkbox } from "../../../components/ui/Checkbox";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Label } from "../../../components/ui/Label";
import { Textarea } from "../../../components/ui/Textarea";
import { useCan } from "../../../lib/entitlements";
import { useDryRun, verdictWords } from "../../../lib/dryRun";
import type { Proposal } from "../../../types/inbox";
import { label } from "../words";

/**
 * Correct a proposal: edit its arguments into a new version, which runs as the
 * person. Each value keeps its kind — a number stays a number; a list or a
 * record is edited as JSON. A refusal keeps the dialog and the edits (C1).
 * For an agent's proposal: "Would the agent be allowed this?" checks the edited
 * version as the agent, writing nothing, and "Teach the agent this" says whether it
 * learns from the change (Decision 102).
 */
export function CorrectDialog(props: CorrectDialogProps): ReactElement {
  const { open, onOpenChange, proposal, onCorrect, pending, error, seatId = null, teachable = false } = props;
  const baseId = useId();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [teach, setTeach] = useState(true);
  const [checking, setChecking] = useState<Record<string, unknown> | null>(null);
  const canCheck = useCan("org_agent:dry_run") && seatId !== null;
  const check = useDryRun(seatId, proposal.capability, checking, canCheck);

  useEffect(() => {
    if (open) {
      setDrafts(Object.fromEntries(Object.entries(proposal.arguments).map(([k, v]) => [k, toText(v)])));
      setProblem(null);
      setTeach(true);
      setChecking(null);
    }
  }, [open, proposal]);

  function edited(): Record<string, unknown> | null {
    const args: Record<string, unknown> = {};
    for (const [key, original] of Object.entries(proposal.arguments)) {
      const parsed = fromText(drafts[key] ?? "", original);
      if (parsed.ok === false) {
        setProblem(`${label(key)}: ${parsed.problem}`);
        return null;
      }
      args[key] = parsed.value;
    }
    setProblem(null);
    return args;
  }

  function submit(e: FormEvent): void {
    e.preventDefault();
    const args = edited();
    if (args) onCorrect(args, teachable ? teach : undefined);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-full max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <DialogHeader>
          <DialogTitle>Correct version {proposal.version}</DialogTitle>
          <DialogDescription>Your changes become a new version, and it runs as you.</DialogDescription>
        </DialogHeader>
        {Object.entries(proposal.arguments).map(([key, original]) => {
          const id = `${baseId}-${key}`;
          const multiline = typeof original === "object" && original !== null
            || (typeof original === "string" && original.includes("\n"));
          return (
            <div key={key} className="space-y-1">
              <Label htmlFor={id}>{label(key)}</Label>
              {multiline ? (
                <Textarea id={id} rows={4} value={drafts[key] ?? ""} className="font-mono text-xs"
                  onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })} />
              ) : (
                <Input id={id} value={drafts[key] ?? ""} inputMode={typeof original === "number" ? "decimal" : undefined}
                  onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })} />
              )}
            </div>
          );
        })}
        {problem && <p role="alert" className="text-sm text-negative">{problem}</p>}
        {canCheck && (
          <div className="space-y-1">
            <Button type="button" size="sm" variant="outline" onClick={() => setChecking(edited())}>
              Would the agent be allowed this?
            </Button>
            {checking && check.isPending && <p className="text-xs text-muted">Checking…</p>}
            {checking && check.error && <Refusal error={check.error} />}
            {checking && check.data && <p role="status" className="text-sm">{verdictWords(check.data)}</p>}
          </div>
        )}
        {teachable && (
          <div className="flex items-center gap-2">
            <Checkbox id={`${baseId}-teach`} checked={teach} onChange={(e) => setTeach(e.target.checked)} />
            <Label htmlFor={`${baseId}-teach`}>Teach the agent this</Label>
          </div>
        )}
        <Refusal error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={pending}>Save as a new version and run it</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

type Parsed = { ok: true; value: unknown } | { ok: false; problem: string };

function fromText(text: string, original: unknown): Parsed {
  if (typeof original === "number") {
    const n = Number(text.trim());
    return text.trim() !== "" && Number.isFinite(n) ? { ok: true, value: n } : { ok: false, problem: "a number" };
  }
  if (typeof original === "boolean") {
    const t = text.trim().toLowerCase();
    return t === "true" || t === "false" ? { ok: true, value: t === "true" } : { ok: false, problem: "true or false" };
  }
  if (typeof original === "object" && original !== null) {
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch {
      return { ok: false, problem: "not valid JSON" };
    }
  }
  if (original === null && text.trim() === "") return { ok: true, value: null };
  return { ok: true, value: text };
}

interface CorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: Proposal;
  /** `teach` is set only when the proposal is teachable. */
  onCorrect: (args: Record<string, unknown>, teach?: boolean) => void;
  pending?: boolean;
  error?: unknown;
  /** The agent seat that proposed it, for the dry run; null for none. */
  seatId?: string | null;
  /** Show "Teach the agent this": an agent's proposal of a capability that learns. */
  teachable?: boolean;
}
