// SSE helper for /api/chat/stream. Handles the JSON envelope from
// AGENT.md §8 and exposes a tiny streamChat API the React layer can
// use without depending on a global state framework for the
// transport itself.
//
// Uses fetch() + a hand-rolled SSE parser rather than the native
// EventSource API — EventSource can only issue GET requests and can't
// attach custom headers, so it has no way to carry `Authorization:
// Bearer <jwt>` the way every other endpoint in lib/api.ts does.

import { type ApiError, toApiError } from "./api";
import type { FillEvent, ScreenDescription } from "../types/screen";

export type SseInbound =
  | { type: "chunk"; content: string }
  | ({ type: "fill" } & FillEvent)
  | { type: "complete" }
  | { type: "error"; message: string };

export interface SseHandlers {
  onChunk: (text: string) => void;
  onComplete: () => void;
  onError: (message: string) => void;
  /** The Screen Assistant filled the open form (CRADLE-DECISIONS.md #100). */
  onFill?: (fill: FillEvent) => void;
  /** Refused before the stream started, with the server's words and code — show it
   * with `<Refusal>`. Without this handler a refusal reaches `onError` as text. */
  onRefused?: (error: ApiError) => void;
}

export interface ChatStream {
  cancel: () => void;
}

export interface ChatOptions {
  /** Talk to one of the caller's agent seats instead of their own memory.
   * The server resolves it through `org_agent:chat` before the stream starts;
   * a refusal (403), unknown seat (404) or vacant seat (409) arrives in onError. */
  agentSeatId?: string;
  /** Talk to the company's Screen Assistant about this screen — the Assistant panel
   * (`components/AssistantPanel.tsx`). Never sent with `agentSeatId`. */
  screen?: ScreenDescription;
}

/**
 * POST a message to /api/chat/stream and stream the SSE response back.
 * Returns a { cancel } handle — caller decides when to abort (e.g. on
 * unmount or navigating away mid-stream).
 */
export function streamChat(
  token: string | null,
  content: string,
  handlers: SseHandlers,
  options: ChatOptions = {}
): ChatStream {
  const controller = new AbortController();

  // Set by cancel() so every exit from the stream below can tell "we aborted
  // this on purpose" from "the request failed". Without it, unmounting or
  // switching token mid-stream rejects the in-flight fetch with an AbortError
  // that surfaces as a chat error bubble — and a late chunk or complete can
  // still land on state belonging to the NEXT stream the user started.
  let intentionallyAborted = false;

  // Every handler call goes through this, not through `handlers` directly, so
  // one flag covers all four exits: chunk, complete, error, and the catch.
  const emit: SseHandlers = {
    onChunk: (text) => {
      if (!intentionallyAborted) handlers.onChunk(text);
    },
    onComplete: () => {
      if (!intentionallyAborted) handlers.onComplete();
    },
    onError: (message) => {
      if (!intentionallyAborted) handlers.onError(message);
    },
    onFill: (fill) => {
      if (!intentionallyAborted) handlers.onFill?.(fill);
    },
  };

  void (async () => {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers,
        body: JSON.stringify({
          content,
          ...(options.agentSeatId ? { agent_seat_id: options.agentSeatId } : {}),
          ...(options.screen ? { screen: options.screen } : {}),
        }),
        signal: controller.signal,
      });

      if (!res.ok && handlers.onRefused) {
        const refused = await toApiError(res);
        if (!intentionallyAborted) handlers.onRefused(refused);
        return;
      }
      if (!res.ok || !res.body) {
        emit.onError(`${res.status} ${await res.text()}`);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const rawEvent = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          dispatch(rawEvent, emit);
          boundary = buffer.indexOf("\n\n");
        }
      }
    } catch (err) {
      emit.onError(err instanceof Error ? err.message : String(err));
    }
  })();

  return {
    cancel: () => {
      // Order matters: set the flag before abort(), or the rejection it
      // triggers can be observed while the flag is still false.
      intentionallyAborted = true;
      controller.abort();
    },
  };
}

function dispatch(rawEvent: string, handlers: SseHandlers): void {
  const line = rawEvent.split("\n").find((l) => l.startsWith("data:"));
  if (!line) return;
  const payload = line.slice("data:".length).trim();

  let msg: SseInbound;
  try {
    msg = JSON.parse(payload) as SseInbound;
  } catch {
    handlers.onError("malformed message from server");
    return;
  }
  switch (msg.type) {
    case "chunk":
      handlers.onChunk(msg.content);
      return;
    case "fill":
      if (!isFill(msg)) {
        handlers.onError("malformed message from server");
        return;
      }
      handlers.onFill?.({ fill_id: msg.fill_id, form_id: msg.form_id, fields: msg.fields });
      return;
    case "complete":
      handlers.onComplete();
      return;
    case "error":
      handlers.onError(msg.message);
      return;
  }
}

function isFill(msg: { fill_id?: unknown; form_id?: unknown; fields?: unknown }): boolean {
  return typeof msg.fill_id === "string" && typeof msg.form_id === "string" &&
    typeof msg.fields === "object" && msg.fields !== null && !Array.isArray(msg.fields);
}
