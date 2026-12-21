import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import type { ReactElement } from "react";
import { AssistantPanel } from "../src/components/AssistantPanel";
import { ScreenProvider } from "../src/components/ScreenProvider";
import { FILLED_CLASS, useFillableForm, useScreenDescription } from "../src/lib/screen";
import { useAuth } from "../src/store/auth";

const mockFetch = vi.fn();
const encoder = new TextEncoder();

function stream(...events: unknown[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const e of [...events, { type: "complete" }]) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const FILL = {
  type: "fill",
  fill_id: "f1",
  form_id: "example_estimate",
  fields: {
    labour_hours: { value: 1.5, source: "the labour list" },
    price: { value: 120, source: "the stock list" },
  },
};

const FIELDS = [
  { name: "labour_hours", label: "Labour hours" },
  { name: "notes", label: "Notes" },
  { name: "price", label: "Price" },
];

function EstimateForm(): ReactElement {
  useScreenDescription({ page: "/estimates/12", menu: [{ label: "Estimates", path: "/estimates" }] });
  const form = useFillableForm("example_estimate", FIELDS,
    { title: "Estimate", initial: { price: 99 } });
  return (
    <form aria-label="Estimate">
      {FIELDS.map((f) => (
        <input key={f.name} aria-label={f.label} value={String(form.values[f.name] ?? "")}
          className={form.isFilled(f.name) ? FILLED_CLASS : ""}
          onChange={(e) => form.setValue(f.name, e.target.value)} />
      ))}
      <output aria-label="fill id">{form.fillId ?? ""}</output>
    </form>
  );
}

function Screen({ withForm = true }: { withForm?: boolean }): ReactElement {
  return (
    <ScreenProvider>
      {withForm && <EstimateForm />}
      <AssistantPanel defaultOpen />
    </ScreenProvider>
  );
}

async function ask(text: string): Promise<void> {
  await userEvent.type(screen.getByLabelText("Message to the assistant"), text);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
}

function sent(): { content: string; screen: Record<string, unknown> } {
  const [, init] = mockFetch.mock.calls.find(([path]) => path === "/api/chat/stream") as
    [string, RequestInit];
  return JSON.parse(String(init.body)) as { content: string; screen: Record<string, unknown> };
}

beforeEach(() => {
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  mockFetch.mockReset();
  useAuth.setState({ token: "tok", userId: "u1", email: "a@b.com" });
});

describe("the Assistant panel and a fillable form", () => {
  it("fills the open form, tints only filled fields, keeps a typed one, and Undo restores",
    async () => {
      mockFetch.mockImplementation((path: string) => Promise.resolve(
        path === "/api/chat/stream" ? stream(FILL)
          : json({ fill_id: "f1", undone_at: "2026-10-20T10:00:00Z" })));
      render(<Screen />);
      await userEvent.type(screen.getByLabelText("Notes"), "front brakes");
      await ask("Price this job");

      await waitFor(() => expect(screen.getByLabelText("Labour hours")).toHaveValue("1.5"));
      expect(screen.getByLabelText("Price")).toHaveValue("120");
      expect(screen.getByLabelText("Notes")).toHaveValue("front brakes");
      expect(screen.getByLabelText("Labour hours")).toHaveClass(FILLED_CLASS);
      expect(screen.getByLabelText("Notes")).not.toHaveClass(FILLED_CLASS);
      expect(screen.getByLabelText("fill id")).toHaveTextContent("f1");

      const note = screen.getByText(/I filled the form/).closest("div") as HTMLElement;
      expect(within(note).getByText(/Labour hours: 1.5/)).toBeInTheDocument();
      expect(within(note).getByText(/from the stock list/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Undo fill" }));
      await waitFor(() => expect(screen.getByLabelText("Price")).toHaveValue("99"));
      expect(screen.getByLabelText("Labour hours")).toHaveValue("");
      expect(screen.getByLabelText("Notes")).toHaveValue("front brakes");
      expect(screen.getByLabelText("Price")).not.toHaveClass(FILLED_CLASS);
      expect(screen.getByText(/Undone/)).toBeInTheDocument();
      expect(mockFetch).toHaveBeenCalledWith("/api/screen/fills/f1/undo",
        expect.objectContaining({ method: "POST" }));
    });

  it("sends the screen with the message: the page, the menu, the form as rendered", async () => {
    mockFetch.mockResolvedValue(stream());
    render(<Screen />);
    await userEvent.type(screen.getByLabelText("Notes"), "brakes");
    await ask("What next?");
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    expect(sent()).toEqual({
      content: "What next?",
      screen: {
        page: "/estimates/12",
        menu: [{ label: "Estimates", path: "/estimates" }],
        form: {
          id: "example_estimate",
          title: "Estimate",
          fields: [
            { name: "labour_hours", label: "Labour hours", value: null, typed_by_person: false },
            { name: "notes", label: "Notes", value: "brakes", typed_by_person: true },
            { name: "price", label: "Price", value: 99, typed_by_person: false },
          ],
        },
      },
    });
  });

  it("a field the person changes after a fill is theirs again", async () => {
    mockFetch.mockResolvedValue(stream(FILL));
    render(<Screen />);
    await ask("Price this job");
    await waitFor(() => expect(screen.getByLabelText("Price")).toHaveClass(FILLED_CLASS));
    await userEvent.type(screen.getByLabelText("Price"), "5");
    expect(screen.getByLabelText("Price")).not.toHaveClass(FILLED_CLASS);
    expect(screen.getByLabelText("Labour hours")).toHaveClass(FILLED_CLASS);
  });

  it("with no form open it offers help, and shows a refusal in the server's words", async () => {
    mockFetch.mockResolvedValue(json({
      detail: "The Screen Assistant isn't set up for your company. Forms work by hand.",
      code: "screen_assistant_not_set_up",
    }, 409));
    render(<Screen withForm={false} />);
    expect(screen.getByText("Ask how to do something here.")).toBeInTheDocument();
    await ask("How do I add a part?");
    expect(await screen.findByText(/isn't set up for your company/)).toBeInTheDocument();
    expect(sent().screen).toEqual({ page: window.location.pathname });
  });

  it("an undo the server refuses leaves the form as filled and says why", async () => {
    mockFetch.mockImplementation((path: string) => Promise.resolve(
      path === "/api/chat/stream" ? stream(FILL)
        : json({ detail: "this fill was saved with the form; change the form instead",
          code: "fill_submitted" }, 409)));
    render(<Screen />);
    await ask("Price this job");
    await userEvent.click(await screen.findByRole("button", { name: "Undo fill" }));
    expect(await screen.findByText(/saved with the form/)).toBeInTheDocument();
    expect(screen.getByLabelText("Price")).toHaveValue("120");
  });

  it("is accessible with a fill shown", async () => {
    mockFetch.mockResolvedValue(stream(FILL));
    const { container } = render(<Screen />);
    await ask("Price this job");
    await screen.findByRole("button", { name: "Undo fill" });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("the panel collapses", async () => {
    render(<Screen withForm={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByLabelText("Message to the assistant")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show" })).toHaveAttribute("aria-expanded", "false");
  });
});
