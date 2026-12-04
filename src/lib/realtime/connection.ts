import { RealtimeClient } from "./client";
import type { RealtimeMessage, TicketResponse } from "./types";

export const TICKET_PATH = "/api/realtime/ticket";

/**
 * Asks this site's BFF for a ticket (the httpOnly session cookie travels with the request;
 * the access token never reaches this code). A 401 means the access cookie is stale: only
 * page requests refresh it (the proxy skips /api), so `onSessionExpired` should do one,
 * and the client's own retry then asks again.
 */
export async function requestTicket(
  onSessionExpired: () => void,
): Promise<TicketResponse> {
  const response = await fetch(TICKET_PATH, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status === 401) {
    onSessionExpired();
    throw new Error("Session expired");
  }
  if (!response.ok)
    throw new Error(`Ticket request failed (${response.status})`);
  const reply = (await response.json()) as Partial<TicketResponse> | null;
  if (
    typeof reply?.ticket !== "string" ||
    !reply.ticket ||
    typeof reply.ws_path !== "string"
  )
    throw new Error("Malformed realtime ticket response");
  return reply as TicketResponse;
}

/**
 * `baseUrl` (the backend's public origin) with http(s) swapped for ws(s), plus the
 * server's `ws_path` and the ticket. `ws_path` must be an absolute path on that host:
 * the ticket never goes anywhere else.
 */
export function buildSocketUrl(
  ticket: TicketResponse,
  baseUrl: string,
): string {
  if (!ticket.ws_path.startsWith("/") || ticket.ws_path.startsWith("//"))
    throw new Error("Unexpected ws_path");
  const origin = new URL(baseUrl).origin.replace(/^http/, "ws");
  return `${origin}${ticket.ws_path}?ticket=${encodeURIComponent(ticket.ticket)}`;
}

export function createRealtimeClient(handlers: {
  baseUrl: string;
  onMessage: (message: RealtimeMessage) => void;
  onResync: () => void;
  onSessionExpired: () => void;
}): RealtimeClient {
  return new RealtimeClient({
    fetchTicket: () => requestTicket(handlers.onSessionExpired),
    buildUrl: (ticket) => buildSocketUrl(ticket, handlers.baseUrl),
    onMessage: handlers.onMessage,
    onResync: handlers.onResync,
    onStopped: (reason) => {
      console.warn(
        `Realtime stopped (${reason}); pages keep using normal loads.`,
      );
    },
  });
}
