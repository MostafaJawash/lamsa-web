import type { Route } from "next";
import Link from "next/link";

import { BackendImage } from "@/components/shared/backend-image";
import {
  BagIcon,
  BellIcon,
  ChevronIcon,
  HeartIcon,
  LockIcon,
  PhoneIcon,
  PinIcon,
} from "@/components/shared/icons";
import { Amounts } from "@/components/shared/price";
import { ProductSilhouette } from "@/components/shared/product-art";
import { LogoutButtons } from "@/features/auth/components/logout-buttons";
import { LiveStatusPill } from "@/features/orders/realtime/live-status-pill";
import { t } from "@/i18n";
import type { User } from "@/lib/auth/user";
import { formatDate, pluralize } from "@/lib/format";

import type { AccountSummary } from "../summary";
import { trackerStep } from "../tracker";

const num = (value: number | null) => (value === null ? "—" : String(value));

function Hero({ user }: { user: User }) {
  const firstName = user.name.trim().split(/\s+/)[0] ?? user.name;
  const initial = Array.from(user.name.trim())[0] ?? "?";
  return (
    <section className="lm-acc-hero">
      <span className="lm-acc-avatar" aria-hidden="true">
        {initial}
      </span>
      <div className="lm-acc-who">
        <h1>{t("dashboard.greeting", { name: firstName })}</h1>
        <div className="lm-acc-meta">
          <span className="lm-num" dir="ltr">
            {user.phone}
          </span>
          {user.email ? (
            <span className="lm-num" dir="ltr">
              {user.email}
            </span>
          ) : null}
          <span>
            {t("auth.account.via", {
              via:
                user.auth_provider === "google"
                  ? t("auth.account.viaGoogle")
                  : t("auth.account.viaPhone"),
            })}
          </span>
        </div>
      </div>
      <div className="lm-acc-go">
        <Link href="/products" className="lm-btn lm-acc-btn-light">
          {t("dashboard.shopNow")}
        </Link>
        <Link href="/account/settings" className="lm-btn lm-acc-btn-glass">
          {t("dashboard.editProfile")}
        </Link>
      </div>
    </section>
  );
}

function Stats({ summary }: { summary: AccountSummary }) {
  const stats: {
    href: Route;
    icon: React.ReactNode;
    value: number | null;
    label: string;
  }[] = [
    {
      href: "/account/orders?status=active" as Route,
      icon: <BagIcon />,
      value: summary.activeOrders,
      label: t("dashboard.statActive"),
    },
    {
      href: "/favorites",
      icon: <HeartIcon />,
      value: summary.favorites,
      label: t("dashboard.statFavorites"),
    },
    {
      href: "/account/addresses",
      icon: <PinIcon />,
      value: summary.addresses,
      label: t("dashboard.statAddresses"),
    },
    {
      href: "/account/notifications",
      icon: <BellIcon />,
      value: summary.unread,
      label: t("dashboard.statUnread"),
    },
  ];
  return (
    <section className="lm-acc-stats" aria-label={t("dashboard.stats")}>
      {stats.map((stat) => (
        <Link key={stat.href} href={stat.href} className="lm-acc-stat">
          <span className="lm-acc-ic">{stat.icon}</span>
          <b className="lm-num">{num(stat.value)}</b>
          <small>{stat.label}</small>
        </Link>
      ))}
    </section>
  );
}

