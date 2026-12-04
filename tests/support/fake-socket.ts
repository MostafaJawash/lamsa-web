import type { SocketLike } from "@/lib/realtime/types";

/** A scriptable stand-in for the browser WebSocket. */
export class FakeSocket implements SocketLike {
  static instances: FakeSocket[] = [];
  static reset() {
    FakeSocket.instances = [];
  }
  static get last(): FakeSocket {
    const socket = FakeSocket.instances.at(-1);
    if (!socket) throw new Error("no socket was opened");
    return socket;
  }

  onopen: SocketLike["onopen"] = null;
  onmessage: SocketLike["onmessage"] = null;
  onclose: SocketLike["onclose"] = null;
  onerror: SocketLike["onerror"] = null;
  closedWith: number | undefined;

  constructor(readonly url: string) {
    FakeSocket.instances.push(this);
  }

  close(code?: number) {
    this.closedWith = code;
  }

  /** Server → client message `{ type, id, ts, data }`. */
  emit(type: string, data: unknown = {}) {
    this.onmessage?.({
      data: JSON.stringify({ type, id: "x", ts: "2026-01-01T00:00:00Z", data }),
    });
  }
  emitRaw(data: unknown) {
    this.onmessage?.({ data });
  }
  serverClose(code: number) {
    this.onclose?.({ code });
  }
}

export const TICKET = {
  ticket: "t-1",
  expires_in: 30,
  ws_path: "/api/v1/realtime/ws",
  max_connection_seconds: 900,
};
