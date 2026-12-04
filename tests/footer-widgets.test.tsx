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
    expect(container).toHaveTextContent("Google Play");
    expect(container).toHaveTextContent("App Store");
  });

  it("turns a badge into a real link once its URL is set; the other stays disabled", () => {
    const url = "https://play.google.com/store/apps/details?id=sy.lamsa";
    const { container } = render(
      <AppDownload stores={{ googlePlay: url, appStore: "" }} />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveTextContent("Google Play");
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
      expect(a.querySelector("svg")).not.toBeNull();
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
