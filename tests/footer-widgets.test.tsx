import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppDownload } from "@/components/layout/app-download";
import { SocialLinks } from "@/components/layout/social-links";
import { parseOptionalUrl, parseWhatsappUrl } from "@/lib/env.public";

const EMPTY_STORES = { googlePlay: "", appStore: "" };
const EMPTY_SOCIAL = { instagram: "", facebook: "", whatsapp: "" };

describe("app download badges", () => {
  it("shows both as disabled 'قريبًا' (not links) while the URLs are empty", () => {
    const { container } = render(<AppDownload stores={EMPTY_STORES} />);
    expect(screen.getByText("حمّل تطبيق لمسة")).toBeInTheDocument();
    expect(screen.getAllByText("قريبًا")).toHaveLength(2);
    expect(container.querySelectorAll("a")).toHaveLength(0);
    const soon = container.querySelectorAll(".lm-store-soon");
    expect(soon).toHaveLength(2);
    soon.forEach((badge) =>
      expect(badge).toHaveAttribute("aria-disabled", "true"),
    );
    // The official badge images, greyed out as a whole (CSS), with a separate label.
    expect(screen.getByAltText("Google Play")).toHaveAttribute(
      "src",
      "/brand/google-play-badge-ar.png",
    );
    expect(screen.getByAltText("App Store")).toHaveAttribute(
      "src",
      "/brand/app-store-badge.svg",
    );
    soon.forEach((badge) => {
      expect(badge.querySelector("img")).not.toBeNull();
      expect(badge.querySelector(".lm-store-tag")).toHaveTextContent("قريبًا");
    });
  });

  it("turns a badge into a real link once its URL is set; the other stays disabled", () => {
    const url = "https://play.google.com/store/apps/details?id=sy.lamsa";
    const { container } = render(
      <AppDownload stores={{ googlePlay: url, appStore: "" }} />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAccessibleName("Google Play");
    expect(link).not.toHaveTextContent("قريبًا");
    expect(screen.getAllByText("قريبًا")).toHaveLength(1);
    expect(container.querySelectorAll(".lm-store-soon")).toHaveLength(1);
  });

  it("links both when both are set", () => {
    render(
      <AppDownload
        stores={{
          googlePlay: "https://play.google.com/x",
          appStore: "https://apps.apple.com/y",
        }}
      />,
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.queryByText("قريبًا")).toBeNull();
  });
});

describe("social links", () => {
  it("renders nothing while every URL is empty", () => {
    const { container } = render(<SocialLinks links={EMPTY_SOCIAL} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("hides each icon individually when its own URL is empty", () => {
    render(
      <SocialLinks
        links={{ ...EMPTY_SOCIAL, instagram: "https://instagram.com/lamsa" }}
      />,
    );
    expect(screen.getByText("تابعونا")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "إنستغرام" })).toHaveAttribute(
      "href",
      "https://instagram.com/lamsa",
    );
    expect(screen.queryByRole("link", { name: "فيسبوك" })).toBeNull();
    expect(screen.queryByRole("link", { name: "واتساب" })).toBeNull();
  });

  it("links all three when set, opening safely in a new tab", () => {
    render(
      <SocialLinks
        links={{
          instagram: "https://instagram.com/lamsa",
          facebook: "https://facebook.com/lamsa",
          whatsapp: "https://wa.me/963944000111",
        }}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://instagram.com/lamsa",
      "https://facebook.com/lamsa",
      "https://wa.me/963944000111",
    ]);
    links.forEach((a) => {
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", expect.stringContaining("noopener"));
      expect(a.querySelector("img")?.getAttribute("src")).toMatch(
        /^\/brand\/.+\.(svg|png)$/,
      );
    });
  });
});

describe("env parsing of the new constants", () => {
  it("keeps only absolute http(s) URLs", () => {
    expect(parseOptionalUrl(undefined)).toBe("");
    expect(parseOptionalUrl("  ")).toBe("");
    expect(parseOptionalUrl("not a url")).toBe("");
    expect(parseOptionalUrl("javascript:alert(1)")).toBe("");
    expect(parseOptionalUrl(" https://instagram.com/lamsa ")).toBe(
      "https://instagram.com/lamsa",
    );
  });

  it("turns a bare WhatsApp number into a wa.me link", () => {
    expect(parseWhatsappUrl("+963 944 000 111")).toBe(
      "https://wa.me/963944000111",
    );
    expect(parseWhatsappUrl("https://wa.me/963944000111")).toBe(
      "https://wa.me/963944000111",
    );
    expect(parseWhatsappUrl("")).toBe("");
    expect(parseWhatsappUrl("javascript:1")).toBe("");
  });
});

describe("footer centring", () => {
  const css = readFileSync(
    resolve(import.meta.dirname, "../src/app/globals.css"),
    "utf8",
  );
  const rule = (selector: string) =>
    new RegExp(`\n  ${selector.replace(/[.]/g, "\.")} \{([^}]*)\}`).exec(
      css,
    )?.[1] ?? "";

  it("the brand files exist and badges are not recoloured", () => {
    for (const f of [
      "google-play-badge-ar.png",
      "app-store-badge.svg",
      "instagram.png",
      "facebook.png",
      "whatsapp.svg",
    ]) {
      expect(() =>
        readFileSync(resolve(import.meta.dirname, "../public/brand", f)),
      ).not.toThrow();
    }
    expect(rule(".lm-store-soon .lm-store-img")).toMatch(/grayscale/);
    expect(rule(".lm-store-img")).toMatch(/width:\s*auto/);
  });

  it("centres the app + social block, its headings and its rows", () => {
    expect(rule(".lm-foot-extras")).toMatch(/flex-direction:\s*column/);
    expect(rule(".lm-foot-extras")).toMatch(/align-items:\s*center/);
    expect(rule(".lm-foot-block")).toMatch(/align-items:\s*center/);
    expect(rule(".lm-stores")).toMatch(/justify-content:\s*center/);
    expect(rule(".lm-social")).toMatch(/justify-content:\s*center/);
    expect(rule(".lm-mfoot")).toMatch(/align-items:\s*center/);
  });
});
