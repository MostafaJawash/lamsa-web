import type { Route } from "next";
import { Suspense } from "react";

import { siteConfig } from "@/config/site";
import { t } from "@/i18n";

import { AccountNav } from "./account-nav";
import { BadgeLive } from "./badge-live";

const FAVORITES: Route = "/favorites";

/**
 * Account pages: the account navigation next to the page (a sticky card with icons on
 * desktop, a row of pills above the page on phones; on the account home itself phones get
 * no navigation, the page's own tiles lead everywhere). Rendered inside `PageChrome` by
 * each account page.
 * Auth: src/proxy.ts redirects guests optimistically from the cookies; pages that read
 * user data call requireUser() (src/lib/auth/user.ts) inside <Suspense>.
 */
export function AccountShell({
  children,
  home = false,
}: {
  children: React.ReactNode;
  /** The account home (dashboard): no navigation bar on phones. */
  home?: boolean;
}) {
  const [overview, ...rest] = siteConfig.accountNav;
  const items = [
    { href: overview.href, label: t("dashboard.navHome") },
    ...rest
      .filter((item) => item.href !== "/account/settings")
      .map((item) => ({ href: item.href, label: t(item.labelKey) })),
    { href: FAVORITES, label: t("dashboard.navFavorites") },
    ...rest
      .filter((item) => item.href === "/account/settings")
      .map((item) => ({ href: item.href, label: t(item.labelKey) })),
  ];
  return (
    <div className="lm-acc-layout">
      <nav
        aria-label={t("nav.account")}
        className={home ? "lm-acc-nav home" : "lm-acc-nav"}
      >
        <AccountNav
          items={items}
          notificationsBadge={
            <Suspense fallback={null}>
              <BadgeLive kind="notifications" />
            </Suspense>
          }
        />
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
