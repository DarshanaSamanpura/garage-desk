import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { fakeServer, renderApp, signIn, page } from "./server";
import { useUi } from "../../src/store/ui";
import { useAuth } from "../../src/store/auth";

const stream = vi.hoisted(() => vi.fn());
vi.mock("../../src/lib/sse", () => ({ streamChat: stream }));

beforeEach(() => {
  signIn();
  useUi.setState({ assistantOpen: false, menuOpen: false });
  stream.mockReset();
  stream.mockReturnValue({ cancel: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe("the app shell", () => {
  it("shows Access entries only for the capabilities behind them", async () => {
    fakeServer({}, ["authz_group:list"]);
    renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    await within(nav).findByRole("link", { name: "Groups" });
    expect(within(nav).queryByRole("link", { name: "People" })).not.toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Invitations" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "My access" })).toBeInTheDocument();
  });

  it("hides the Access section entirely without its capabilities", async () => {
    fakeServer({}, []);
    renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    await screen.findByText(/Acting as/);
    expect(within(nav).queryByText("Access")).not.toBeInTheDocument();
  });

  it("switches the seat through POST /api/me/seat and takes the new token", async () => {
    const calls = fakeServer({
      "GET /api/me/seats": { seats: [{ id: "seat-1", title: "Garage Manager — Colombo" },
        { id: "seat-2", title: "Finance Officer" }], chosen: "seat-1" },
      "POST /api/me/seat": { seat_id: "seat-2", token: "tok-2" },
    });
    renderApp("/");
    const picker = await screen.findByLabelText("Acting as");
    await userEvent.selectOptions(picker, "seat-2");
    await waitFor(() => expect(useAuth.getState().token).toBe("tok-2"));
    expect(calls.find((c) => c.path === "/api/me/seat")?.body).toEqual({ seat_id: "seat-2" });
  });

  it("counts what waits in the inbox for a seat that may list it", async () => {
    fakeServer({ "GET /api/inbox": [{ id: "i1" }, { id: "i2" }, { id: "i3" }] }, ["inbox:list"]);
    renderApp("/");
    expect(await screen.findByRole("link", { name: "Inbox, 3 waiting" })).toHaveAttribute("href", "/inbox");
  });

  it("counts every waiting request, not just the first page's (F12)", async () => {
    fakeServer({ "GET /api/inbox": page([{ id: "i1" }, { id: "i2" }], "c2", 57) }, ["inbox:list"]);
    renderApp("/");
    expect(await screen.findByRole("link", { name: "Inbox, 57 waiting" })).toBeInTheDocument();
  });

  it("searches customers by name, phone or plate once typing pauses", async () => {
    const calls = fakeServer({
      "GET /api/customers?q=CAB": [{ id: "c1", garage: "colombo", name: "Nimal Perera", phone: "0771234567" }],
    }, ["customer:list"]);
    renderApp("/");
    await userEvent.type(await screen.findByLabelText(/Search customers/), "CAB");
    const link = await screen.findByRole("link", { name: /Nimal Perera/ });
    expect(link).toHaveAttribute("href", "/customers/c1");
    expect(calls.filter((c) => c.path === "/api/customers")).toHaveLength(1);
  });

  it("offers no search to a seat that cannot list customers", async () => {
    fakeServer({}, []);
    renderApp("/");
    await screen.findByText(/Acting as/);
    expect(screen.queryByLabelText(/Search customers/)).not.toBeInTheDocument();
  });

  it("talks to the person's own assistant in the side panel", async () => {
    fakeServer({ "GET /api/org/agents": [
      { id: "a-parts", title: "Parts — Colombo", reports_to: "seat-9", layer: "business" },
      { id: "a-mine", title: "Kumari's assistant", reports_to: "seat-1", layer: "business" },
    ] });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: /Assistant/ }));
    const panel = await screen.findByRole("complementary", { name: "Assistant" });
    expect(await within(panel).findByRole("option", { name: "Kumari's assistant" })).toBeInTheDocument();
    expect(within(panel).getByLabelText("Talk to")).toHaveValue("a-mine");
    await userEvent.type(within(panel).getByLabelText("Message to the assistant"), "Any cars waiting on parts?");
    await userEvent.click(within(panel).getByRole("button", { name: "Send" }));
    expect(stream).toHaveBeenCalledWith("tok", "Any cars waiting on parts?", expect.any(Object), { agentSeatId: "a-mine" });
  });

  it("opens the assistant where scrollIntoView returns a Promise, as in current browsers", async () => {
    Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve()) as unknown as Element["scrollIntoView"];
    try {
      fakeServer({ "GET /api/org/agents": [{ id: "a-mine", title: "Kumari's assistant", reports_to: "seat-1", layer: "business" }] });
      renderApp("/");
      await userEvent.click(await screen.findByRole("button", { name: /Assistant/ }));
      const panel = await screen.findByRole("complementary", { name: "Assistant" });
      expect(within(panel).getByLabelText("Message to the assistant")).toBeInTheDocument();
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it("waits for the agents before taking a message, so nothing is sent to the wrong place", async () => {
    let answer: (agents: unknown) => void = () => undefined;
    const later = new Promise((resolve) => { answer = resolve; });
    fakeServer({ "GET /api/org/agents": () => later });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: /Assistant/ }));
    const panel = await screen.findByRole("complementary", { name: "Assistant" });
    expect(within(panel).getByRole("status", { name: "Loading your agents" })).toBeInTheDocument();
    expect(within(panel).queryByLabelText("Message to the assistant")).not.toBeInTheDocument();
    answer([{ id: "a-mine", title: "Kumari's assistant", reports_to: "seat-1", layer: "business" }]);
    expect(await within(panel).findByLabelText("Message to the assistant")).toBeInTheDocument();
    expect(within(panel).getByLabelText("Talk to")).toHaveValue("a-mine");
  });

  it("falls back to the person's own notes, which cannot act", async () => {
    fakeServer({});
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: /Assistant/ }));
    const panel = await screen.findByRole("complementary", { name: "Assistant" });
    await within(panel).findByText(/cannot act/);
    await userEvent.type(within(panel).getByLabelText("Message to the assistant"), "note this");
    await userEvent.click(within(panel).getByRole("button", { name: "Send" }));
    expect(stream).toHaveBeenCalledWith("tok", "note this", expect.any(Object), undefined);
  });

  it("shows an agent's refusal inside the conversation", async () => {
    stream.mockImplementation((_t: string, _c: string, handlers: { onError: (m: string) => void }) => {
      handlers.onError("you may not talk to this agent");
      return { cancel: vi.fn() };
    });
    fakeServer({});
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: /Assistant/ }));
    await userEvent.type(await screen.findByLabelText("Message to the assistant"), "hi");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("you may not talk to this agent");
  });

  it("signs out from the account menu", async () => {
    fakeServer({});
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Your account" }));
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(useAuth.getState().token).toBeNull();
  });

  it("passes axe with the assistant open", async () => {
    useUi.setState({ assistantOpen: true });
    fakeServer({}, ["authz_group:list", "inbox:list", "customer:list"]);
    const { container } = renderApp("/");
    await screen.findByRole("complementary", { name: "Assistant" });
    await screen.findByRole("link", { name: "Groups" });
    expect(await axe(container)).toHaveNoViolations();
  });
});
