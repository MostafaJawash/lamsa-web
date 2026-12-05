import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductCard } from "@/features/catalog/types";

const api = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
vi.mock("@/lib/api/client", () => ({
  publicApi: { GET: api.get },
  pageTimeout: () => undefined,
  unwrap: (request: Promise<unknown>) => request,
}));
// The heart is a real form around a server action; the action itself is not under test.
vi.mock("@/features/favorites/actions", () => ({
  toggleFavoriteForm: async () => {},
}));

import { BestSellersSection } from "@/features/catalog/components/home-sections";
import { BEST_SELLERS_LIMIT, getBestSellers } from "@/features/catalog/queries";

const card = (id: number, name: string, extra: Partial<ProductCard> = {}) =>
  ({
    id,
    slug: `p-${id}`,
    name,
    type: "simple",
    currency: "SYP",
    brand: null,
    category: null,
    image: null,
    price: "10.00",
    compare_at_price: null,
    discount_percent: null,
    is_new: false,
    is_on_sale: false,
    in_stock: true,
    swatches: [],
    is_favorite: false,
    ...extra,
  }) as unknown as ProductCard;

function respond(items: ProductCard[]) {
  api.get.mockResolvedValue(items);
}

async function renderSection() {
  const element = await BestSellersSection({ currentPath: "/" });
  return render(<>{element}</>);
}

beforeEach(() => {
  api.get.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getBestSellers", () => {
  it("asks the public endpoint for 8 items and keeps the backend's order", async () => {
    respond([card(3, "ج"), card(1, "أ"), card(2, "ب")]);
    const result = await getBestSellers();
    expect(BEST_SELLERS_LIMIT).toBe(8);
    expect(api.get).toHaveBeenCalledWith(
      "/products/best-sellers",
      expect.objectContaining({ params: { query: { limit: 8 } } }),
    );
    expect(result.status).toBe("ok");
    if (result.status === "ok")
      expect(result.data.map((p) => p.id)).toEqual([3, 1, 2]);
  });

  it("is empty for an empty list and unavailable when the request fails", async () => {
    respond([]);
    expect((await getBestSellers()).status).toBe("empty");
    api.get.mockRejectedValue(new Error("boom"));
    expect((await getBestSellers()).status).toBe("unavailable");
  });
});

describe("BestSellersSection", () => {
  it("renders the titled rail with the products in the fetched order", async () => {
    respond([card(7, "سبعة"), card(2, "اثنان"), card(9, "تسعة")]);
    await renderSection();
    const section = screen.getByRole("region", { name: "الأكثر مبيعًا" });
    expect(
      within(section).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("الأكثر مبيعًا");
    const names = [
      ...section.querySelectorAll(".lm-rail .lm-card .c-name"),
    ].map((el) => el.textContent);
    expect(names).toEqual(["سبعة", "اثنان", "تسعة"]);
    const links = [...section.querySelectorAll("a.lm-card-link")].map((a) =>
      a.getAttribute("href"),
    );
    expect(links).toEqual(["/p/p-7", "/p/p-2", "/p/p-9"]);
  });

  it("has no 'see all' link", async () => {
    respond([card(1, "أ")]);
    await renderSection();
    const section = screen.getByRole("region", { name: "الأكثر مبيعًا" });
    expect(within(section).queryByText("عرض الكل")).toBeNull();
    expect(section.querySelector("a.lm-more")).toBeNull();
    // The only links are the product cards'.
    for (const a of section.querySelectorAll("a"))
      expect(a.getAttribute("href")).toMatch(/^\/p\//);
  });

  it("renders nothing when the list is empty", async () => {
    respond([]);
    const { container } = await renderSection();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the request fails", async () => {
    api.get.mockRejectedValue(new Error("backend down"));
    const { container } = await renderSection();
    expect(container).toBeEmptyDOMElement();
  });

  it("hearts are server-rendered neutral, whatever the card's is_favorite says", async () => {
    // The list is cached and shared (anonymous request), so the card's own flag is never
    // trusted for display: the client controller marks the signed-in visitor's favorites.
    respond([card(1, "أ", { is_favorite: true }), card(2, "ب")]);
    await renderSection();
    const hearts = screen
      .getByRole("region", { name: "الأكثر مبيعًا" })
      .querySelectorAll('form[data-lm-form="fav"] button[data-product-id]');
    expect([...hearts].map((h) => h.getAttribute("data-product-id"))).toEqual([
      "1",
      "2",
    ]);
    for (const heart of hearts)
      expect(heart).toHaveAttribute("aria-pressed", "false");
  });
});
