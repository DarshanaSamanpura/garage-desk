// Agent seats: the agents beneath a person's seat, and everything their page changes.
//
// DERIVED FROM AGENT.md §3 → Organization and agents, §10 → Change policy, and
// VIRTUAL-EMPLOYEES-FRONTEND.md §4–§5. Keys under ["org", …] ending in the token.
// Every write can change what an agent may do, so each is a useAccessMutation
// (F6, rule 8). Setup proposals go only through lib/setup.ts (F9).

import { useMemo } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useAccessMutation } from "../../lib/access";
import { apiRequest, isApiError } from "../../lib/api";
import { useCan } from "../../lib/entitlements";
import { useEveryPage } from "../../lib/everyPage";
import { usePagedList, type PagedList } from "../../lib/paging";
import { useAuth } from "../../store/auth";
import type { CapabilitySummary } from "../../types/authz";
import { plainDescription } from "../Access/words";
import type {
  AgentCorrection, AgentLayer, AgentRun, AgentSeatActivity, AgentSeatBriefing, AgentSeatCreated, AgentSeatDetail, BudgetPeriod,
  ComputeAtCap, MovePreview, MoveResult, PreauthorizedBody,
} from "../../types/org";

const ORG_KEY = ["org"] as const;
const REFRESH = { invalidate: [ORG_KEY] };
const enc = encodeURIComponent;
const retry = (count: number, err: Error): boolean => !isApiError(err) && count < 2;
const body = (method: string, value?: unknown): RequestInit =>
  ({ method, body: value === undefined ? undefined : JSON.stringify(value) });
const seatPath = (id: string): string => `/api/org/agents/${enc(id)}`;
const capPath = (id: string, key: string): string => `${seatPath(id)}/delegations/${enc(key)}`;

export function useAgentSeat(id: string): UseQueryResult<AgentSeatDetail> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "agent", id, token], enabled: !!token, retry,
    queryFn: () => apiRequest<AgentSeatDetail>(seatPath(id), {}, token) });
}

/** What the agent itself reads every turn: what it may do and what it is waiting on (Decision 100). */
export function useAgentBriefing(id: string, enabled: boolean): UseQueryResult<AgentSeatBriefing> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "briefing", id, token], enabled: !!token && enabled, retry,
    refetchOnWindowFocus: true,
    queryFn: () => apiRequest<AgentSeatBriefing>(`${seatPath(id)}/briefing`, {}, token) });
}

/** Its runs per day for the last week, by what woke it (Decision 101). */
export function useAgentActivity(id: string, enabled: boolean): UseQueryResult<AgentSeatActivity> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "activity", id, token], enabled: !!token && enabled, retry,
    queryFn: () => apiRequest<AgentSeatActivity>(`${seatPath(id)}/activity?days=7`, {}, token) });
}

/** Its runs, newest first, a page at a time. */
export function useAgentRuns(id: string, enabled: boolean): PagedList<AgentRun> {
  return usePagedList<AgentRun>([...ORG_KEY, "runs", id], `${seatPath(id)}/runs`, { limit: 10 }, { enabled });
}

/** What people corrected in its proposals, newest first (CRADLE-DECISIONS.md #96). */
export function useAgentCorrections(id: string, enabled: boolean): PagedList<AgentCorrection> {
  return usePagedList<AgentCorrection>([...ORG_KEY, "corrections", id], `${seatPath(id)}/corrections`,
    { limit: 10 }, { enabled });
}

/** What moving the seat beneath `to` would cost it — asked before confirming (C12). */
export function useMovePreview(id: string, to: string | null): UseQueryResult<MovePreview> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "move-preview", id, to, token], enabled: !!token && !!to, retry,
    queryFn: () => apiRequest<MovePreview>(`${seatPath(id)}/move-preview?reports_to=${enc(to ?? "")}`, {}, token) });
}

/**
 * Capability keys in the garage's words, from the catalog's descriptions when
 * the person may read it (`authz_capability:list`); the key itself otherwise.
 */
export function useCapabilityWords(): (key: string) => string {
  const allowed = useCan("authz_capability:list");
  // The whole catalog: a lookup, not a list a person reads (rule F12).
  const catalog = useEveryPage<CapabilitySummary>(["authz", "capabilities"], "/api/admin/capabilities", {},
                                                  { enabled: allowed });
  return useMemo(() => {
    const words = new Map((catalog.data ?? []).map((c) => [c.key, plainDescription(c.description ?? c.key)]));
    return (key: string) => words.get(key) ?? key;
  }, [catalog.data]);
}

