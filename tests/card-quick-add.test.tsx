import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ProductCard as ProductCardData } from "@/features/catalog/types";

vi.mock("@/features/favorites/actions", () => ({
  toggleFavoriteForm: async () => {},
}));
vi.mock("@/features/cart/actions", () => ({ addToCartForm: async () => {} }));

import { ProductCard } from "@/components/shared/product-card";

const card = (extra: Partial<ProductCardData> = {}) =>
  ({
    id: 5,
    slug: "p-5",
    name: "منتج",
    type: "simple",
    currency: "SYP",
    brand: null,
    category: { id: 1, name: "c", slug: "c" },
    image: null,
    price: "100.00",
    compare_at_price: null,
    discount_percent: null,
    is_new: false,
    is_on_sale: false,
    in_stock: true,
    swatches: [],
    has_options: false,
    default_variant_id: null,
    is_favorite: false,
    ...extra,
  }) as ProductCardData;

describe("card quick add", () => {
  it("adds a simple product straight from the card", () => {
    const { container } = render(
      <ProductCard product={card()} currentPath="/" />,
    );
    const form = container.querySelector('form[data-lm-form="add"]');
    expect(form).not.toBeNull();
    expect(form?.querySelector('[name="product_id"]')).toHaveValue("5");
    expect(form?.querySelector('[name="variant_id"]')).toHaveValue("");
    expect(screen.getByRole("button", { name: /أضِف منتج/ })).toBeVisible();
  });

  it("adds the default variant of a variable product with one variant", () => {
    const { container } = render(
      <ProductCard
        product={card({ type: "variable", default_variant_id: 9 })}
        currentPath="/"
      />,
    );
    expect(container.querySelector('[name="variant_id"]')).toHaveValue("9");
  });

  it("opens the option picker for a product with options", () => {
    const { container } = render(
      <ProductCard
        product={card({
          type: "variable",
          has_options: true,
          default_variant_id: 9,
        })}
        currentPath="/"
      />,
    );
    expect(container.querySelector('form[data-lm-form="add"]')).toBeNull();
    // A link to the product page without JavaScript; the dialog takes it over.
    const link = container.querySelector("a[data-quick-add]");
    expect(link).toHaveAttribute("href", "/p/p-5");
    expect(link).toHaveAttribute("data-slug", "p-5");
    expect(link).toHaveTextContent("أضِف للسلة");
  });

  it("shows a disabled button when sold out", () => {
    const { container } = render(
      <ProductCard product={card({ in_stock: false })} currentPath="/" />,
    );
    expect(container.querySelector('form[data-lm-form="add"]')).toBeNull();
    expect(screen.getByRole("button", { name: "نفدت الكمية" })).toBeDisabled();
  });
});
