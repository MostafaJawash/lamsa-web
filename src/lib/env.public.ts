/**
 * Public environment variables (inlined into the browser bundle at build time).
 * Safe to import from client components. Each variable must be read with a literal
 * `process.env.NEXT_PUBLIC_...` expression, otherwise Next.js cannot inline it.
 *
 * Validated without zod on purpose: this module ships to the browser (image loader,
 * navigation), and zod would add ~60 KB there. The server env (`./env`) uses zod.
 */
export type PublicEnv = {
  NEXT_PUBLIC_SITE_URL: string;
  NEXT_PUBLIC_MEDIA_BASE_URL: string;
  /** Google Identity Services web client id; empty: no Google button (dev button in development). */
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: string;
  /** Store phone for "forgot password" (international format, e.g. +49 30 1234567); optional. */
  NEXT_PUBLIC_SUPPORT_PHONE: string;
  /** WhatsApp number, digits with country code (e.g. 4915112345678); optional. */
  NEXT_PUBLIC_SUPPORT_WHATSAPP: string;
  /** Store pages of the mobile app; empty: the badge shows "قريبًا" (not clickable). */
  NEXT_PUBLIC_GOOGLE_PLAY_URL: string;
  NEXT_PUBLIC_APP_STORE_URL: string;
  /** Social pages; empty: that icon is not shown. */
  NEXT_PUBLIC_INSTAGRAM_URL: string;
  NEXT_PUBLIC_FACEBOOK_URL: string;
  /** A wa.me / WhatsApp link (a bare phone number is turned into https://wa.me/<digits>). */
  NEXT_PUBLIC_WHATSAPP_URL: string;
  /** Map tile URL template of the address map (`{z}/{x}/{y}`, optional `{s}`); empty: OpenStreetMap. */
  NEXT_PUBLIC_MAP_TILE_URL: string;
  /** HTML attribution shown on the map; empty: the OpenStreetMap credit (required by its tile policy). */
  NEXT_PUBLIC_MAP_ATTRIBUTION: string;
  /**
   * The backend's origin as the BROWSER reaches it (realtime WebSocket, opened directly,
   * not through Next.js); its `CORS_ORIGINS` must list this site. Empty: realtime is off.
   */
  NEXT_PUBLIC_REALTIME_URL: string;
};

/** OpenStreetMap's standard tile layer and the credit its usage policy requires. */
export const DEFAULT_MAP_TILE_URL =
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const DEFAULT_MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

export type EnvIssue = { name: string; message: string };

export function formatEnvError(
  issues: readonly EnvIssue[],
  scope: string,
): string {
  const lines = issues.map((issue) => `  - ${issue.name}: ${issue.message}`);
  return `Invalid ${scope} environment variables:\n${lines.join("\n")}\nCopy .env.example to .env.local and fill in the values.`;
}

/** An absolute http(s) URL without trailing slashes, or an issue. */
export function parseHttpUrl(
  name: string,
  value: string | undefined,
): string | EnvIssue {
  if (!value)
    return { name, message: "missing (expected an http or https URL)" };
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { name, message: `expected an http or https URL, got "${value}"` };
    }
  } catch {
    return { name, message: `invalid URL "${value}"` };
  }
  return value.replace(/\/+$/, "");
}

/**
 * An optional absolute http(s) URL: anything else (empty, malformed, other protocol such
 * as `javascript:`) becomes "" so the matching link or icon simply stays off.
 */
export function parseOptionalUrl(value: string | undefined): string {
  const url = (value ?? "").trim();
  if (!url) return "";
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:" ? url : "";
  } catch {
    return "";
  }
}

/** WhatsApp link: a full URL, or just the number (digits, optional +) -> wa.me. */
export function parseWhatsappUrl(value: string | undefined): string {
  const raw = (value ?? "").trim();
  if (/^\+?[\d\s()-]{6,}$/.test(raw)) {
    return `https://wa.me/${raw.replace(/\D/g, "")}`;
  }
  return parseOptionalUrl(raw);
}

function parsePublicEnv(): PublicEnv {
  const site = parseHttpUrl(
    "NEXT_PUBLIC_SITE_URL",
    process.env.NEXT_PUBLIC_SITE_URL,
  );
  const media = parseHttpUrl(
    "NEXT_PUBLIC_MEDIA_BASE_URL",
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL,
  );
  const issues = [site, media].filter(
    (value): value is EnvIssue => typeof value !== "string",
  );
  if (typeof site !== "string" || typeof media !== "string") {
    throw new Error(formatEnvError(issues, "public"));
  }
  return {
    NEXT_PUBLIC_SITE_URL: site,
    NEXT_PUBLIC_MEDIA_BASE_URL: media,
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: (
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""
    ).trim(),
    NEXT_PUBLIC_SUPPORT_PHONE: (
      process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? ""
    ).trim(),
    NEXT_PUBLIC_SUPPORT_WHATSAPP: (
      process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? ""
    ).replace(/\D/g, ""),
    NEXT_PUBLIC_GOOGLE_PLAY_URL: parseOptionalUrl(
      process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL,
    ),
    NEXT_PUBLIC_APP_STORE_URL: parseOptionalUrl(
      process.env.NEXT_PUBLIC_APP_STORE_URL,
    ),
    NEXT_PUBLIC_INSTAGRAM_URL: parseOptionalUrl(
      process.env.NEXT_PUBLIC_INSTAGRAM_URL,
    ),
    NEXT_PUBLIC_FACEBOOK_URL: parseOptionalUrl(
      process.env.NEXT_PUBLIC_FACEBOOK_URL,
    ),
    NEXT_PUBLIC_WHATSAPP_URL: parseWhatsappUrl(
      process.env.NEXT_PUBLIC_WHATSAPP_URL,
    ),
    NEXT_PUBLIC_REALTIME_URL: parseOptionalUrl(
      process.env.NEXT_PUBLIC_REALTIME_URL,
    ).replace(/\/+$/, ""),
    NEXT_PUBLIC_MAP_TILE_URL: parseTileUrl(
      process.env.NEXT_PUBLIC_MAP_TILE_URL,
    ),
    NEXT_PUBLIC_MAP_ATTRIBUTION:
      (process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ?? "").trim() ||
      DEFAULT_MAP_ATTRIBUTION,
  };
}

/**
 * The map tile template: an http(s) URL with `{z}`, `{x}` and `{y}`; anything else
 * (empty, malformed) falls back to OpenStreetMap, so a typo never leaves a blank map.
 */
export function parseTileUrl(value: string | undefined): string {
  const url = (value ?? "").trim();
  if (!/^https?:\/\//.test(url)) return DEFAULT_MAP_TILE_URL;
  return ["{z}", "{x}", "{y}"].every((part) => url.includes(part))
    ? url
    : DEFAULT_MAP_TILE_URL;
}

export const publicEnv: PublicEnv = parsePublicEnv();
