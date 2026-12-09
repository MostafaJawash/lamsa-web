import "server-only";

import { cache } from "react";

import { getBadgeCounts } from "@/features/cart/queries";
import { getOrders } from "@/features/orders/queries";
import type { OrderSummary } from "@/features/orders/types";

import { getAddresses } from "./queries";

/**
 * What the account home shows at a glance. Each number is null when its own read failed,
 * so one failing endpoint only blanks its tile (the page always renders). Personal and
 * fresh, one read per request (React cache).
 */
export type AccountSummary = {
  activeOrders: number | null;
  favorites: number | null;
  addresses: number | null;
  unread: number | null;
  lastOrder: OrderSummary | null;
};

export const getAccountSummary = cache(async (): Promise<AccountSummary> => {
  const [active, latest, addresses, counts] = await Promise.all([
    getOrders("active", 1),
    getOrders("all", 1),
    getAddresses(),
    getBadgeCounts(),
  ]);
  return {
    activeOrders: active.status === "ok" ? active.page.total : null,
    favorites: counts ? counts.favorites : null,
    addresses: addresses.status === "ok" ? addresses.addresses.length : null,
    unread: counts ? counts.notifications : null,
    lastOrder: latest.status === "ok" ? (latest.page.items[0] ?? null) : null,
  };
});
