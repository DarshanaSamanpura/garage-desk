// How work moves between seats: the map, one case, the bottlenecks, and spend.
//
// DERIVED FROM AGENT.md §3, §12 (managers watch the work) and
// VIRTUAL-EMPLOYEES-FRONTEND.md §4. Each covers the caller's part of the chart.
// Keys under ["process", …] or ["org", …], ending in the token.

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest, isApiError } from "../../lib/api";
import { useAuth } from "../../store/auth";
import type { BudgetPeriod, Spend } from "../../types/org";
import type { Bottlenecks, Case, ProcessMap } from "../../types/process";

const retry = (count: number, err: Error): boolean => !isApiError(err) && count < 2;

export function useProcessMap(): UseQueryResult<ProcessMap> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: ["process", "map", token], enabled: !!token, retry,
    queryFn: () => apiRequest<ProcessMap>("/api/process/map", {}, token) });
}

export function useBottlenecks(enabled = true): UseQueryResult<Bottlenecks> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: ["process", "bottlenecks", token], enabled: enabled && !!token, retry,
    queryFn: () => apiRequest<Bottlenecks>("/api/process/bottlenecks", {}, token) });
}

export function useCase(caseRef: string): UseQueryResult<Case> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: ["process", "case", caseRef, token], enabled: !!token && !!caseRef, retry,
    queryFn: () => apiRequest<Case>(`/api/process/cases/${encodeURIComponent(caseRef)}`, {}, token) });
}

export function useSpend(period: BudgetPeriod): UseQueryResult<Spend> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: ["org", "spend", period, token], enabled: !!token, retry,
    queryFn: () => apiRequest<Spend>(`/api/org/spend?period=${period}`, {}, token) });
}

/** "100+" past the count's limit; "—" when a pile could not be counted, never 0. */
export function waitingWords(waiting: number | null, more: boolean): string {
  if (waiting === null) return "—";
  return more ? `${waiting}+` : String(waiting);
}
