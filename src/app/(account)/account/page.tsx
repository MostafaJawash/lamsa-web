import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/layout/account-shell";
import { PageChrome } from "@/components/layout/page-chrome";
import {
  AccountDashboard,
  AccountDashboardSkeleton,
} from "@/features/account/components/dashboard";
import { getAccountSummary } from "@/features/account/summary";
import { t } from "@/i18n";
import { ACCOUNT_PATH } from "@/lib/auth/paths";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = {
  title: t("pages.account"),
  robots: { index: false },
};

async function Dashboard() {
  const user = await requireUser(ACCOUNT_PATH);
  if (!user) return <p className="lm-err">{t("auth.account.unavailable")}</p>;
  return <AccountDashboard user={user} summary={await getAccountSummary()} />;
}

/**
 * Account home: identity, the numbers that matter (open orders, favorites, addresses,
 * unread), the latest order with its tracker, shortcuts and security. Each read
 * fails on its own (a blank tile, never a broken page).
 */
export default function AccountPage() {
  return (
    <PageChrome path={ACCOUNT_PATH}>
      <AccountShell home>
        <Suspense fallback={<AccountDashboardSkeleton />}>
          <Dashboard />
        </Suspense>
      </AccountShell>
    </PageChrome>
  );
}
