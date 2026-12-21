// The organization chart: positions, holders and templates.
//
// DERIVED FROM AGENT.md §3 → Organization and agents, §10 → Change policy, and
// VIRTUAL-EMPLOYEES-FRONTEND.md §4–§5. Query keys under ["org", …] ending in the
// token; every change to the chart is a useAccessMutation — moving or appointing
// can change what someone, the caller included, may do (F6, rule 8).

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useAccessMutation } from "../../lib/access";
import { apiRequest, isApiError } from "../../lib/api";
import { useEveryPage, type WholeList } from "../../lib/everyPage";
import { useAuth } from "../../store/auth";
import type { Position, PositionChange, Template, TemplateImport, TemplateSummary } from "../../types/org";

export const ORG_KEY = ["org"] as const;
const REFRESH = { invalidate: [ORG_KEY, ["inbox"]] };
const enc = encodeURIComponent;
const retry = (count: number, err: Error): boolean => !isApiError(err) && count < 2;

export function useChart(enabled = true): UseQueryResult<Position[]> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "chart", token], enabled: enabled && !!token, retry,
    queryFn: () => apiRequest<Position[]>("/api/org/chart", {}, token) });
}

/** Every chart template, for the Import dialog's picker (a lookup, rule F12). */
export function useTemplates(enabled: boolean): WholeList<TemplateSummary> {
  return useEveryPage<TemplateSummary>([...ORG_KEY, "templates"], "/api/org/templates", {}, { enabled });
}

export function useTemplate(key: string | null): UseQueryResult<Template> {
  const token = useAuth((s) => s.token);
  return useQuery({ queryKey: [...ORG_KEY, "template", key, token], enabled: !!key && !!token, retry,
    queryFn: () => apiRequest<Template>(`/api/org/templates/${enc(key ?? "")}`, {}, token) });
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const useCreatePosition = () =>
  useAccessMutation((v: { title: string; reports_to: string }, token) =>
    apiRequest<PositionChange>("/api/org/positions", post(v), token), REFRESH);

/** Rename and/or move: send only what changed. */
export const useUpdatePosition = (id: string) =>
  useAccessMutation((v: { title?: string; reports_to?: string }, token) =>
    apiRequest<PositionChange>(`/api/org/positions/${enc(id)}`, { method: "PATCH", body: JSON.stringify(v) }, token), REFRESH);

export const useRetirePosition = (id: string) =>
  useAccessMutation((_: void, token) =>
    apiRequest<void>(`/api/org/positions/${enc(id)}`, { method: "DELETE" }, token), REFRESH);

export const useAppoint = (positionId: string) =>
  useAccessMutation((holderId: string, token) =>
    apiRequest<unknown>(`/api/org/positions/${enc(positionId)}/holders/${enc(holderId)}`, { method: "PUT" }, token), REFRESH);

export const useEndHolding = (positionId: string) =>
  useAccessMutation((holderId: string, token) =>
    apiRequest<void>(`/api/org/positions/${enc(positionId)}/holders/${enc(holderId)}`, { method: "DELETE" }, token), REFRESH);

export const useImportTemplate = () =>
  useAccessMutation((v: { key: string; attach_to: string }, token) =>
    apiRequest<TemplateImport>(`/api/org/templates/${enc(v.key)}/import`, post({ attach_to: v.attach_to }), token), REFRESH);