function LastOrder({
  order,
}: {
  order: NonNullable<AccountSummary["lastOrder"]>;
}) {
  const step = trackerStep(order.status);
  const steps = [
    t("dashboard.stepPlaced"),
    t("dashboard.stepPreparing"),
    t("dashboard.stepShipped"),
    t("dashboard.stepDelivered"),
  ];
  return (
    <section className="lm-acc-card" data-testid="account-last-order">
      <div className="lm-acc-card-h">
        <h2>{t("dashboard.lastOrder")}</h2>
        <Link href="/account/orders">{t("dashboard.allOrders")}</Link>
      </div>
      <div className="lm-acc-order">
        <span className="lm-acc-thumb">
          <ProductSilhouette />
          {order.image ? (
            <BackendImage urls={order.image} alt="" sizes="56px" />
          ) : null}
        </span>
        <div className="lm-acc-order-info">
          <b>{t("orders.number", { id: order.id })}</b>{" "}
          <LiveStatusPill
            orderId={order.id}
            status={order.status}
            label={order.status_label}
          />
          <div className="lm-acc-sub">
            {pluralize(order.items_count, "items")}،{" "}
            <Amounts
              inline
              items={order.totals.map((total) => ({
                currency: total.currency,
                amount: total.total,
              }))}
            />
            ، {formatDate(order.created_at)}
          </div>
        </div>
        <Link
          href={`/account/orders/${order.id}` as Route}
          className="lm-btn ghost sm"
        >
          {t("dashboard.track")}
        </Link>
      </div>
      {step !== null ? (
        <ol className="lm-acc-track" aria-label={t("dashboard.steps")}>
          {steps.map((label, index) => (
            <li
              key={label}
              className={
                index <= step ? (index === step ? "done now" : "done") : ""
              }
              aria-current={index === step ? "step" : undefined}
            >
              {label}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function Tiles() {
  const tiles: {
    href: Route;
    icon: React.ReactNode;
    title: string;
    hint: string;
  }[] = [
    {
      href: "/account/orders",
      icon: <BagIcon />,
      title: t("dashboard.tileOrders"),
      hint: t("dashboard.tileOrdersHint"),
    },
    {
      href: "/account/addresses",
      icon: <PinIcon />,
      title: t("dashboard.tileAddresses"),
      hint: t("dashboard.tileAddressesHint"),
    },
    {
      href: "/account/notifications",
      icon: <BellIcon />,
      title: t("dashboard.tileNotifications"),
      hint: t("dashboard.tileNotificationsHint"),
    },
  ];
  return (
    <section className="lm-acc-tiles">
      {tiles.map((tile) => (
        <Link key={tile.href} href={tile.href} className="lm-acc-tile">
          <span className="lm-acc-ic">{tile.icon}</span>
          <span>
            <b>{tile.title}</b>
            <small>{tile.hint}</small>
          </span>
          <ChevronIcon className="chev" />
        </Link>
      ))}
    </section>
  );
}

function SettingsCard({ user }: { user: User }) {
  const rows: {
    href: Route;
    icon: React.ReactNode;
    title: string;
    value: React.ReactNode;
  }[] = [
    {
      href: "/account/settings",
      icon: <PhoneIcon />,
      title: t("dashboard.phone"),
      value: (
        <span className="lm-num" dir="ltr">
          {user.phone}
        </span>
      ),
    },
    ...(user.auth_provider === "phone"
      ? [
          {
            href: "/account/change-password" as Route,
            icon: <LockIcon />,
            title: t("dashboard.password"),
            value: t("dashboard.change"),
          },
        ]
      : []),
    {
      href: "/account/notifications",
      icon: <BellIcon />,
      title: t("dashboard.notifications"),
      value: t("dashboard.manage"),
    },
  ];
  return (
    <section className="lm-acc-card">
      <div className="lm-acc-card-h">
        <h2>{t("dashboard.security")}</h2>
        <Link href="/account/settings">{t("dashboard.allSettings")}</Link>
      </div>
      <ul className="lm-acc-rows">
        {rows.map((row) => (
          <li key={row.href + row.title}>
            <Link href={row.href} className="lm-acc-row">
              <span className="lm-acc-ic sm">{row.icon}</span>
              <span>{row.title}</span>
              <span className="lm-acc-end">
                {row.value}
                <ChevronIcon />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The account home (mockup docs/mockups/account-redesign.html). */
export function AccountDashboard({
  user,
  summary,
}: {
  user: User;
  summary: AccountSummary;
}) {
  return (
    <div className="lm-acc-main">
      <Hero user={user} />
      <Stats summary={summary} />
      {summary.lastOrder ? <LastOrder order={summary.lastOrder} /> : null}
      <Tiles />
      <div className="lm-acc-cols">
        <SettingsCard user={user} />
        <div className="lm-acc-stack">
          <section className="lm-acc-card">
            <div className="lm-acc-card-h">
              <h2>{t("dashboard.sessions")}</h2>
            </div>
            <p className="lm-acc-sub">{t("dashboard.sessionsHint")}</p>
            <LogoutButtons />
          </section>
        </div>
      </div>
    </div>
  );
}

export function AccountDashboardSkeleton() {
  return (
    <div
      className="lm-acc-main"
      aria-busy="true"
      aria-label={t("common.loading")}
    >
      <div className="lm-acc-hero lm-skel-box" />
      <div className="lm-acc-stats">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="lm-skel lm-acc-stat-skel" />
        ))}
      </div>
      <span
        className="lm-skel block"
        style={{ height: 150, borderRadius: 22 }}
      />
    </div>
  );
}
