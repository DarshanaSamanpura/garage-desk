// What the shell reads: customers for the search box and the agent seats a
// person may talk to. DERIVED FROM AGENT.md §8 (top bar) and §5 (customer:list).

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api";
import { useDebounced } from "../../lib/debounce";
import { useEveryPage, type WholeList } from "../../lib/everyPage";
import { pagePath, usePagedList, type Page, type PagedList } from "../../lib/paging";
import { useAuth } from "../../store/auth";
import type { AgentSeat } from "../../types/org";

/** `GET /api/customers?q=` item. Contact fields are absent where a restriction hides them. */
export interface CustomerHit {
  id: string;
  garage: string;
  name: string;
  phone?: string | null;
  email?: string | null;
}

/** The first matches for a customer by name, phone or plate — debounced, and only with
 * something typed. A quick-search box, not a list: Customers & vehicles pages through all. */
export function useCustomerSearch(query: string, enabled: boolean): UseQueryResult<CustomerHit[]> {
  const token = useAuth((s) => s.token);
  const q = useDebounced(query.trim());
  return useQuery({
    queryKey: ["customers", "search", q, token],
    queryFn: () => apiRequest<Page<CustomerHit>>(pagePath("/api/customers", { q }), {}, token),
    select: (page) => page.items,
    enabled: enabled && !!token && q.length > 0,
  });
}

/** The agent seats beneath the person's seat, a page at a time — My agents (rule F12). */
export function useMyAgents(): PagedList<AgentSeat> {
  return usePagedList<AgentSeat>(["org", "agents"], "/api/org/agents");
}

/** Every agent seat beneath the person's seat — for the assistant's picker and finding one by id. */
export function useAllMyAgents(): WholeList<AgentSeat> {
  return useEveryPage<AgentSeat>(["org", "agents", "all"], "/api/org/agents");
}
