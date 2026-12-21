// The shared plumbing for Garage Desk's operational screens: one query-key root,
// ["garage", …] ending in the token, and a write that refreshes it. Each write is
// one call to one service capability (AGENT.md §8, Decision 79); the server holds
// the rule and the permission, and a refusal arrives as an ApiError for <Refusal>.

import { useEffect, useState } from "react";
import {
  keepPreviousData, useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult,
} from "@tanstack/react-query";
import { apiRequest, isApiError } from "./api";
import { useEveryPage, type WholeList } from "./everyPage";
import { usePagedList, type ListParams, type PagedList } from "./paging";
import { useAuth } from "../store/auth";

export const GARAGE_KEY = ["garage"] as const;

/**
 * GET `path` (null: not yet) under ["garage", …key, token]. A `search` keeps the
 * previous results on screen while the next ones load, so a list being typed
 * into does not empty under the pointer; records by id never do.
 */
export function useGarageQuery<T>(key: readonly unknown[], path: string | null, search = false): UseQueryResult<T> {
  const token = useAuth((s) => s.token);
  return useQuery({
    queryKey: [...GARAGE_KEY, ...key, token],
    queryFn: () => apiRequest<T>(path ?? "", {}, token),
    enabled: !!token && path !== null,
    placeholderData: search ? keepPreviousData : undefined,
    retry: (count: number, err: Error) => !isApiError(err) && count < 2,
  });
}

/**
 * A write: `request(vars)` gives the path and body. Garage records, the inbox
 * (an agent may react) and the process views all refresh after it.
 */
export function useGarageWrite<TVars, TData = unknown>(
  request: (vars: TVars) => { path: string; method?: string; body?: unknown },
): UseMutationResult<TData, Error, TVars> {
  const token = useAuth((s) => s.token);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: TVars) => {
      if (!token) return Promise.reject(new Error("signed out"));
      const { path, method = "POST", body } = request(vars);
      return apiRequest<TData>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, token);
    },
    onSuccess: async () => {
      await Promise.all([GARAGE_KEY, ["inbox"], ["process"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}

export const enc = encodeURIComponent;

/**
 * A Garage Desk list a person reads: a page at a time, with <LoadMore list={x.list}>
 * at its end (rule F12, Decision 95). `data` is every item loaded so far, `[]`
 * until the first page. A `search` keeps the last results on screen while the next
 * ones load, as `useGarageQuery` does. `path` null: not yet.
 */
export interface GarageList<T> {
  data: T[];
  isPending: boolean;
  error: Error | null;
  list: PagedList<T>;
}

export function useGarageList<T>(key: readonly unknown[], path: string | null, params: ListParams = {},
                                  search = false): GarageList<T> {
  const list = usePagedList<T>([...GARAGE_KEY, ...key], path ?? "", params, { enabled: path !== null });
  const [last, setLast] = useState<T[] | null>(null);
  const { items, query } = list;
  const loaded = query.isSuccess ? query.data : undefined;  // changes once per arrival, unlike `items`
  useEffect(() => { if (search && loaded) setLast(loaded.pages.flatMap((p) => p.items)); }, [search, loaded]);
  const waiting = search && query.isPending && last !== null;
  return { data: waiting ? last : items, isPending: query.isPending && !waiting, error: query.error, list };
}

/**
 * A whole Garage Desk list, page after page, for a total, a count, a picker or a
 * lookup by id — never for a list a person reads (`useGarageList`). A `search`
 * keeps the last results while the next ones load, so a picker being typed into
 * does not empty under the pointer. `path` null: not yet.
 */
export function useGarageWhole<T>(key: readonly unknown[], path: string | null,
                                   params: ListParams = {}, search = false): WholeList<T> {
  const whole = useEveryPage<T>([...GARAGE_KEY, ...key, "whole"], path ?? "", params, { enabled: path !== null });
  const [last, setLast] = useState<T[] | undefined>(undefined);
  useEffect(() => { if (search && whole.data) setLast(whole.data); }, [search, whole.data]);
  const waiting = search && whole.data === undefined && last !== undefined && !whole.error;
  return waiting ? { data: last, isPending: false, error: null } : whole;
}
