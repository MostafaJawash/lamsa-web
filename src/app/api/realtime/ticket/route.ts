import { NextResponse } from "next/server";

import { visitorHeaders } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { getClientContext } from "@/lib/http/client-context";

/**
 * BFF for the realtime WebSocket ticket. The browser cannot read the httpOnly session
 * cookie and the backend has no cookie auth, so this reads the cookie, calls the backend's
 * `POST /realtime/ticket` with the Bearer token and returns ONLY the ticket fields. The
 * access token and the backend's error bodies never reach the browser.
 *
 * The proxy does not run for /api, so an expired access cookie is not refreshed here: the
 * answer is 401 and the page (which the proxy does refresh) retries.
 */
const TIMEOUT_MS = 4_000;

const NO_STORE = { "Cache-Control": "no-store" };

function reply(status: number, body: Record<string, unknown>, extra = {}) {
  return NextResponse.json(body, {
    status,
    headers: { ...NO_STORE, ...extra },
  });
}

/** A cross-site POST must not mint tickets: the Origin, when sent, has to be this site. */
function sameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return (
      host === request.headers.get("host") ||
      host === new URL(env.NEXT_PUBLIC_SITE_URL).host
    );
  } catch {
    return false;
  }
}

function field<T>(value: unknown, type: "string" | "number"): T | null {
  return typeof value === type ? (value as T) : null;
}

export async function POST(request: Request) {
  if (!sameSite(request)) return reply(403, { code: "forbidden" });
  const accessToken = await getAccessToken();
  if (!accessToken) return reply(401, { code: "session_expired" });

  let response: Response;
  try {
    response = await fetch(`${env.API_BASE_URL}/realtime/ticket`, {
      method: "POST",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...visitorHeaders(await getClientContext()),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return reply(502, { code: "unavailable" });
  }

  if (response.status === 401 || response.status === 403)
    return reply(401, { code: "session_expired" });
  if (response.status === 404) return reply(404, { code: "realtime_disabled" });
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    return reply(
      429,
      { code: "rate_limited" },
      retryAfter ? { "Retry-After": retryAfter } : {},
    );
  }
  if (!response.ok) return reply(502, { code: "unavailable" });

  let body: Record<string, unknown> | null;
  try {
    body = (await response.json()) as Record<string, unknown> | null;
  } catch {
    body = null;
  }
  const ticket = field<string>(body?.ticket, "string");
  const wsPath = field<string>(body?.ws_path, "string");
  if (!ticket || !wsPath) return reply(502, { code: "unavailable" });
  return reply(200, {
    ticket,
    expires_in: field<number>(body?.expires_in, "number") ?? 30,
    ws_path: wsPath,
    max_connection_seconds:
      field<number>(body?.max_connection_seconds, "number") ?? 900,
  });
}
