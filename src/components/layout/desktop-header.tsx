import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import {
  BellIcon,
  CartIcon,
  HeartIcon,
  SearchIcon,
} from "@/components/shared/icons";
import { Wordmark } from "@/components/shared/wordmark";
import { t } from "@/i18n";

import { AccountEntry, AccountEntryLive } from "./account-entry";
import { BadgeLive } from "./badge-live";
import { DesktopNav } from "./desktop-nav";
import { HeaderThemeToggle } from "./theme-toggle";

/**
 * Prototype `desktop()` header: `.d-bar` (logo, search in the middle, icons: notifications,
 * favorites, cart, account, theme) and `.d-nav` (starting with "الرئيسية").
 * Session-dependent parts are small <Suspense> holes, so the rest of the header stays
 * in the static shell: the account entry (fallback: the guest entry, same size) and the
 * two count badges (fallback: none; absolutely positioned, so nothing moves).
 */
export function DesktopHeader() {
  return (
    <header className="lm-dhead max-md:hidden">
      <div className="lm-dbar">
        <Link href="/" className="lm-logo" aria-label={t("pages.home")}>
          <Wordmark />
        </Link>
        <Form action="/search" role="search" className="lm-search">
          <SearchIcon />
          <input
            name="q"
            type="search"
            placeholder={t("layout.searchPlaceholder")}
            aria-label={t("layout.search")}
            enterKeyHint="search"
            autoComplete="off"
          />
          <button type="submit" className="lm-btn primary sm">
            {t("layout.searchSubmit")}
          </button>
        </Form>
        <div className="lm-dicons">
          <Link href="/account/notifications" className="lm-icon-btn lm-stack">
            <BellIcon />
            <span>{t("layout.notifications")}</span>
            <Suspense fallback={null}>
              <BadgeLive kind="notifications" />
            </Suspense>
          </Link>
          <Link href="/favorites" className="lm-icon-btn lm-stack">
            <HeartIcon />
            <span>{t("layout.favorites")}</span>
            <Suspense fallback={null}>
              <BadgeLive kind="favorites" />
            </Suspense>
          </Link>
          <Link href="/cart" className="lm-icon-btn lm-stack">
            <CartIcon />
            <span>{t("layout.cart")}</span>
            <Suspense fallback={null}>
              <BadgeLive kind="cart" />
            </Suspense>
          </Link>
          <Suspense fallback={<AccountEntry firstName={null} />}>
            <AccountEntryLive />
          </Suspense>
          <HeaderThemeToggle />
        </div>
      </div>
      <DesktopNav />
    </header>
  );
}
