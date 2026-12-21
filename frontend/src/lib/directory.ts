// Finding people and positions — an email's start or a word of a title,
// debounced, never a pasted id (AUTHZ-FRONTEND.md rule 5). Needs
// `authz_principal:list`. A page at a time (rule F12): People browses it with no
// search at all; adding a group member searches it. Appointing to a position uses
// `usePeopleToAppoint` instead, which shows no one's groups.

import { usePagedList, type PagedList } from "./paging";
import { useDebounced } from "./debounce";
import type { PrincipalSummary } from "../types/authz";
import type { Person } from "../types/org";

/**
 * People and positions matching `query`, a page at a time, with the total.
 * With `browse`, an empty query lists everyone; without it, nothing is asked
 * until something is typed.
 */
export function usePrincipalSearch(query: string, options: { browse?: boolean } = {}): PagedList<PrincipalSummary> {
  const q = useDebounced(query.trim());
  return usePagedList<PrincipalSummary>(["authz", "principals", q], "/api/admin/principals", { q },
                                        { enabled: q.length > 0 || !!options.browse });
}

/**
 * People of your company you could appoint to a position (`org_holder:find`),
 * email and positions held, never groups — a page at a time, all of them until
 * something is typed. The server refuses a caller with no seat on the chart.
 */
export function usePeopleToAppoint(query: string): PagedList<Person> {
  const q = useDebounced(query.trim());
  return usePagedList<Person>(["org", "people", q], "/api/org/people", { q });
}
