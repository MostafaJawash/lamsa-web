import { appStores } from "@/config/site";
import { t } from "@/i18n";

type Stores = { googlePlay: string; appStore: string };

/**
 * The stores' own, unmodified badge images (public/brand, see public/brand/README.md).
 * Google Play: the Arabic badge; App Store: Apple's badge (it has no Arabic version).
 */
const BADGES = {
  googlePlay: {
    src: "/brand/google-play-badge-ar.png",
    width: 646,
    height: 250,
    alt: "Google Play",
    className: "lm-store-gp",
  },
  appStore: {
    src: "/brand/app-store-badge.svg",
    width: 120,
    height: 40,
    alt: "App Store",
    className: "lm-store-as",
  },
} as const;

function Badge({
  href,
  badge,
}: {
  href: string;
  badge: (typeof BADGES)[keyof typeof BADGES];
}) {
  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- the official badge file, shown as is
    <img
      src={badge.src}
      width={badge.width}
      height={badge.height}
      alt={badge.alt}
      className={`lm-store-img ${badge.className}`}
      draggable={false}
    />
  );
  // Not published yet: the whole badge image is greyed out (the file itself is untouched)
  // and a separate "قريبًا" label sits under it; it is not a link.
  if (!href) {
    return (
      <span className="lm-store lm-store-soon" aria-disabled="true">
        {image}
        <em className="lm-store-tag">{t("footer.soon")}</em>
      </span>
    );
  }
  return (
    <a
      className="lm-store"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {image}
    </a>
  );
}

/**
 * "Download the app": the two official store badges. A badge whose URL is empty
 * (config/site.ts `appStores`, from NEXT_PUBLIC_GOOGLE_PLAY_URL / NEXT_PUBLIC_APP_STORE_URL)
 * shows as "قريبًا" instead of hiding, so visitors see the app is coming.
 */
export function AppDownload({ stores = appStores }: { stores?: Stores }) {
  return (
    <section className="lm-foot-block" aria-label={t("footer.appTitle")}>
      <h2 className="lm-foot-title">{t("footer.appTitle")}</h2>
      <div className="lm-stores">
        <Badge href={stores.googlePlay} badge={BADGES.googlePlay} />
        <Badge href={stores.appStore} badge={BADGES.appStore} />
      </div>
    </section>
  );
}
