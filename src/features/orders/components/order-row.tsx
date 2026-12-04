import type { Route } from "next";
import Link from "next/link";

import { Amounts } from "@/components/shared/price";
import { t } from "@/i18n";
import { formatDate, pluralize } from "@/lib/format";

import { LiveStatusPill } from "../realtime/live-status-pill";
import type { OrderSummary } from "../types";

/**
 * One order in the list (prototype `.order-row`): number, date, item count, the totals per
 * currency (never added together) and the status. A server component and a plain link.
 */
export function OrderRow({ order }: { order: OrderSummary }) {
  return (
    <Link
      href={`/account/orders/${order.id}` as Route}
      className="lm-order-row"
      role="listitem"
      data-order-id={order.id}
    >
      <span className="lm-o-main">
        <b>{t("orders.number", { id: order.id })}</b>
        <span className="lm-muted">
          {formatDate(order.created_at)}،{" "}
          {pluralize(order.items_count, "items")}
        </span>
        <Amounts
          inline
          items={order.totals.map((total) => ({
            currency: total.currency,
            amount: total.total,
          }))}
        />
      </span>
      <LiveStatusPill
        orderId={order.id}
        status={order.status}
        label={order.status_label}
      />
    </Link>
  );
}
