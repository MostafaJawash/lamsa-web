import { AppleIcon, GooglePlayIcon } from "@/components/shared/icons";
import { appStores } from "@/config/site";
import { t } from "@/i18n";

type Stores = { googlePlay: string; appStore: string };

function Badge({
  href,
  icon,
  kicker,
  name,
}: {
  href: string;
  icon: React.ReactNode;
  kicker: string;
  name: string;
}) {
  const body = (
    <>
      {icon}
      <span className="lm-store-text">
        <small>{kicker}</small>
        <b dir="ltr">{name}</b>
      </span>
    </>
  );
  // Not published yet: visibly disabled, labelled "قريبًا", and not a link.
  if (!href) {
    return (
      <span className="lm-store lm-store-soon" aria-disabled="true">
        {body}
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
      {body}
    </a>
  );
}

/**
 * "Download the app": two store badges. A badge whose URL is empty (config/site.ts
 * `appStores`, from NEXT_PUBLIC_GOOGLE_PLAY_URL / NEXT_PUBLIC_APP_STORE_URL) shows as
 * "قريبًا" instead of hiding, so visitors see the app is coming.
 */
export function AppDownload({ stores = appStores }: { stores?: Stores }) {
  return (
    <section className="lm-foot-block" aria-label={t("footer.appTitle")}>
      <h2 className="lm-foot-title">{t("footer.appTitle")}</h2>
      <div className="lm-stores">
        <Badge
          href={stores.googlePlay}
          icon={<GooglePlayIcon />}
          kicker={t("footer.googlePlayKicker")}
          name="Google Play"
        />
        <Badge
          href={stores.appStore}
          icon={<AppleIcon />}
          kicker={t("footer.appStoreKicker")}
          name="App Store"
        />
      </div>
    </section>
  );
}
