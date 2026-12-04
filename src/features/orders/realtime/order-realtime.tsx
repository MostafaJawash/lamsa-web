"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { publicEnv } from "@/lib/env.public";
import { createRealtimeClient } from "@/lib/realtime/connection";

import { parseOrderEvent } from "./apply-message";
import { liveStatusStore } from "./live-status-store";

export type OrderRealtimeScope =
  { kind: "order"; id: number } | { kind: "list" };

/** Bursts of events (and a reconnect's resync) cause one refetch. */
export const REFRESH_DEBOUNCE_MS = 300;

/**
 * Renders nothing. While mounted (the order page and the orders list, only for a signed-in
 * customer), keeps a realtime connection that updates the status pill at once from the
 * event's own Arabic label and then re-renders the page's server data with
 * `router.refresh()` (timeline, can_cancel, ... stay right, no full reload).
 *
 * A pure enhancement: without `NEXT_PUBLIC_REALTIME_URL`, or if the socket never connects,
 * nothing happens and the page works as a normal server-rendered page.
 */
export function OrderRealtime({
  scope,
  baseUrl = publicEnv.NEXT_PUBLIC_REALTIME_URL,
}: {
  scope: OrderRealtimeScope;
  baseUrl?: string;
}) {
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });
  const orderId = scope.kind === "order" ? scope.id : null;

  useEffect(() => {
    if (!baseUrl) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        routerRef.current.refresh();
      }, REFRESH_DEBOUNCE_MS);
    };
    const client = createRealtimeClient({
      baseUrl,
      onMessage: (message) => {
        const event = parseOrderEvent(message);
        if (!event) return;
        if (orderId !== null && event.orderId !== orderId) return;
        if (event.kind === "status")
          liveStatusStore.apply(
            event.orderId,
            event.from,
            event.to,
            event.label,
          );
        refresh();
      },
      onResync: refresh,
      onSessionExpired: () => routerRef.current.refresh(),
    });
    client.start();
    return () => {
      client.stop();
      if (timer !== null) clearTimeout(timer);
    };
  }, [baseUrl, orderId]);

  return null;
}
