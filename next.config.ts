import type { NextConfig } from "next";

const mediaBaseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
const mediaUrl = mediaBaseUrl ? new URL(mediaBaseUrl) : null;

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()",
  },
  // TODO: add a Content-Security-Policy (nonce-based, see the Next.js CSP guide) once
  // the analytics origins are known. Google Identity Services (/login, /register) needs:
  //   script-src https://accounts.google.com/gsi/client
  //   frame-src https://accounts.google.com/gsi/
  //   connect-src https://accounts.google.com/gsi/
  //   style-src https://accounts.google.com/gsi/style
  // and no COOP stricter than "same-origin-allow-popups" (the sign-in popup).
];

const nextConfig: NextConfig = {
  // A second dev server (the e2e "backend-down" project) needs its own build directory;
  // builds and npm start always use the default .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  reactCompiler: true,
  typedRoutes: true,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Dev only: other devices on the LAN (a phone opening http://<this PC's IP>:3000) are blocked
  // from the dev server's HMR endpoint by default, and the page then never hydrates. Only the
  // hostname is matched; `*` stands for exactly one label (so 10.8.8.* is the 10.8.8.0/24 range).
  allowedDevOrigins: ["10.8.8.*", "192.168.*.*"],
  images: {
    // The backend already serves WebP in thumb / medium / large; never re-optimize here.
    loader: "custom",
    loaderFile: "./src/lib/images.ts",
    // Exactly the backend sizes (thumb / medium / large), so every srcset lists three real
    // files instead of ~16 widths that map to the same three URLs (smaller HTML, too).
    deviceSizes: [300, 800, 1600],
    imageSizes: [],
    // Ignored by Next.js while `loader: "custom"` is set (only the default loader uses it).
    // Kept so the media host is documented and ready if the default loader is ever used.
    remotePatterns: mediaUrl
      ? [
          {
            protocol: mediaUrl.protocol === "https:" ? "https" : "http",
            hostname: mediaUrl.hostname,
            port: mediaUrl.port,
            pathname: `${mediaUrl.pathname.replace(/\/$/, "")}/**`,
          },
        ]
      : [],
  },
  async headers() {
    // Not /media/*: those proxied pictures must not carry nosniff (a wrong type would block them).
    return [{ source: "/((?!media/).*)", headers: securityHeaders }];
  },
  // Development: pictures from a loopback / LAN media host are served through this site
  // (see localMediaUrl), so they also load on a phone and are same-origin.
  async rewrites() {
    if (
      !mediaUrl ||
      !/^(localhost|127\.|10\.|192\.168\.)/.test(mediaUrl.hostname)
    ) {
      return [];
    }
    return [
      {
        source: "/media/:path*",
        destination: `${mediaBaseUrl?.replace(/\/$/, "")}/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
