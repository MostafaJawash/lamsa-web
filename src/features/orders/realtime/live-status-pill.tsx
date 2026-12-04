"use client";

import { useSyncExternalStore } from "react";

import { StatusPill } from "../components/status-pill";

import { liveStatusStore } from "./live-status-store";

/**
 * The status pill, updated the moment a realtime event for this order arrives. Rendered
 * on the server as the plain pill (works without JavaScript or a socket); the live value
 * only replaces it while the server data is still at the status the event came from.
 */
export function LiveStatusPill({
  orderId,
  status,
  label,
}: {
  orderId: number;
  status: string;
  label: string;
}) {
  const live = useSyncExternalStore(
    liveStatusStore.subscribe,
    () => liveStatusStore.get(orderId),
    () => undefined,
  );
  return live && live.base === status ? (
    <StatusPill status={live.status} label={live.label} />
  ) : (
    <StatusPill status={status} label={label} />
  );
}
