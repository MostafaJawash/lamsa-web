import {
  FacebookIcon,
  InstagramIcon,
  WhatsAppIcon,
} from "@/components/shared/icons";
import { socialLinks } from "@/config/site";
import { t, type MessageKey } from "@/i18n";

type Links = { instagram: string; facebook: string; whatsapp: string };

const PLATFORMS = [
  { key: "instagram", label: "footer.instagram", Icon: InstagramIcon },
  { key: "facebook", label: "footer.facebook", Icon: FacebookIcon },
  { key: "whatsapp", label: "footer.whatsapp", Icon: WhatsAppIcon },
] as const satisfies readonly {
  key: keyof Links;
  label: MessageKey;
  Icon: typeof InstagramIcon;
}[];

/**
 * "تابعونا": one icon link per platform whose URL is set (config/site.ts `socialLinks`);
 * an empty URL hides that icon, and with none set the whole block is not rendered.
 */
export function SocialLinks({ links = socialLinks }: { links?: Links }) {
  const shown = PLATFORMS.filter(({ key }) => links[key]);
  if (shown.length === 0) return null;
  return (
    <section className="lm-foot-block" aria-label={t("footer.followUs")}>
      <h2 className="lm-foot-title">{t("footer.followUs")}</h2>
      <ul className="lm-social">
        {shown.map(({ key, label, Icon }) => (
          <li key={key}>
            <a
              href={links[key]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(label)}
              title={t(label)}
              data-platform={key}
            >
              <Icon />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
