import { t } from "@/i18n";
import { formatPrice } from "@/lib/format";
import { localMediaUrl } from "@/lib/image-urls";

import type { ProductDetail, Variant } from "./types";
import { imagesFor, priceView } from "./variants";

/**
 * The text of every product share: a port of the app's `productShareText`
 * (lamsa_app/lib/features/catalog/data/share_text.dart), same lines in the same order.
 * Pure: the store links come in as arguments (from the NEXT_PUBLIC_* variables), and a
 * link that is empty is left out.
 */
export type ShareLinks = {
  siteUrl: string;
  /** Google Play, else the App Store; empty while the app is not published. */
  appUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
};

/** `<site>/p/<slug>`, or null while there is no site URL. */
export function productShareUrl(slug: string, siteUrl: string): string | null {
  const base = siteUrl.trim().replace(/\/+$/, "");
  if (!base || !slug) return null;
  return `${base}/p/${encodeURIComponent(slug)}`;
}

/** The colors that can be bought now, without repeats (swatches when there are no variants). */
export function availableColorNames(product: ProductDetail): string[] {
  const names: string[] = [];
  const add = (name: string) => {
    if (name.trim() && !names.includes(name)) names.push(name);
  };
  const colorOptions = product.variant_options.filter(
    (option) => option.type === "color",
  );
  if (colorOptions.length === 0) {
    if (product.in_stock)
      for (const swatch of product.swatches) add(swatch.name);
    return names;
  }
  for (const option of colorOptions) {
    for (const { value } of option.values) {
      const buyable = product.variants.some(
        (variant) =>
          variant.options[option.key] === value &&
          variant.stock_status !== "out",
      );
      if (buyable) add(value);
    }
  }
  return names;
}

/** Whitespace collapsed; cut at a word boundary with "…" when longer than `max`. */
export function shareDescription(
  description: string | null | undefined,
  max = 300,
): string {
  const text = (description ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  const base = space > max / 2 ? cut.slice(0, space) : cut;
  return `${base.trimEnd()}…`;
}

/** The store's closing lines: tagline, website, then each link that is configured. */
export function shareFooter(links: ShareLinks): string {
  const site = links.siteUrl.trim().replace(/\/+$/, "");
  const app = (links.appUrl ?? "").trim();
  const facebook = (links.facebookUrl ?? "").trim();
  const instagram = (links.instagramUrl ?? "").trim();
  return [
    t("share.tagline"),
    site ? t("share.web", { url: site }) : null,
    app ? t("share.app", { url: app }) : null,
    facebook ? t("share.facebook", { url: facebook }) : null,
    instagram ? t("share.instagram", { url: instagram }) : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

/** Gift box: a title line, then "• name × 2 (variant)" per product; empty for other products. */
export function giftBoxContents(product: ProductDetail): string {
  if (product.items.length === 0) return "";
  const lines = product.items.map((item) =>
    [
      "•",
      item.product.name,
      item.quantity > 1 ? `× ${item.quantity}` : null,
      item.variant_label?.trim() ? `(${item.variant_label.trim()})` : null,
    ]
      .filter((part): part is string => part !== null)
      .join(" "),
  );
  return `${t("share.giftContents")}\n${lines.join("\n")}`;
}

export function productShareText(
  product: ProductDetail,
  variant: Variant | null,
  links: ShareLinks,
): string {
  const colors = availableColorNames(product);
  const description = shareDescription(product.description);
  const url = productShareUrl(product.slug, links.siteUrl);
  const price = priceView(product, variant);
  const contents = giftBoxContents(product);
  const body = [
    `${product.name} — ${formatPrice(price.current, product.currency)}`,
    colors.length > 0 ? t("share.colors", { names: colors.join("، ") }) : null,
    description || null,
    contents || null,
    url,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
  return `${body}\n\n${shareFooter(links)}`;
}

/** The product's own picture: the first of the selected variant's gallery, largest size. */
export function shareImageUrl(
  product: ProductDetail,
  variant: Variant | null,
): string | null {
  const best = (
    urls: { large?: string; medium?: string; thumb?: string } | null,
  ) => urls?.large ?? urls?.medium ?? urls?.thumb ?? null;
  for (const image of imagesFor(product, variant)) {
    const url = best(image.urls);
    if (url) return localMediaUrl(url);
  }
  const fallback = best(product.image);
  return fallback ? localMediaUrl(fallback) : null;
}
