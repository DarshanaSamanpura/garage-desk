// "Would this be allowed?" — the dry run of an agent's call (CRADLE-DECISIONS.md #94).
//
// DERIVED FROM AGENT.md §8 (Decision 102): the approval screen says why a request is
// asking, and Correct… checks an edited version. The dry run writes nothing, so it is a
// query, not a mutation; for people only (org_agent:dry_run), never an agent tool.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest, isApiError } from "./api";
import { useAuth } from "../store/auth";
import type { DryRunReason, DryRunVerdict } from "../types/org";

export function useDryRun(seatId: string | null, capability: string, args: Record<string, unknown> | null,
  enabled = true): UseQueryResult<DryRunVerdict> {
  const token = useAuth((s) => s.token);
  return useQuery({
    queryKey: ["org", "dry-run", seatId, capability, args, token],
    enabled: enabled && !!token && !!seatId && args !== null,
    retry: (count, err) => !isApiError(err) && count < 2,
    queryFn: () => apiRequest<DryRunVerdict>(`/api/org/agents/${encodeURIComponent(seatId ?? "")}/dry-run`,
      { method: "POST", body: JSON.stringify({ capability, arguments: args }) }, token),
  });
}

/** The verdict as one sentence a person reads: what would happen, and why. */
export function verdictWords(v: DryRunVerdict): string {
  const why = reasonWords(v.reason);
  const who = v.approver ? ` It would ask ${v.approver.title}${v.approver.holder ? ` (${v.approver.holder})` : ""}.` : "";
  switch (v.verdict) {
    case "allowed":
      return v.reason?.kind === "rule"
        ? `It would go ahead without asking, under the rule: ${v.reason.rule?.description ?? v.reason.detail}`
        : "It would go ahead on its own.";
    case "needs_approval":
      return `A person decides. ${why}${who}`;
    case "stopped":
      return `It would not run: the agent is stopped. ${why}`;
    default:
      return `It would be refused. ${why}`;
  }
}

function reasonWords(r: DryRunReason | null): string {
  if (!r) return "";
  switch (r.kind) {
    case "risk":
      if (r.risk === "irreversible") return "It can't be undone, so a person always decides.";
      return r.risk?.startsWith("external")
        ? "It reaches outside Garage Desk, to a customer or supplier, so a person confirms it."
        : r.detail;
    case "limit":
      return `Beyond its limit: ${r.limit?.description ?? r.detail}`;
    case "budget":
      return r.budget ? `Its ${r.budget.metric} budget for the ${r.budget.period} (${r.budget.cap}) is used up.` : r.detail;
    case "not_delegated":
      return "It hasn't been given this.";
    default:
      return r.detail;
  }
}
