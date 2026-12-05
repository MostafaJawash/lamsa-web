import { call } from "./support/backend";
import { customer, signIn } from "./support/checkout";
import { backendUp } from "./support/backend";
import { expect, hydrated, test } from "./support/fixtures";

const TITLE = "الأكثر مبيعًا";

test.describe("home best sellers", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test.beforeAll(async () => {
    test.skip(
      !(await backendUp()),
      "needs the backend with demo data at 127.0.0.1:8000",
    );
  });

  test("sits between new arrivals and the categories, in the backend's order, without 'عرض الكل'", async ({
    page,
  }) => {
    await page.goto("/");
    const rail = page.getByRole("region", { name: TITLE });
    await expect(rail.locator(".lm-card").first()).toBeVisible();
    await expect(rail.getByRole("link", { name: "عرض الكل" })).toHaveCount(0);
    expect(await rail.locator(".lm-card").count()).toBeLessThanOrEqual(8);

    const titles = await page
      .locator("main section.lm-sec h2")
      .allTextContents();
    const at = (title: string) => titles.indexOf(title);
    expect(at("وصل حديثاً")).toBeGreaterThanOrEqual(0);
    expect(at(TITLE)).toBe(at("وصل حديثاً") + 1);
    expect(at("تسوّق حسب القسم")).toBe(at(TITLE) + 1);
    expect(at("عروض لفترة محدودة")).toBe(at("تسوّق حسب القسم") + 1);

    const shown = await rail
      .locator(".lm-card-link")
      .evaluateAll((links) =>
        links.map((a) => decodeURIComponent(a.getAttribute("href") ?? "")),
      );
    const api = await call<{ slug: string }[]>(
      "GET",
      "/products/best-sellers?limit=8",
    );
    expect(shown).toEqual(api.map((p) => `/p/${p.slug}`));
  });

  test("a signed-in customer sees their favorites pressed and can toggle hearts here", async ({
    page,
    accounts,
  }) => {
    test.setTimeout(120_000);
    const who = await customer(accounts, "bestsellers");
    const items = await call<{ id: number; slug: string }[]>(
      "GET",
      "/products/best-sellers?limit=8",
    );
    expect(items.length).toBeGreaterThan(1);
    await call("PUT", `/favorites/${items[0].id}`, { token: who.token });

    await signIn(page, who, "/");
    await hydrated(page);
    const rail = page.getByRole("region", { name: TITLE });
    const heart = (id: number) =>
      rail.locator(`button.lm-fav[data-product-id="${id}"]`);

    await expect(heart(items[0].id)).toHaveAttribute("aria-pressed", "true", {
      timeout: 20_000,
    });
    await expect(heart(items[1].id)).toHaveAttribute("aria-pressed", "false");

    await page.waitForLoadState("networkidle");
    await heart(items[1].id).click();
    await expect(page.locator(".lm-toast").first()).toContainText(
      "أُضيف إلى المفضلة",
    );
    // Every heart of that product on the page follows, and the account has it.
    for (const button of await page
      .locator(`button.lm-fav[data-product-id="${items[1].id}"]:visible`)
      .all())
      await expect(button).toHaveAttribute("aria-pressed", "true");
    const saved = await call<{ items: { id: number }[] }>("GET", "/favorites", {
      token: who.token,
    });
    expect(saved.items.map((p) => p.id)).toContain(items[1].id);

    await page.reload();
    await expect(heart(items[1].id)).toHaveAttribute("aria-pressed", "true", {
      timeout: 20_000,
    });
    await heart(items[0].id).click();
    await expect(heart(items[0].id)).toHaveAttribute("aria-pressed", "false");
  });
});
