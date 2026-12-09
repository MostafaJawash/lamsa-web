import type { Metadata, Viewport } from "next";

import { DeferredToaster } from "@/components/layout/deferred-toaster";
import { SiteShell } from "@/components/layout/site-shell";
import { IMAGE_FALLBACK_SCRIPT } from "@/components/shared/backend-image";
import { siteConfig } from "@/config/site";
import { defaultLocale, getDirection, t } from "@/i18n";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  openGraph: {
    type: "website",
    locale: "ar_AR",
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  // Light by default for everyone; the theme script / toggle updates this tag for dark.
  themeColor: siteConfig.themeColor.light,
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  // Content may extend under notches; the mobile header and tabbar pad with env(safe-area-inset-*).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={defaultLocale}
      dir={getDirection(defaultLocale)}
      className="h-full"
      data-scroll-behavior="smooth"
      // The head script may set data-theme="dark" before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {/* Hides failed backend images so their fallback shows (non-blocking module). */}
        <script
          type="module"
          dangerouslySetInnerHTML={{ __html: IMAGE_FALLBACK_SCRIPT }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          {t("nav.skipToContent")}
        </a>
        {/*
          Without JavaScript, content streamed into a <Suspense> hole stays hidden. The
          flash toast (a fixed overlay, see CommerceLive) is the one such part a form
          posted without JavaScript needs to show.
        */}
        <noscript>
          <style>{`div[hidden][id^="S:"]:has(.lm-toast.lm-static){display:block!important}`}</style>
        </noscript>
        <SiteShell>{children}</SiteShell>
        <DeferredToaster />
      </body>
    </html>
  );
}
