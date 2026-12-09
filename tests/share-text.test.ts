import { describe, expect, it } from "vitest";

import {
  availableColorNames,
  productShareText,
  productShareUrl,
  shareDescription,
  shareFooter,
  shareImageUrl,
} from "@/features/catalog/share-text";
import type { ProductDetail } from "@/features/catalog/types";

const urls = (name: string) => ({
  thumb: `https://m/${name}_thumb.webp`,
  medium: `https://m/${name}_medium.webp`,
  large: `https://m/${name}_large.webp`,
});

const product = (extra: Record<string, unknown> = {}) =>
  ({
    id: 1,
    slug: "rose box",
    name: "علبة الورد",
    currency: "SYP",
    price: "150000.00",
    current_price: "150000.00",
    sale_price: null,
    description: "علبة\n  هدايا   أنيقة",
    in_stock: true,
    swatches: [],
    variant_options: [],
    variants: [],
    items: [],
    images: [],
    image: urls("card"),
    ...extra,
  }) as unknown as ProductDetail;

const LINKS = {
  siteUrl: "https://lamsa.example/",
  appUrl: "",
  instagramUrl: "https://instagram.com/lamsa",
  facebookUrl: "",
};

describe("product share text", () => {
  it("builds the link from the site url", () => {
    expect(productShareUrl("rose box", "https://lamsa.example//")).toBe(
      "https://lamsa.example/p/rose%20box",
    );
    expect(productShareUrl("x", " ")).toBeNull();
  });

  it("leaves out the footer links that are not configured", () => {
    expect(shareFooter(LINKS)).toBe(
      [
        "متجر لمسة معك لإضافة لمسة جمال",
        "زورونا على الموقع: https://lamsa.example",
        "وعلى إنستغرام: https://instagram.com/lamsa",
      ].join("\n"),
    );
  });

  it("composes name, price, description, link and footer", () => {
    expect(productShareText(product(), null, LINKS)).toBe(
      [
        "علبة الورد — 150,000 ل.س",
        "علبة هدايا أنيقة",
        "https://lamsa.example/p/rose%20box",
        "",
        shareFooter(LINKS),
      ].join("\n"),
    );
  });

  it("lists the contents of a gift box", () => {
    const text = productShareText(
      product({
        items: [
          {
            product: { name: "أحمر شفاه" },
            quantity: 2,
            variant_label: "وردي",
          },
          { product: { name: "مرآة" }, quantity: 1, variant_label: null },
        ],
      }),
      null,
      LINKS,
    );
    expect(text).toContain("تحتوي العلبة على:\n• أحمر شفاه × 2 (وردي)\n• مرآة");
  });

  it("names only the colors that can be bought", () => {
    const withVariants = product({
      variant_options: [
        {
          key: "color",
          type: "color",
          values: [{ value: "أحمر" }, { value: "أزرق" }],
        },
      ],
      variants: [
        { options: { color: "أحمر" }, stock_status: "in_stock" },
        { options: { color: "أزرق" }, stock_status: "out" },
      ],
    });
    expect(availableColorNames(withVariants)).toEqual(["أحمر"]);
    expect(
      availableColorNames(
        product({
          swatches: [{ name: "ذهبي", hex: "#d4af37" }],
          in_stock: false,
        }),
      ),
    ).toEqual([]);
  });

  it("cuts a long description at a word", () => {
    const long = `${"كلمة ".repeat(100)}`;
    const cut = shareDescription(long, 50);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(51);
  });

  it("shares the product's own picture, the largest size", () => {
    expect(shareImageUrl(product(), null)).toBe("https://m/card_large.webp");
    expect(shareImageUrl(product({ image: null }), null)).toBeNull();
  });
});
