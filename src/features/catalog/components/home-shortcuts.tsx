import Link from "next/link";
import { Suspense } from "react";

import { GiftIcon, GridIcon } from "@/components/shared/icons";
import { ALL_PRODUCTS_HREF, GIFTS_HREF } from "@/config/site";
import { t } from "@/i18n";

import { getGiftsEntry } from "../gifts";

/** The gift boxes shortcut: the backend category's name; hidden when there is no such category. */
async function GiftsShortcut() {
  const gifts = await getGiftsEntry();
  if (!gifts) return null;
  return (
    <Link href={GIFTS_HREF}>
      <GiftIcon />
      {gifts.label}
    </Link>
  );
}

/**
 * Mobile only (the desktop nav already starts with "كل المنتجات" and ends with the gift
 * boxes): two quick links under the search field. "كل المنتجات" is static; the gifts link
 * is a small <Suspense> hole whose slot is the row's second cell, so nothing moves.
 */
export function HomeShortcuts() {
  return (
    <nav
      className="lm-shortcuts md:hidden"
      aria-label={t("layout.shortcuts")}
      data-testid="home-shortcuts"
    >
      <Link href={ALL_PRODUCTS_HREF}>
        <GridIcon />
        {t("nav.allProducts")}
      </Link>
      <Suspense fallback={<span aria-hidden="true" />}>
        <GiftsShortcut />
      </Suspense>
    </nav>
  );
}
