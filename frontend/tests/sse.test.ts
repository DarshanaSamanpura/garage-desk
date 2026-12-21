import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { streamChat } from "../src/lib/sse";

function sseResponse(events: string[], init: { ok?: boolean; status?: number } = {}): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(`data: ${event}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(body, { status: init.status ?? 200 });
}

/** A stream the test drives by hand, so events can be pushed after cancel(). */
function manualSseResponse() {
  const encoder = new TextEncoder();
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      ctrl = c;
    },
  });
  return {
    response: new Response(body, { status: 200 }),
    push: (event: string) => ctrl.enqueue(encoder.encode(`data: ${event}\n\n`)),
    close: () => ctrl.close(),
  };
}

/** Let the reader loop and any pending microtasks run to a standstill. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 10));
}

beforeEach(() => {
  globalThis.fetch = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("streamChat", () => {
  it("sends only the content when no agent seat is named", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    streamChat("t", "hi", { onChunk: () => {}, onComplete: () => {}, onError: () => {} });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({ content: "hi" });
  });

  it("names the agent seat the person is talking to", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    streamChat(
      "t",
      "pay the Acme invoice",
      { onChunk: () => {}, onComplete: () => {}, onError: () => {} },
      { agentSeatId: "seat-7" }
    );
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      content: "pay the Acme invoice",
      agent_seat_id: "seat-7",
    });
  });

  it("reports a refused agent seat before any chunk", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response('{"detail":"cannot chat with it: you do not manage that agent seat"}', {
        status: 403,
      })
    );
    const onError = vi.fn();
    const onChunk = vi.fn();
    streamChat("t", "hi", { onChunk, onComplete: () => {}, onError }, { agentSeatId: "x" });
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0]).toContain("403");
    expect(onChunk).not.toHaveBeenCalled();
  });

  it("sends Authorization header when a token is provided", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    streamChat("abc.def.ghi", "hi", { onChunk: () => {}, onComplete: () => {}, onError: () => {} });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  it("omits Authorization header when token is null", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError: () => {} });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBeNull();
  });

  it("POSTs the message as a JSON body to /api/chat/stream", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    streamChat(null, "hello there", { onChunk: () => {}, onComplete: () => {}, onError: () => {} });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/chat/stream");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ content: "hello there" });
  });

  it("dispatches chunk / complete", async () => {
    const onChunk = vi.fn();
    const onComplete = vi.fn();
    vi.mocked(fetch).mockResolvedValue(
      sseResponse(['{"type":"chunk","content":"a"}', '{"type":"chunk","content":"b"}', '{"type":"complete"}'])
    );
    streamChat(null, "hi", { onChunk, onComplete, onError: () => {} });
    await vi.waitFor(() => expect(onComplete).toHaveBeenCalled());
    expect(onChunk).toHaveBeenNthCalledWith(1, "a");
    expect(onChunk).toHaveBeenNthCalledWith(2, "b");
  });

  it("dispatches error events", async () => {
    const onError = vi.fn();
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"error","message":"boom"}']));
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith("boom"));
  });

  it("malformed JSON triggers onError", async () => {
    const onError = vi.fn();
    vi.mocked(fetch).mockResolvedValue(sseResponse(["not json"]));
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError });
    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.stringContaining("malformed"))
    );
  });

  it("non-ok response triggers onError with the status", async () => {
    const onError = vi.fn();
    const res = new Response("server exploded", { status: 500 });
    vi.mocked(fetch).mockResolvedValue(res);
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError });
    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.stringContaining("500"))
    );
  });

  it("cancel() aborts the underlying fetch", async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal as AbortSignal | undefined;
        signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    });
    const stream = streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError: () => {} });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    const signal = init?.signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    stream.cancel();
    expect(signal.aborted).toBe(true);
  });
  it("cancel() does not surface the AbortError it causes", async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal as AbortSignal | undefined;
        signal?.addEventListener("abort", () =>
          reject(new DOMException("The user aborted a request.", "AbortError"))
        );
      });
    });
    const onError = vi.fn();
    const stream = streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    stream.cancel();
    await settle();
    expect(onError).not.toHaveBeenCalled();
  });

  it("still surfaces a failure that was not an intentional abort", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    const onError = vi.fn();
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith("Failed to fetch"));
  });

  it("drops events arriving after cancel() so they cannot hit a newer stream", async () => {
    const feed = manualSseResponse();
    vi.mocked(fetch).mockResolvedValue(feed.response);
    const onChunk = vi.fn();
    const onComplete = vi.fn();
    const onError = vi.fn();

    const stream = streamChat(null, "hi", { onChunk, onComplete, onError });
    feed.push('{"type":"chunk","content":"a"}');
    await vi.waitFor(() => expect(onChunk).toHaveBeenCalledWith("a"));

    stream.cancel();
    feed.push('{"type":"chunk","content":"b"}');
    feed.push('{"type":"complete"}');
    feed.close();
    await settle();

    expect(onChunk).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("streamChat with the Assistant panel", () => {
  const fill = {
    type: "fill",
    fill_id: "f1",
    form_id: "example_estimate",
    fields: { labour_hours: { value: 1.5, source: "the labour list" } },
  };

  it("sends the screen's description with the message", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"complete"}']));
    const screen = { page: "/estimates/12", menu: [{ label: "Estimates", path: "/estimates" }] };
    streamChat("t", "price it", { onChunk: () => {}, onComplete: () => {}, onError: () => {} },
      { screen });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({ content: "price it", screen });
  });

  it("hands a fill event to onFill", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse([JSON.stringify(fill), '{"type":"complete"}']));
    const onFill = vi.fn();
    const onComplete = vi.fn();
    streamChat(null, "price it", { onChunk: () => {}, onComplete, onError: () => {}, onFill });
    await vi.waitFor(() => expect(onComplete).toHaveBeenCalled());
    expect(onFill).toHaveBeenCalledWith(
      { fill_id: fill.fill_id, form_id: fill.form_id, fields: fill.fields });
  });

  it("refuses a fill event without its ids", async () => {
    vi.mocked(fetch).mockResolvedValue(sseResponse(['{"type":"fill","fields":{}}']));
    const onError = vi.fn();
    const onFill = vi.fn();
    streamChat(null, "hi", { onChunk: () => {}, onComplete: () => {}, onError, onFill });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringContaining("malformed")));
    expect(onFill).not.toHaveBeenCalled();
  });

  it("gives onRefused the server's words and code", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(
      '{"detail":"The Screen Assistant isn\'t set up for your company.","code":"screen_assistant_not_set_up"}',
      { status: 409, headers: { "Content-Type": "application/json" } }));
    const onRefused = vi.fn();
    const onError = vi.fn();
    streamChat("t", "hi", { onChunk: () => {}, onComplete: () => {}, onError, onRefused },
      { screen: { page: "/" } });
    await vi.waitFor(() => expect(onRefused).toHaveBeenCalled());
    expect(onRefused.mock.calls[0][0]).toMatchObject({
      status: 409, code: "screen_assistant_not_set_up",
      detail: "The Screen Assistant isn't set up for your company.",
    });
    expect(onError).not.toHaveBeenCalled();
  });
});
