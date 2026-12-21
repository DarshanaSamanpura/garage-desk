import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Chat from "../src/pages/Chat";
import type { Health } from "../src/lib/api";
import type { SseHandlers } from "../src/lib/sse";
import { useAuth } from "../src/store/auth";

// Capture the handlers passed by Chat so tests can drive SSE callbacks directly.
let captured: SseHandlers | null = null;
const cancelSpy = vi.fn();
const streamChatSpy = vi.fn(
  (_token: string | null, _content: string, handlers: SseHandlers) => {
    captured = handlers;
    return { cancel: cancelSpy };
  }
);

vi.mock("../src/lib/sse", () => ({
  streamChat: (
    token: string | null,
    content: string,
    handlers: SseHandlers
  ) => streamChatSpy(token, content, handlers),
}));

const HEALTH: Health = {
  status: "ok",
  agent: "Acorn",
  hostname: "behaviol.misc.acorn",
  version: "0.1.0",
  languages: ["en"],
  fabric_strategy: "single",
};

beforeEach(() => {
  captured = null;
  streamChatSpy.mockClear();
  cancelSpy.mockReset();
  useAuth.getState().clear();
});

afterEach(() => vi.restoreAllMocks());

function renderChat(health: Health = HEALTH) {
  return render(
    <MemoryRouter>
      <Chat health={health} />
    </MemoryRouter>
  );
}

describe("Chat", () => {
  it("renders the agent header and empty-state hint", () => {
    renderChat();
    expect(screen.getByText("Acorn")).toBeInTheDocument();
    expect(screen.getByText(/Say something to get started/i)).toBeInTheDocument();
  });

  it("sends a typed message via streamChat", async () => {
    renderChat();
    const input = screen.getByLabelText(/message/i);
    await userEvent.type(input, "hello");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));

    expect(streamChatSpy).toHaveBeenCalledWith(null, "hello", expect.anything());
    // User's bubble should appear immediately after submit.
    await waitFor(() => expect(screen.getByText("hello")).toBeInTheDocument());
  });

  it("renders an error bubble when the server emits error", async () => {
    renderChat();
    const input = screen.getByLabelText(/message/i);
    await userEvent.type(input, "hi");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));

    act(() => {
      captured!.onError("server boom");
    });
    expect(screen.getByText(/server boom/i)).toBeInTheDocument();
  });

  it("shows sign-out control when authenticated", () => {
    useAuth.getState().setAuth({ token: "t", userId: "u", email: "a@b" });
    renderChat({ ...HEALTH, fabric_strategy: "per-user" });
    expect(screen.getByText("a@b")).toBeInTheDocument();
    expect(screen.getByLabelText(/sign out/i)).toBeInTheDocument();
  });
  it("cancels an in-flight stream on unmount", async () => {
    const { unmount } = renderChat();
    await userEvent.type(screen.getByLabelText(/message/i), "hi");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(cancelSpy).not.toHaveBeenCalled();

    unmount();
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it("commits the end of a stream synchronously", async () => {
    renderChat();
    await userEvent.type(screen.getByLabelText(/message/i), "hi");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(screen.getByLabelText(/message/i)).toBeDisabled();

    // Deliberately not wrapped in act(): act() flushes on exit, so this would
    // pass with or without flushSync. The assertion below only holds if the
    // commit happened during the onComplete call itself. React warns about the
    // unwrapped update; that warning is the price of testing the real thing.
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      captured!.onComplete();
      expect(screen.getByLabelText(/message/i)).not.toBeDisabled();
    } finally {
      warn.mockRestore();
    }
  });
});
