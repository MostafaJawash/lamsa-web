import Link from "next/link";

import type { ProductCard as ProductCardData } from "@/features/catalog/types";
import { addToCartForm } from "@/features/cart/actions";
import { HeartForm } from "@/features/favorites/components/heart-form";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

import { CartIcon } from "./icons";
import { BackendImage } from "./backend-image";
import { Price } from "./price";
import { ProductSilhouette } from "./product-art";

/** Card widths: rail columns are 146px on mobile, up to 190px on desktop. */
export const CARD_IMAGE_SIZES = "(max-width: 767px) 146px, 190px";

/**
 * Discount badge, e.g. "−25٪" (U+2212 minus, Arabic percent sign as in the prototype),
 * as an isolated LTR run so the sign stays in front of the number inside RTL text.
 */
export function DiscountBadge({ percent }: { percent: number }) {
  return (
    <i className="lm-bd off lm-num" dir="ltr">
      {t("card.discount", { percent })}
    </i>
  );
}

type ProductCardProps = {
  product: ProductCardData;
  /** Where the visitor is now: the heart comes back here without JavaScript. */
  currentPath: string;
  /** Favorite state when known on the server (favorites page); else the controller sets it. */
  favorite?: boolean;
  /** Load the image early (cards above the fold, e.g. the LCP image on mobile). */
  preload?: boolean;
};

/**
 * "أضِف للسلة" on every card. A product that needs a choice (several variants) gets a
 * link to its page that the layout's quick-add dialog turns into the option picker with
 * JavaScript; every other one is a real form (works without JavaScript, like the heart):
 * with JavaScript the layout's controller adds it, shows the toast and updates the badge.
 * Sold out: the button is disabled.
 */
function QuickAdd({
  product,
  currentPath,
}: {
  product: ProductCardData;
  currentPath: string;
}) {
  if (!product.in_stock) {
    return (
      <button type="button" className="lm-btn ghost sm lm-card-add" disabled>
        {t("card.soldOut")}
      </button>
    );
  }
  const variantId = product.default_variant_id ?? null;
  const needsChoice =
    product.has_options === true ||
    (product.type === "variable" && variantId === null);
  if (needsChoice) {
    return (
      <Link
        href={`/p/${encodeURIComponent(product.slug)}`}
        className="lm-btn primary sm lm-card-add"
        data-quick-add=""
        data-slug={product.slug}
        data-name={product.name}
        aria-label={t("card.addToCartLabel", { name: product.name })}
      >
        <CartIcon />
        {t("card.addToCart")}
      </Link>
    );
  }
  return (
    <form
      action={addToCartForm}
      data-lm-form="add"
      className="lm-card-add-form"
    >
      <input type="hidden" name="product_id" value={product.id} />
      <input type="hidden" name="variant_id" value={variantId ?? ""} />
      <input type="hidden" name="quantity" value="1" />
      <input type="hidden" name="slug" value={product.slug} />
      <input type="hidden" name="next" value={currentPath} />
      <button
        type="submit"
        className="lm-btn primary sm lm-card-add"
        aria-label={t("card.addToCartLabel", { name: product.name })}
      >
        <CartIcon />
        {t("card.addToCart")}
      </button>
    </form>
  );
}

/**
 * Prototype `card()`. The whole card links to the product; the heart sits on top.
 * Server-only and cacheable (no visitor data): the image fallback works without client
 * code (see BackendImage), and the heart is a form whose state the one client
 * controller fills in (see HeartForm).
 */
export function ProductCard({
  product,
  currentPath,
  favorite = false,
  preload = false,
}: ProductCardProps) {
  const soldOut = !product.in_stock;
  return (
    <article className={cn("lm-card", soldOut && "out")}>
      <Link
        href={`/p/${encodeURIComponent(product.slug)}`}
        className="lm-card-link"
      >
        <span className="lm-art">
          <ProductSilhouette />
          {product.image ? (
            <BackendImage
              urls={product.image}
              alt={product.name}
              sizes={CARD_IMAGE_SIZES}
              priority={preload}
            />
          ) : null}
        </span>
        <span className="lm-badges">
          {product.is_new ? (
            <i className="lm-bd new">{t("card.isNew")}</i>
          ) : null}
          {product.discount_percent ? (
            <DiscountBadge percent={product.discount_percent} />
          ) : null}
          {soldOut ? <i className="lm-bd na">{t("card.soldOut")}</i> : null}
        </span>
        {product.brand ? (
          <span className="c-brand">{product.brand.name}</span>
        ) : null}
        <span className="c-name">{product.name}</span>
        <span className="c-price">
          <Price
            price={product.price}
            compareAt={product.compare_at_price}
            currency={product.currency}
          />
        </span>
        {product.swatches.length > 0 ? (
          <span className="c-dots" role="img" aria-label={t("card.colors")}>
            {product.swatches.map((swatch) => (
              <i
                key={`${swatch.hex}-${swatch.name}`}
                title={swatch.name}
                style={{ background: swatch.hex }}
              />
            ))}
          </span>
        ) : null}
      </Link>
      <HeartForm
        productId={product.id}
        slug={product.slug}
        next={currentPath}
        pressed={favorite}
      />
      <QuickAdd product={product} currentPath={currentPath} />
    </article>
  );
}
