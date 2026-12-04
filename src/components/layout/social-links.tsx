import { socialLinks } from "@/config/site";
import { t, type MessageKey } from "@/i18n";

type Links = { instagram: string; facebook: string; whatsapp: string };

/** The platforms' own logo files (public/brand, see public/brand/README.md). */
const PLATFORMS = [
  { key: "instagram", label: "footer.instagram", logo: "/brand/instagram.png" },
  { key: "facebook", label: "footer.facebook", logo: "/brand/facebook.png" },
  { key: "whatsapp", label: "footer.whatsapp", logo: "/brand/whatsapp.svg" },
] as const satisfies readonly {
  key: keyof Links;
  label: MessageKey;
  logo: string;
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
        {shown.map(({ key, label, logo }) => (
          <li key={key}>
            <a
              href={links[key]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(label)}
              title={t(label)}
              data-platform={key}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the official logo file, shown as is */}
              <img src={logo} alt="" width={40} height={40} draggable={false} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
