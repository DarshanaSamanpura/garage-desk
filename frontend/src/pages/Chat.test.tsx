// Regression test for the shared hardcoded "draft" message id bug: two
// consecutive sends in the same session used to collide on the literal id
// "draft", so the second turn's streamed chunks would overwrite the first
// turn's already-completed answer instead of filling the second turn's own
// bubble. See CLAUDE.md static-analysis / bug-hunt conventions.

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { Health } from "../lib/api";
import type { ChatStream, SseHandlers } from "../lib/sse";
import { streamChat } from "../lib/sse";
import { useAuth } from "../store/auth";
import Chat from "./Chat";

vi.mock("../lib/sse", () => ({
  streamChat: vi.fn(),
}));

const health: Health = {
  status: "ok",
  agent: "Test Agent",
  hostname: "localhost",
  version: "0.1.0",
  languages: ["en"],
  fabric_strategy: "single",
};

/** Grabs the SseHandlers object passed to the Nth streamChat() call. */
function handlersForCall(callIndex: number): SseHandlers {
  const mock = streamChat as unknown as Mock;
  const call = mock.mock.calls[callIndex] as unknown[];
  return call[2] as SseHandlers;
}

describe("Chat", () => {
  beforeEach(() => {
    useAuth.setState({ token: null, userId: null, email: null });
    const mock = streamChat as unknown as Mock;
    mock.mockReset();
    mock.mockImplementation((): ChatStream => ({ cancel: vi.fn() }));
  });

  it("keeps each turn's streamed answer in its own bubble across two consecutive sends", async () => {
    const user = userEvent.setup();
    render(<Chat health={health} />);

    const input = screen.getByLabelText("message");
    const sendButton = () => screen.getByRole("button", { name: "Send" });

    // Turn 1: send "Hi", let the stream complete.
    await user.type(input, "Hi");
    await user.click(sendButton());

    act(() => {
      handlersForCall(0).onChunk("Hello there");
    });
    act(() => {
      handlersForCall(0).onComplete();
    });

    expect(screen.getByText("Hi")).toBeInTheDocument();
    expect(screen.getByText("Hello there")).toBeInTheDocument();

    // Turn 2: send a follow-up while turn 1's answer is already on screen.
    await user.type(input, "How are you?");
    await user.click(sendButton());

    act(() => {
      handlersForCall(1).onChunk("I'm doing well");
    });
    act(() => {
      handlersForCall(1).onComplete();
    });

    // Turn 1's completed answer must be untouched...
    expect(screen.getByText("Hello there")).toBeInTheDocument();
    // ...and turn 2's answer must land in its own bubble rather than
    // clobbering turn 1's (the pre-fix bug: both turns shared id "draft",
    // so findIndex(id === "draft") always matched turn 1's message first
    // and turn 2's chunks overwrote it instead of filling their own bubble).
    expect(screen.getByText("I'm doing well")).toBeInTheDocument();

    expect(streamChat).toHaveBeenCalledTimes(2);
  });

  // Regression: a fast reply delivers its last chunk and "complete" in the same
  // read, so React runs the chunk's state update only after onComplete has reset
  // the draft. The update used to read the draft ref at that point and wrote an
  // empty answer — the reply showed as a blank "…" bubble in the browser.
  it("keeps the answer when the last chunk and complete arrive together", async () => {
    const user = userEvent.setup();
    render(<Chat health={health} />);

    await user.type(screen.getByLabelText("message"), "hi");
    await user.click(screen.getByRole("button", { name: "Send" }));

    act(() => {
      handlersForCall(0).onChunk("You said: ");
      handlersForCall(0).onChunk("hi");
      handlersForCall(0).onComplete();
    });

    expect(screen.getByText("You said: hi")).toBeInTheDocument();
    expect(screen.getByLabelText("message")).toBeEnabled();
  });
});
