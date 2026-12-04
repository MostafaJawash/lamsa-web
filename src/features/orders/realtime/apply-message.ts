import type { RealtimeMessage } from "@/lib/realtime/types";

/** What a realtime message means for an order on screen (anything else: null). */
export type OrderEvent =
  | {
      kind: "status";
      orderId: number;
      from: string;
      to: string;
      label: string;
    }
  | { kind: "created"; orderId: number };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

/** `order.status_changed` / `order.created` payloads, validated; everything else null. */
export function parseOrderEvent(message: RealtimeMessage): OrderEvent | null {
  const data = record(message.data);
  if (!data) return null;
  const orderId = data.order_id;
  if (typeof orderId !== "number" || !Number.isInteger(orderId) || orderId <= 0)
    return null;
  if (message.type === "order.created") return { kind: "created", orderId };
  if (message.type !== "order.status_changed") return null;
  const { from_status: from, to_status: to, status_label: label } = data;
  if (
    typeof from !== "string" ||
    typeof to !== "string" ||
    typeof label !== "string" ||
    !label
  )
    return null;
  return { kind: "status", orderId, from, to, label };
}
