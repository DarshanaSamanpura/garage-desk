import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { entitlements, fakeServer, json, page, renderApp, signIn } from "./server";
import { useAuth } from "../../src/store/auth";

vi.mock("../../src/lib/sse", () => ({ streamChat: () => ({ cancel: vi.fn() }) }));

beforeEach(signIn);
afterEach(() => vi.restoreAllMocks());

describe("people", () => {
  const KUMARI = { id: "u2", kind: "human", email: "kumari@nissan.example", title: null, owner_id: null, groups: ["advisors"] };
  const KAMAL = { id: "u3", kind: "human", email: "kamal@nissan.example", title: null, owner_id: null, groups: ["mechanics"] };
  const STORE = { id: "pos-9", kind: "position", email: null, title: "Storekeeper — Jaffna", owner_id: null, groups: [] };

  it("lists everyone a page at a time with the total, without typing anything (F12)", async () => {
    const calls = fakeServer({
      "GET /api/admin/principals": (_: unknown, url: string) =>
        url.includes("cursor=c2") ? page([STORE], null, 3) : page([KUMARI, KAMAL], "c2", 3),
    }, ["authz_principal:list", "authz_principal:read"]);
    renderApp("/admin/people");
    expect(await screen.findByText("kumari@nissan.example")).toBeInTheDocument();
    expect(screen.getByText("3 people and positions")).toBeInTheDocument();
    expect(screen.getByText("Showing 2 of 3 people and positions")).toBeInTheDocument();
    expect(screen.queryByText("Storekeeper — Jaffna")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: /Storekeeper — Jaffna/ })).toHaveAttribute("href", "/admin/people/pos-9");
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(calls.filter((c) => c.path === "/api/admin/principals").map((c) => c.url))
      .toEqual(["/api/admin/principals", "/api/admin/principals?cursor=c2"]);
  });

  it("narrows by email or title, starting again from the first page", async () => {
    const calls = fakeServer({
      "GET /api/admin/principals": page([KUMARI, KAMAL], "c2", 3),
      "GET /api/admin/principals?q=advisor": [
        { id: "u7", kind: "human", email: "advisor.colombo@nissan.example", title: null, owner_id: null, groups: [] },
        { id: "pos-3", kind: "position", email: null, title: "Service Advisor — Colombo 1", owner_id: null, groups: ["Service advisors"] }],
    }, ["authz_principal:list", "authz_principal:read"]);
    renderApp("/admin/people");
    expect(await screen.findByText("kumari@nissan.example")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Search people and positions"), "advisor");
    expect(await screen.findByText("advisor.colombo@nissan.example")).toBeInTheDocument();
    expect(screen.getByText("2 matches")).toBeInTheDocument();
    expect(screen.queryByText("kumari@nissan.example")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(screen.getByText("Service advisors")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Service Advisor — Colombo 1/ })).toHaveAttribute("href", "/admin/people/pos-3");
    expect(calls.some((c) => c.url === "/api/admin/principals?q=advisor")).toBe(true);
  });

  it("shows a position's groups and its own restriction, and a lift refusal verbatim", async () => {
    const reason = "cannot lift a restriction on customer: you are restricted on customer yourself";
    fakeServer({
      "GET /api/admin/principals/pos-3": { id: "pos-3", kind: "position", email: null, title: "Service Advisor — Colombo 1",
        owner_id: null, groups: [{ id: "g-adv", name: "Service advisors" }],
        restrictions: [{ id: "r9", resource: "customer", denied_columns: [], row_predicate: { field: "garage", op: "eq", value: "colombo" } }] },
      "DELETE /api/admin/restrictions/r9": () => json({ detail: reason }, 403),
    }, ["authz_principal:list", "authz_principal:read", "authz_group:read", "authz_restriction:delete"]);
    const { container } = renderApp("/admin/people/pos-3");
    expect(await screen.findByRole("link", { name: "Service advisors" })).toHaveAttribute("href", "/admin/groups/g-adv");
    expect(screen.getByText("garage is colombo")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: "Lift the restriction on Customer" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });
});

