import { cacheLife } from "next/cache";

import { t } from "@/i18n";
import { formatYearArabic } from "@/lib/format";

import { AppDownload } from "./app-download";
import { SocialLinks } from "./social-links";
import { ThemeToggle } from "./theme-toggle";

/** The current year, cached so the footer stays part of the static shell. */
async function currentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

/**
 * Site footer, on every page (it lives in the shell). Two renderings, one shown per
 * breakpoint by CSS: the prototype `.d-foot` from 768px, and `.lm-mfoot` below it, which
 * the mobile app never had: the app badges, "تابعونا" and the theme switch, at the very
 * end of the page content (it scrolls with the page; the fixed tabbar sits over its
 * bottom padding, never over the content).
 */
export async function Footer() {
  const year = formatYearArabic(await currentYear());
  return (
    <>
      <footer className="lm-dfoot max-md:hidden">
        <div className="lm-foot-extras">
          <AppDownload />
          <SocialLinks />
        </div>
        <span>{t("layout.copyright", { year })}</span>
        <span>{t("layout.shippingReturns")}</span>
        <span>{t("layout.contact")}</span>
        <span>{t("layout.cashOnDelivery")}</span>
        <ThemeToggle />
      </footer>
      <footer className="lm-mfoot md:hidden" aria-label={t("layout.footer")}>
        <AppDownload />
        <SocialLinks />
        <ThemeToggle />
        <p className="lm-mfoot-copy">{t("layout.copyright", { year })}</p>
      </footer>
    </>
  );
}
