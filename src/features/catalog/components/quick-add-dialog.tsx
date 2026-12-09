"use client";

import { clsx as cn } from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Amount } from "@/components/shared/price";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { addToCart } from "@/features/cart/actions";
import { badgeStore } from "@/features/cart/badge-store";
import { cartErrorText } from "@/features/cart/lines";
import { showToast } from "@/features/cart/toast";
import { t } from "@/i18n";
import { formatPrice } from "@/lib/format";

import { loadQuickAddProduct } from "../actions";
import type { ProductDetail } from "../types";
import {
  defaultVariantId,
  findVariant,
  pickVariant,
  priceView,
  stockView,
  variantForValue,
} from "../variants";

const SELECTOR = "[data-quick-add]";

/** The options and the add button of one product (remounted per product). */
function QuickAddForm({
  product,
  onDone,
}: {
  product: ProductDetail;
  onDone: () => void;
}) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(defaultVariantId(product));
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();

  const variant = findVariant(product, variantId);
  const price = priceView(product, variant);
  const stock = stockView(product, variant);
  const out = stock.status === "out";

  const add = () => {
    if (adding || out) return;
    const data = new FormData();
    data.set("product_id", String(product.id));
    data.set("variant_id", variant ? String(variant.id) : "");
    data.set("quantity", "1");
    data.set("slug", product.slug);
    data.set("js", "1");
    setError(null);
    startAdding(async () => {
      let result;
      try {
        result = await addToCart(data);
      } catch {
        setError(t("errors.generic"));
        return;
      }
      if (!result.ok) {
        setError(cartErrorText(result.error));
        return;
      }
      badgeStore.set(result.counts);
      onDone();
      showToast(
        {
          text: t("toast.cartAdded"),
          action: { label: t("toast.cartAction"), href: "/cart" },
        },
        (href) => router.push(href),
      );
    });
  };

  return (
    <>
      {product.variant_options.map((option) => {
        const selected = variant?.options[option.key] ?? null;
        const color = option.type === "color";
        return (
          <div key={option.key} className="lm-opt">
            <div className="lm-opt-h">
              {option.label}: <b>{selected ?? ""}</b>
            </div>
            <div
              className={color ? "lm-swatches" : "lm-sizes"}
              role="radiogroup"
              aria-label={option.label}
            >
              {option.values.map((v) => {
                const target = variantForValue(
                  product,
                  variant,
                  option.key,
                  v.value,
                );
                const na = !target || target.stock_status === "out";
                const pick = () => {
                  const picked = pickVariant(
                    product,
                    variant,
                    option.key,
                    v.value,
                  );
                  if (picked) {
                    setVariantId(picked.id);
                    setError(null);
                  }
                };
                return color ? (
                  <button
                    key={v.value}
                    type="button"
                    role="radio"
                    aria-checked={selected === v.value}
                    className={cn(
                      "lm-sw",
                      selected === v.value && "on",
                      na && "na",
                    )}
                    style={{ "--c": v.hex ?? "#ccc" } as React.CSSProperties}
                    aria-label={
                      na ? `${v.value} ${t("product.outShort")}` : v.value
                    }
                    title={v.value}
                    onClick={pick}
                  />
                ) : (
                  <button
                    key={v.value}
                    type="button"
                    role="radio"
                    aria-checked={selected === v.value}
                    className={cn(
                      "lm-size",
                      selected === v.value && "on",
                      na && "na",
                    )}
                    onClick={pick}
                  >
                    <span dir="ltr">{v.value}</span>
                    {target ? (
                      <small
                        data-unavailable-suffix={
                          na ? ` ${t("product.outShort")}` : undefined
                        }
                      >
                        <span className="lm-num" dir="ltr">
                          {formatPrice(target.current_price, product.currency)}
                        </span>
                      </small>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="lm-p-price">
        {price.regular ? (
          <s>
            <Amount value={price.regular} currency={product.currency} />
          </s>
        ) : null}
        <b className={cn("lm-now", price.regular && "sale")}>
          <Amount value={price.current} currency={product.currency} />
        </b>
      </div>
      <div
        className={cn(
          "lm-avail",
          out ? "no" : stock.status === "low" ? "low" : "ok",
        )}
        role="status"
      >
        {out
          ? t("product.out")
          : stock.status === "low" && stock.left
            ? t("product.low", { n: stock.left })
            : t("product.inStock")}
      </div>
      {error ? (
        <p className="lm-err" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="lm-btn primary"
        disabled={out || adding}
        aria-busy={adding}
        onClick={add}
      >
        {out ? t("product.out") : t("product.addToCart")}
      </button>
    </>
  );
}

/**
 * One dialog for every card (not one per card): the card's "أضِف للسلة" of a product with
 * options is a plain link to the product page, which this component intercepts with
 * JavaScript (event delegation, capture phase, like the delete-address dialog) to open the
 * option picker instead; the options come from the cached product detail.
 */
export function QuickAddDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLElement>(SELECTOR);
      const slug = link?.dataset.slug;
      if (!link || !slug) return;
      event.preventDefault();
      event.stopPropagation();
      const mine = ++request.current;
      setName(link.dataset.name ?? "");
      setProduct(null);
      setFailed(false);
      setOpen(true);
      loadQuickAddProduct(slug)
        .then((loaded) => {
          if (request.current !== mine) return;
          if (loaded) setProduct(loaded);
          else setFailed(true);
        })
        .catch(() => {
          if (request.current === mine) setFailed(true);
        });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="gap-3 rounded-[18px] border border-line bg-surface p-5 text-ink ring-0 sm:max-w-[400px]"
      >
        <DialogTitle className="font-display text-lg font-semibold">
          {product?.name ?? name}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t("card.chooseOptions")}
        </DialogDescription>
        {product ? (
          <QuickAddForm
            key={product.id}
            product={product}
            onDone={() => setOpen(false)}
          />
        ) : failed ? (
          <p className="lm-err" role="alert">
            {t("errors.generic")}
          </p>
        ) : (
          <p aria-busy="true" className="text-ink-muted">
            {t("common.loading")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