describe("invitations", () => {
  const INVITES = [
    { id: "i1", email: "store.jaffna@nissan.example", expires_at: "2099-01-01T00:00:00Z", accepted_at: null, revoked_at: null },
    { id: "i2", email: "advisor.colombo@nissan.example", expires_at: "2099-01-01T00:00:00Z", accepted_at: "2026-10-10T00:00:00Z", revoked_at: null },
  ];

  it("invites by email and withdraws only an open invitation", async () => {
    const calls = fakeServer({
      "GET /api/admin/invitations": INVITES,
      "POST /api/admin/invitations": (body: unknown) => ({ ...INVITES[0], id: "i3", email: (body as { email: string }).email }),
      "DELETE /api/admin/invitations/i1": () => json(null, 204),
    }, ["authz_invitation:list", "authz_invitation:create", "authz_invitation:revoke"]);
    const { container } = renderApp("/admin/invitations");
    expect(await screen.findByText("Joined")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw the invitation to advisor.colombo@nissan.example" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.type(screen.getByLabelText("Email address"), "mech.kandy@nissan.example");
    await userEvent.click(screen.getByRole("button", { name: "Invite" }));
    expect(await screen.findByText("Invited mech.kandy@nissan.example.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Withdraw the invitation to store.jaffna@nissan.example" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/admin/invitations/i1")).toBe(true));
  });

  it("shows a refused invitation in the server's words", async () => {
    fakeServer({ "GET /api/admin/invitations": [],
      "POST /api/admin/invitations": () => json({ detail: "x@y.example already belongs to a company" }, 409) },
    ["authz_invitation:list", "authz_invitation:create"]);
    renderApp("/admin/invitations");
    await userEvent.type(await screen.findByLabelText("Email address"), "x@y.example");
    await userEvent.click(screen.getByRole("button", { name: "Invite" }));
    expect(await screen.findByText("x@y.example already belongs to a company")).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveValue("x@y.example");
  });
});

describe("my access", () => {
  it("says what the seat may do and see, per kind of record, administration apart", async () => {
    fakeServer({
      "GET /api/me/seats": { seats: [{ id: "seat-1", title: "Mechanic — Colombo 1" }], chosen: null },
      "GET /api/me/entitlements": entitlements(["job:read", "job:record_work", "estimate:read", "authz_group:list"], {
        denied_columns: { estimate: ["amount", "discount_pct"] },
        row_filters: { job: { all_of: [{ field: "garage", op: "eq", value: "colombo" }], any_of: [] } },
      }),
    });
    const { container } = renderApp("/me/access");
    expect(await screen.findByText(/What you can do and see comes from that position/)).toBeInTheDocument();
    expect(screen.getByText("read, record work.")).toBeInTheDocument();
    expect(screen.getByText(/Hidden from you: amount, discount_pct/)).toBeInTheDocument();
    expect(screen.getByText(/Only where garage is colombo/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Administration/ })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("joining by invitation", () => {
  it("offers a verification link to someone who belongs to no company", async () => {
    const calls = fakeServer({
      "GET /api/me/seats": { seats: [], chosen: null },
      "GET /api/me/entitlements": entitlements([], { tenant_id: null, seat_id: null }),
      "POST /api/me/verify-email": { sent_to: "new@nissan.example" },
    });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Email me a link" }));
    expect(await screen.findByText(/Sent to new@nissan.example/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST" && c.path === "/api/me/verify-email")).toBe(true);
  });

  it("confirms on a click, not on opening the link, then joins", async () => {
    const calls = fakeServer({
      "POST /api/verify-email": { user_id: "u1", email: "new@nissan.example" },
      "POST /api/me/invitation": { tenant_id: "t1" },
    });
    const { container } = renderApp("/verify-email?token=abc123");
    const confirm = await screen.findByRole("button", { name: "Confirm my email" });
    expect(calls.some((c) => c.path === "/api/verify-email")).toBe(false);
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(confirm);
    expect(calls.find((c) => c.path === "/api/verify-email")?.body).toEqual({ token: "abc123" });
    await userEvent.click(await screen.findByRole("button", { name: "Join the company that invited me" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/me/invitation")).toBe(true));
  });

  it("shows a used or expired link's reason in the server's words", async () => {
    useAuth.setState({ token: null, userId: null, email: null });
    fakeServer({ "POST /api/verify-email": () => json({ detail: "this link is unknown, used or expired" }, 400) });
    renderApp("/verify-email?token=old");
    await userEvent.click(await screen.findByRole("button", { name: "Confirm my email" }));
    expect(await screen.findByText("this link is unknown, used or expired")).toBeInTheDocument();
  });
});
