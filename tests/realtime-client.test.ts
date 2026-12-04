import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";

import {
  BACKOFF_MAX_MS,
  backoffDelay,
  RealtimeClient,
  type RealtimeOptions,
} from "@/lib/realtime/client";
import { buildSocketUrl } from "@/lib/realtime/connection";

import { FakeSocket, TICKET } from "./support/fake-socket";

describe("backoffDelay", () => {
  it("doubles from 1s and caps at 30s", () => {
    const steps = [0, 1, 2, 3, 4, 5, 6, 10].map((n) => backoffDelay(n, 1));
    expect(steps).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });
  it("jitters between half and all of the step", () => {
    expect(backoffDelay(2, 0)).toBe(2000);
    expect(backoffDelay(2, 1)).toBe(4000);
    expect(backoffDelay(20, 0)).toBe(BACKOFF_MAX_MS / 2);
  });
});

describe("buildSocketUrl", () => {
  it("swaps http for ws and appends the encoded ticket", () => {
    expect(
      buildSocketUrl({ ...TICKET, ticket: "a b" }, "http://127.0.0.1:8000"),
    ).toBe("ws://127.0.0.1:8000/api/v1/realtime/ws?ticket=a%20b");
    expect(buildSocketUrl(TICKET, "https://api.example.com/")).toMatch(
      /^wss:\/\/api\.example\.com\/api/,
    );
  });
  it("refuses a ws_path that could send the ticket elsewhere", () => {
    for (const ws_path of ["//evil.test/x", "http://evil.test", "x"])
      expect(() =>
        buildSocketUrl({ ...TICKET, ws_path }, "http://a.test"),
      ).toThrow();
  });
});

