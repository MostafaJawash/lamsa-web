import { describe, expect, it } from "vitest";

import { parseOrderEvent } from "@/features/orders/realtime/apply-message";
import { liveStatusStore } from "@/features/orders/realtime/live-status-store";

describe("parseOrderEvent", () => {
  it("reads order.status_changed (cancellation is to_status cancelled)", () => {
    expect(
      parseOrderEvent({
        type: "order.status_changed",
        data: {
          order_id: 3,
          from_status: "pending",
          to_status: "cancelled",
          status_label: "ملغي",
          cancelled_by: "customer",
        },
      }),
    ).toEqual({
      kind: "status",
      orderId: 3,
      from: "pending",
      to: "cancelled",
      label: "ملغي",
    });
  });
  it("reads order.created", () => {
    expect(
      parseOrderEvent({
        type: "order.created",
        data: { order_id: 4, status: "pending" },
      }),
    ).toEqual({ kind: "created", orderId: 4 });
  });
  it("rejects anything malformed or unrelated", () => {
    for (const message of [
      { type: "order.created" },
      { type: "order.created", data: { order_id: "4" } },
      { type: "order.created", data: { order_id: 0 } },
      { type: "order.created", data: { order_id: 1.5 } },
      { type: "order.status_changed", data: { order_id: 1, to_status: "x" } },
      {
        type: "order.status_changed",
        data: {
          order_id: 1,
          from_status: "a",
          to_status: "b",
          status_label: "",
        },
      },
      { type: "notification.new", data: { order_id: 1 } },
    ])
      expect(parseOrderEvent(message)).toBeNull();
  });
});

describe("liveStatusStore", () => {
  it("keeps the first base across chained events", () => {
    liveStatusStore.reset();
    liveStatusStore.apply(1, "pending", "preparing", "a");
    liveStatusStore.apply(1, "preparing", "shipped", "b");
    expect(liveStatusStore.get(1)).toEqual({
      base: "pending",
      status: "shipped",
      label: "b",
    });
  });
});
