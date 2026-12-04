import { expect, test, type Page } from "@playwright/test";

const API_HEALTH = "http://127.0.0.1:8000/health";

async function backendUp(): Promise<boolean> {
  try {
    return (await fetch(API_HEALTH, { signal: AbortSignal.timeout(2_000) })).ok;
  } catch {
    return false;
  }
}

const SYSTEM_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Arabic", Arial, sans-serif';

async function fontFamily(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
}

/** Scrolls to the very bottom of the page and waits for the position to settle. */
async function scrollToEnd(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(150);
}

for (const width of [360, 390, 414]) {
  test.describe(`Home at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true });

    test("scrollers reach both screen edges: no dead strip, no sideways scroll", async ({
      page,
    }) => {
      test.skip(!(await backendUp()), "needs the backend with demo data");
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await expect(page.locator(".lm-rail").first()).toBeVisible();

      const m = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const scrollers = [
          ...document.querySelectorAll(".lm-banners, .lm-rail, .lm-brand-row"),
        ].filter((el) => (el as HTMLElement).offsetParent !== null);
        return {
          vw: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          scrollers: scrollers.map((el) => ({
            name: el.className,
            left: box(el).left,
            right: box(el).right,
            // RTL: the first item starts at the right page margin.
            firstRight: box(el.children[0]).right,
          })),
        };
      });
      expect(m.scrollers.length).toBeGreaterThanOrEqual(3);
      expect(m.scrollWidth).toBeLessThanOrEqual(m.vw);
      expect(m.bodyScrollWidth).toBeLessThanOrEqual(m.vw);
      for (const s of m.scrollers) {
        // Edge to edge: content scrolling out is clipped by the screen, not 14px short.
        expect(s.left, s.name).toBe(0);
        expect(s.right, s.name).toBe(m.vw);
        // At rest the first item keeps the 14px page margin (nothing shifted).
        expect(Math.round(s.firstRight), s.name).toBe(m.vw - 14);
      }
    });
  });
}

test.describe("quick shortcuts", () => {
  test.beforeAll(async () => {
    test.skip(!(await backendUp()), "needs the backend with demo data");
  });

  test("mobile: two links under the search field", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      locale: "ar",
    });
    const page = await context.newPage();
    await page.goto("/");
    const nav = page.getByTestId("home-shortcuts");
    await expect(nav.getByRole("link")).toHaveCount(2);
    await expect(nav.getByRole("link").nth(0)).toHaveText("كل المنتجات");
    await expect(nav.getByRole("link").nth(0)).toHaveAttribute(
      "href",
      "/products",
    );
    await expect(nav.getByRole("link").nth(1)).toHaveText("علبة هدايا");
    await expect(nav.getByRole("link").nth(1)).toHaveAttribute(
      "href",
      "/c/demo-gifts",
    );

    // Right under the search field, above the banners, inside the first screen.
    const search = await page.locator(".lm-msearch").boundingBox();
    const box = await nav.boundingBox();
    const banners = await page.locator(".lm-banners").first().boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(search!.y + search!.height);
    expect(box!.y + box!.height).toBeLessThanOrEqual(banners!.y);
    expect(box!.y + box!.height).toBeLessThan(844);
    expect(box!.height).toBeGreaterThanOrEqual(44);

    await nav.getByRole("link").nth(0).click();
    await expect(page).toHaveURL(/\/products$/, { timeout: 30_000 });
    await context.close();
  });

  test("the gifts shortcut leads to the gifts list", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      locale: "ar",
    });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByTestId("home-shortcuts").getByRole("link").nth(1).click();
    await expect(page).toHaveURL(/\/c\/demo-gifts$/, { timeout: 30_000 });
    await context.close();
  });

  test("desktop: not duplicated (the nav already has both)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("home-shortcuts")).toBeHidden();
    const nav = page.getByRole("navigation", { name: "القائمة الرئيسية" });
    await expect(nav.locator('a[href="/products"]')).toBeVisible();
  });
});

test.describe("system font", () => {
  test("everything renders in the system stack; no web font is requested", async ({
    page,
  }) => {
    const fontRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/__nextjs_font/")) return; // dev overlay only
      if (
        request.resourceType() === "font" ||
        /\.(woff2?|ttf|otf)(\?|$)/.test(request.url())
      ) {
        fontRequests.push(request.url());
      }
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);

    expect(await fontFamily(page, "body")).toBe(SYSTEM_STACK);
    expect(await fontFamily(page, ".lm-sec-h h2")).toBe(SYSTEM_STACK);
    // The banner title (it used to be Reem Kufi).
    expect(await fontFamily(page, ".lm-banner .bt")).toBe(SYSTEM_STACK);
    expect(await fontFamily(page, "main button")).toBe(SYSTEM_STACK);
    // No @font-face of ours at all (Next's own dev overlay has its own, `__nextjs-*`).
    expect(
      await page.evaluate(
        () =>
          [...document.fonts].filter((f) => !f.family.startsWith("__nextjs-"))
            .length,
      ),
    ).toBe(0);
    expect(fontRequests).toEqual([]);
    expect(await page.locator("html").getAttribute("class")).toBe("h-full");
  });

  test("the logo is still the SVG wordmark", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.locator(".lm-logo svg.lm-wordmark").first(),
    ).toBeAttached();
  });
});

test.describe("footer: desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("badges are 'قريبًا' and the theme switch is a big labelled control", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const footer = page.locator("footer.lm-dfoot");
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.locator(".lm-store-soon")).toHaveCount(2);
    await expect(footer.locator(".lm-store-soon").first()).toContainText(
      "قريبًا",
    );
    await expect(footer.locator("a.lm-store")).toHaveCount(0);
    // No social URL configured in the e2e build: nothing at all.
    await expect(footer.locator(".lm-social")).toHaveCount(0);
    await expect(page.locator(".lm-mfoot")).toBeHidden();

    const toggle = footer.getByTestId("theme-toggle");
    await expect(toggle).toContainText("المظهر");
    const box = await toggle.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(120);
    expect(
      await toggle.locator(".lm-tt-track .lm-ic").first().boundingBox(),
    ).toMatchObject({ width: 20, height: 20 });
  });
});

test.describe("footer: mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const path of ["/", "/categories", "/brands", "/cart"]) {
    test(`${path}: at the end of the page, scrolls with it, clear of the tabbar`, async ({
      page,
    }) => {
      test.skip(
        path !== "/" && !(await backendUp()),
        "needs the backend with demo data",
      );
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const footer = page.locator("footer.lm-mfoot");
      await expect(footer).toBeAttached();
      await expect(page.locator("footer.lm-dfoot")).toBeHidden();

      // Not fixed/sticky: it moves with the page.
      expect(await footer.evaluate((el) => getComputedStyle(el).position)).toBe(
        "static",
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      const before = (await footer.boundingBox())!.y;
      await scrollToEnd(page);
      const after = (await footer.boundingBox())!.y;
      const scrollable = await page.evaluate(
        () => document.documentElement.scrollHeight > innerHeight,
      );
      if (scrollable) expect(after).toBeLessThan(before);
      else expect(after).toBe(before);

      // Content: both "coming soon" badges and the labelled theme switch.
      await expect(footer.locator(".lm-store-soon")).toHaveCount(2);
      await expect(footer.getByTestId("theme-toggle")).toBeVisible();
      await expect(footer.locator(".lm-social")).toHaveCount(0);

      // At the end of the page everything (down to the copyright line) is above the
      // tabbar and the footer is the last thing in the page content.
      const tabbar = (await page.locator(".lm-tabbar").boundingBox())!;
      const copy = (await footer.locator(".lm-mfoot-copy").boundingBox())!;
      const toggle = (await footer.getByTestId("theme-toggle").boundingBox())!;
      expect(copy.y + copy.height).toBeLessThanOrEqual(tabbar.y);
      expect(toggle.y + toggle.height).toBeLessThanOrEqual(tabbar.y);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      // Page end: nothing is hidden under the tabbar beyond the footer's own padding.
      const footerBox = (await footer.boundingBox())!;
      expect(footerBox.y + footerBox.height).toBeGreaterThanOrEqual(
        tabbar.y + tabbar.height - 1,
      );
    });
  }

  test("the mobile theme switch works and survives a reload", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const toggle = page.locator("footer.lm-mfoot").getByTestId("theme-toggle");
    await scrollToEnd(page);
    const box = (await toggle.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("footer.lm-mfoot").getByTestId("theme-toggle").click();
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-theme",
      "dark",
    );
  });

  test("the toggle's thumb sits under the active mark (sun, then moon)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const toggle = page.locator("footer.lm-mfoot").getByTestId("theme-toggle");
    await scrollToEnd(page);
    const x = async (selector: string) =>
      (await toggle.locator(selector).first().boundingBox())!.x;
    const sunX = (await toggle.locator(".lm-ic").first().boundingBox())!.x;
    const moonX = (await toggle.locator(".lm-ic").last().boundingBox())!.x;
    // RTL: the sun is at the inline start (right), the moon at the end (left).
    expect(sunX).toBeGreaterThan(moonX);
    const light = await x(".lm-tt-thumb");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    expect(await x(".lm-tt-thumb")).toBeLessThan(light);
  });
});