describe("RealtimeClient", () => {
  let fetchTicket: Mock<RealtimeOptions["fetchTicket"]>;
  let onMessage: Mock<RealtimeOptions["onMessage"]>;
  let onResync: Mock<RealtimeOptions["onResync"]>;
  let onStopped: Mock<NonNullable<RealtimeOptions["onStopped"]>>;
  let n = 0;

  function make(extra: Partial<RealtimeOptions> = {}) {
    return new RealtimeClient({
      fetchTicket,
      buildUrl: (t) => `ws://h${t.ws_path}?ticket=${t.ticket}`,
      onMessage,
      onResync,
      onStopped,
      createSocket: (url) => new FakeSocket(url),
      random: () => 1,
      ...extra,
    });
  }
  /** Lets the async ticket fetch settle. */
  const flush = () => vi.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.reset();
    n = 0;
    fetchTicket = vi.fn<RealtimeOptions["fetchTicket"]>(async () => ({
      ...TICKET,
      ticket: `t-${++n}`,
    }));
    onMessage = vi.fn<RealtimeOptions["onMessage"]>();
    onResync = vi.fn<RealtimeOptions["onResync"]>();
    onStopped = vi.fn<NonNullable<RealtimeOptions["onStopped"]>>();
  });
  afterEach(() => vi.useRealTimers());

  it("opens the socket with a ticket and forwards business messages only", async () => {
    const client = make();
    client.start();
    await flush();
    expect(FakeSocket.last.url).toBe("ws://h/api/v1/realtime/ws?ticket=t-1");
    FakeSocket.last.emit("connection.ready", { role: "customer" });
    FakeSocket.last.emit("ping");
    FakeSocket.last.emit("reauth", { reason: "max_lifetime" });
    FakeSocket.last.emit("order.status_changed", { order_id: 7 });
    FakeSocket.last.emit("order.created", { order_id: 8 });
    expect(onMessage.mock.calls.map(([m]) => m.type)).toEqual([
      "order.status_changed",
      "order.created",
    ]);
    expect(onResync).not.toHaveBeenCalled(); // first connection: nothing missed
  });

  it("ignores malformed frames", async () => {
    make().start();
    await flush();
    FakeSocket.last.emitRaw("not json");
    FakeSocket.last.emitRaw("{}");
    FakeSocket.last.emitRaw(new ArrayBuffer(2));
    FakeSocket.last.emitRaw('"str"');
    expect(onMessage).not.toHaveBeenCalled();
  });

  it("resync message → onResync", async () => {
    make().start();
    await flush();
    FakeSocket.last.emit("resync", { reason: "x" });
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("4001: reconnects at once with a fresh ticket, then resyncs on ready", async () => {
    make().start();
    await flush();
    FakeSocket.last.emit("connection.ready");
    FakeSocket.last.emit("reauth", { reason: "max_lifetime" });
    FakeSocket.last.serverClose(4001);
    await flush();
    expect(FakeSocket.instances).toHaveLength(2);
    expect(FakeSocket.last.url).toContain("ticket=t-2");
    expect(onResync).not.toHaveBeenCalled();
    FakeSocket.last.emit("connection.ready");
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("4401: one immediate retry, then exponential backoff", async () => {
    make().start();
    await flush();
    FakeSocket.last.serverClose(4401);
    await flush();
    expect(FakeSocket.instances).toHaveLength(2);
    FakeSocket.last.serverClose(4401);
    await flush();
    expect(FakeSocket.instances).toHaveLength(2); // now waiting 1s
    await vi.advanceTimersByTimeAsync(999);
    expect(FakeSocket.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(3);
    expect(fetchTicket).toHaveBeenCalledTimes(3); // a fresh ticket every attempt
  });

  it.each([
    [4403, "forbidden_origin"],
    [4408, "evicted"],
  ])("%i: stops for good", async (code, reason) => {
    const client = make();
    client.start();
    await flush();
    FakeSocket.last.serverClose(code);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(onStopped).toHaveBeenCalledWith(reason);
    expect(client.isRunning).toBe(false);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(fetchTicket).toHaveBeenCalledTimes(1);
  });

  it("1013 and network drops back off 1s → 2s → 4s", async () => {
    make().start();
    await flush();
    FakeSocket.last.serverClose(1013);
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.instances).toHaveLength(2);
    FakeSocket.last.serverClose(1006);
    await vi.advanceTimersByTimeAsync(1999);
    expect(FakeSocket.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(3);
    FakeSocket.last.serverClose(1013);
    await vi.advanceTimersByTimeAsync(4000);
    expect(FakeSocket.instances).toHaveLength(4);
  });

  it("a reconnect after a drop resyncs once it is ready; backoff resets", async () => {
    make().start();
    await flush();
    FakeSocket.last.emit("connection.ready");
    FakeSocket.last.serverClose(1006);
    await vi.advanceTimersByTimeAsync(1000);
    FakeSocket.last.emit("connection.ready");
    expect(onResync).toHaveBeenCalledTimes(1);
    FakeSocket.last.serverClose(1006);
    await vi.advanceTimersByTimeAsync(1000); // attempt counter was reset
    expect(FakeSocket.instances).toHaveLength(3);
  });

  it("failed ticket requests (realtime off, session gone) retry quietly with backoff", async () => {
    fetchTicket.mockRejectedValue(new Error("404"));
    make().start();
    await flush();
    expect(FakeSocket.instances).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchTicket).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchTicket).toHaveBeenCalledTimes(3);
    // the first success after failures resyncs
    fetchTicket.mockResolvedValue(TICKET);
    await vi.advanceTimersByTimeAsync(4000);
    FakeSocket.last.emit("connection.ready");
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("a socket constructor that throws also backs off", async () => {
    make({
      createSocket: () => {
        throw new Error("blocked");
      },
    }).start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchTicket).toHaveBeenCalledTimes(2);
  });

  it("stop() closes the socket and discards a late ticket", async () => {
    let resolve!: (t: typeof TICKET) => void;
    fetchTicket.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const client = make();
    client.start();
    client.stop();
    resolve(TICKET);
    await flush();
    expect(FakeSocket.instances).toHaveLength(0);

    client.start();
    await flush();
    const socket = FakeSocket.last;
    client.stop();
    expect(socket.closedWith).toBe(1000);
    socket.serverClose(1006); // detached: ignored
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it("ignores messages of a socket it already replaced", async () => {
    make().start();
    await flush();
    const old = FakeSocket.last;
    old.serverClose(4001);
    await flush();
    old.emit("order.created", { order_id: 1 });
    expect(onMessage).not.toHaveBeenCalled();
  });
});