export const useCreateAgentSeat = () =>
  useAccessMutation((v: { title: string; layer: AgentLayer }, token) =>
    apiRequest<AgentSeatCreated>("/api/org/agents", body("POST", v), token), REFRESH);

export const useSetJob = (id: string) =>
  useAccessMutation((description: string, token) =>
    apiRequest<unknown>(`${seatPath(id)}/description`, body("PUT", { description }), token), REFRESH);

export const useDelegate = (id: string) =>
  useAccessMutation((key: string, token) => apiRequest<void>(capPath(id, key), body("PUT"), token), REFRESH);

export const useRevokeDelegation = (id: string) =>
  useAccessMutation((key: string, token) => apiRequest<void>(capPath(id, key), body("DELETE"), token), REFRESH);

export const useSetLimit = (id: string) =>
  useAccessMutation((v: { capability: string; condition: string; description: string }, token) =>
    apiRequest<unknown>(`${capPath(id, v.capability)}/condition`,
      body("PUT", { condition: v.condition, description: v.description }), token), REFRESH);

export const useRemoveLimit = (id: string) =>
  useAccessMutation((capability: string, token) =>
    apiRequest<unknown>(`${capPath(id, capability)}/condition`, body("DELETE"), token), REFRESH);

export interface SubscribeVars {
  event_key: string;
  filter: string | null;
  filter_description: string | null;
  pile: string | null;
  stuck_after_hours: number | null;
}

export const useSubscribe = (id: string) =>
  useAccessMutation((v: SubscribeVars, token) =>
    apiRequest<unknown>(`${seatPath(id)}/subscriptions`, body("POST", v), token), REFRESH);

export const useUnsubscribe = (id: string) =>
  useAccessMutation((eventKey: string, token) =>
    apiRequest<unknown>(`${seatPath(id)}/subscriptions/${enc(eventKey)}`, body("DELETE"), token), REFRESH);

export const useSetBudget = (id: string) =>
  useAccessMutation((v: { metric: string; period: BudgetPeriod; cap: number | null; warn_at: number }, token) =>
    apiRequest<unknown>(`${seatPath(id)}/budgets/${enc(v.metric)}/${v.period}`,
      body("PUT", { cap: v.cap, warn_at: v.warn_at }), token), REFRESH);

export const useSetDeadline = (id: string) =>
  useAccessMutation((hours: number, token) =>
    apiRequest<unknown>(`${seatPath(id)}/deadline`, body("PUT", { hours }), token), REFRESH);

export const useMoveAgent = (id: string) =>
  useAccessMutation((reportsTo: string, token) =>
    apiRequest<MoveResult>(`${seatPath(id)}/move`, body("POST", { reports_to: reportsTo }), token), REFRESH);

export const useRetireAgent = (id: string) =>
  useAccessMutation((_: void, token) => apiRequest<void>(seatPath(id), body("DELETE"), token), REFRESH);

export const useStopAgent = (id: string) =>
  useAccessMutation((reason: string, token) =>
    apiRequest<unknown>(`${seatPath(id)}/stop`, body("POST", { reason }), token), REFRESH);

export const useResumeAgent = (id: string) =>
  useAccessMutation((_: void, token) => apiRequest<unknown>(`${seatPath(id)}/resume`, body("POST"), token), REFRESH);

/** The seat's own choice at its tokens cap; null follows the application. */
export const useSetComputeAtCap = (id: string) =>
  useAccessMutation((atCap: ComputeAtCap | null, token) =>
    apiRequest<unknown>(`${seatPath(id)}/compute-at-cap`, body("PUT", { at_cap: atCap }), token), REFRESH);

/** Withdraw a lesson: the agent stops being told it (#97). */
export const useWithdrawCorrection = (id: string) =>
  useAccessMutation((correctionId: string, token) =>
    apiRequest<unknown>(`${seatPath(id)}/corrections/${enc(correctionId)}/withdraw`, body("POST"), token), REFRESH);

/** Without asking: always, under a rule (`when` + `when_description`), or not at all (#95). */
export const useSetPreauthorized = (id: string) =>
  useAccessMutation((v: PreauthorizedBody & { capability: string }, token) =>
    apiRequest<unknown>(`${capPath(id, v.capability)}/preauthorized`,
      body("PUT", { preauthorized: v.preauthorized, when: v.when, when_description: v.when_description }), token),
  REFRESH);
