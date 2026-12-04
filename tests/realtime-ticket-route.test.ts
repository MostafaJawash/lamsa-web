import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getAccessToken: () => getAccessToken(),
}));
vi.mock("@/lib/http/client-context", () => ({
  getClientContext: async () => ({
    ip: "203.0.113.9",
    userAgent: "UA",
    requestId: "rid-1",
  }),
}));

import { POST } from "@/app/api/realtime/ticket/route";

const SECRET = "secret-access-token";
const backend = {
  ticket: "tk",
  expires_in: 30,
  ws_path: "/api/v1/realtime/ws",
  max_connection_seconds: 900,
};

function call(headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/realtime/ticket", {
      method: "POST",
      headers,
    }),
  );
}

describe("POST /api/realtime/ticket", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    getAccessToken.mockReset();
    getAccessToken.mockResolvedValue(SECRET);
    vi.stubGlobal("fetch", fetchMock);
  });

  it("without a session cookie: 401 and no backend call", async () => {
    getAccessToken.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ code: "session_expired" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls the backend with the Bearer token and returns only the ticket fields", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ...backend, access_token: SECRET, user_id: 5 }),
    );
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(JSON.parse(body)).toEqual(backend);
    expect(body).not.toContain(SECRET);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://api.test/api/v1/realtime/ticket");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${SECRET}`);
    expect(init.headers["X-Forwarded-For"]).toBe("203.0.113.9");
  });

  it.each([
    [401, 401, "session_expired"],
    [403, 401, "session_expired"],
    [404, 404, "realtime_disabled"],
    [500, 502, "unavailable"],
    [503, 502, "unavailable"],
  ])("backend %i → %i %s, without leaking its body", async (from, to, code) => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { message: SECRET } }, { status: from }),
    );
    const res = await call();
    expect(res.status).toBe(to);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ code });
    expect(text).not.toContain(SECRET);
  });

  it("passes Retry-After on 429", async () => {
    fetchMock.mockResolvedValue(
      new Response("{}", { status: 429, headers: { "Retry-After": "12" } }),
    );
    const res = await call();
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("12");
  });

  it("network failure or a malformed body → 502", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect((await call()).status).toBe(502);
    fetchMock.mockResolvedValueOnce(Response.json({ nope: 1 }));
    expect((await call()).status).toBe(502);
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 200 }));
    expect((await call()).status).toBe(502);
  });

  it("refuses a cross-site Origin, accepts this site's", async () => {
    fetchMock.mockResolvedValue(Response.json(backend));
    expect((await call({ origin: "https://evil.test" })).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await call({ origin: "http://localhost:3000" })).status).toBe(200);
    expect((await call({ origin: "null" })).status).toBe(403);
  });
});
