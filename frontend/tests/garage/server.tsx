// A fake backend for Garage Desk screen tests: answers fetch by "METHOD /path"
// (query string ignored unless the key carries one; when it does, its parameters
// match in any order, and a page's `limit` is ignored) and records every call.
// Mocks the network, never the hooks (frontend/CLAUDE.md → Testing).

import { vi } from "vitest";
import { configure, render, type RenderResult } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "../../src/App";
import { useAuth } from "../../src/store/auth";
import type { Entitlements } from "../../src/types/authz";

// A screen arrives after several requests in turn (health, seats, entitlements,
// then the page's own): under a full parallel run the first lookup can need
// more than Testing Library's 1 s default.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no <dialog> modality: open and close it as a browser would (as the
// Dialog component's own test does), so screens' dialogs work in these tests.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

export type Answer =unknown | ((body: unknown, url: string) => Response | unknown);

export interface Call {
  method: string;
  path: string;
  url: string;
  body: unknown;
}

export const HEALTH = {
  status: "ok", agent: "Garage Desk", hostname: "x", version: "0.1.0", languages: ["en"],
  fabric_strategy: "per-user",
};

export function entitlements(capabilities: string[], extra: Partial<Entitlements> = {}): Entitlements {
  return {
    principal_id: "p1", kind: "human", acting_for: "p1", seat_id: "seat-1", tenant_id: "t1",
    capabilities, denied_columns: {}, row_filters: {}, ...extra,
  };
}

/** Cradle's paged list endpoints (CRADLE-DECISIONS.md #78): an array answered for one
 * of these goes out as the single page Cradle would send — `{items, next_cursor: null, total}`.
 * A test that needs several pages answers with the pages themselves. */
const PAGED = /^\/api\/(admin\/(principals|groups|invitations|capabilities|events|tools)|org\/(agents|templates|people)|org\/agents\/[^/]+\/schedules|inbox)$/;

/** Garage Desk's own lists, paged the same way (Decision 95). */
const GARAGE_PAGED = /^\/api\/(customers|bookings|jobs|invoices|cashups|suppliers|stock|part-requests|purchase-orders|supplier-bills|bill-documents|messages|labour|labour-rates)$/;

/** "METHOD /path?b=2&a=1&limit=50" as "METHOD /path?a=1&b=2": order and `limit` don't matter. */
function normal(key: string): string {
  const [head, query] = key.split("?");
  if (query === undefined) return key;
  const params = new URLSearchParams(query);
  params.delete("limit");
  params.sort();
  const rest = params.toString();
  return rest ? `${head}?${rest}` : head;
}

export function page<T>(items: T[], next_cursor: string | null = null, total?: number): unknown {
  return { items, next_cursor, total: total ?? items.length };
}

export function json(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json" },
  });
}

/** Install the fake; `routes` win over the defaults (health, seats, entitlements, inbox). */
export function fakeServer(routes: Record<string, Answer>, capabilities: string[] = []): Call[] {
  const calls: Call[] = [];
  const table: Record<string, Answer> = {
    "GET /api/health": HEALTH,
    "GET /api/me/seats": { seats: [{ id: "seat-1", title: "System Administrator" }], chosen: null },
    "GET /api/me/entitlements": entitlements(capabilities),
    "GET /api/inbox": [],
    "GET /api/org/agents": [],
    ...routes,
  };
  const byQuery = new Map(Object.entries(table).map(([key, answer]) => [normal(key), answer]));
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    const path = url.split("?")[0];
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, path, url, body });
    const answer = table[`${method} ${url}`] ?? byQuery.get(normal(`${method} ${url}`)) ?? table[`${method} ${path}`];
    if (answer === undefined) return json({ detail: `no fake for ${method} ${url}` }, 500);
    const value = typeof answer === "function" ? await answer(body, url) : answer; // a function may answer later
    if (value instanceof Response) return value;
    return json(Array.isArray(value) && (PAGED.test(path) || GARAGE_PAGED.test(path)) ? page(value) : value);
  }) as typeof fetch;
  return calls;
}

export function signIn(): void {
  useAuth.setState({ token: "tok", userId: "u1", email: "admin@nissan.example" });
}

export function renderApp(path: string): RenderResult & { client: QueryClient } {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}
