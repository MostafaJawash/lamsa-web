import Link from "next/link";

import { BellIcon } from "@/components/shared/icons";
import { Wordmark } from "@/components/shared/wordmark";
import { t } from "@/i18n";

import { BackButton } from "./back-button";

/**
 * Prototype `mobile()` header (`.m-head`): the logo on home (`title` null), otherwise the
 * page title, with a back button on non-root pages. No hooks, so server pages and the
 * client error boundary can both render it. Rendered by `PageChrome`, once per page.
 * The one icon on the end side is the notifications bell (search is the field on Home);
 * its unread count comes in as `badge` (a server-rendered node, the error page has none).
 */
export function MobileHeaderBar({
  title,
  isRoot,
  badge = null,
}: {
  title: string | null;
  isRoot: boolean;
  badge?: React.ReactNode;
}) {
  const bell = (
    <Link href="/account/notifications" className="lm-icon-btn lm-stack">
      <BellIcon />
      <span>{t("layout.notifications")}</span>
      {badge}
    </Link>
  );
  if (title === null) {
    return (
      <header className="lm-mhead md:hidden">
        <Link href="/" className="lm-logo" aria-label={t("pages.home")}>
          <Wordmark />
        </Link>
        <span className="sp" />
        {bell}
      </header>
    );
  }
  return (
    <header className="lm-mhead md:hidden">
      {isRoot ? null : <BackButton label={t("layout.back")} />}
      <span
        className="lm-mtitle"
        style={isRoot ? { paddingInline: 6 } : undefined}
      >
        {title}
      </span>
      {bell}
    </header>
  );
}
