import { defineConfig, devices } from "@playwright/test";

// The e2e servers must not pick up the social URLs of a developer's .env.local (a set
// variable, even an empty one, wins over the file): the tests assert the "no URL" state.
for (const name of [
  "NEXT_PUBLIC_INSTAGRAM_URL",
  "NEXT_PUBLIC_FACEBOOK_URL",
  "NEXT_PUBLIC_WHATSAPP_URL",
  // Live order updates keep a connection busy, so `networkidle` waits time out. This only
  // reaches servers that read the variable at run time (the `next dev` projects): the
  // production build has it inlined, so build with it empty (see the README).
  "NEXT_PUBLIC_REALTIME_URL",
]) {
  process.env[name] = "";
}

// The e2e backend (see e2e/support/otp-backend.mjs): the real app on its own port, so the
// developer's backend keeps its own OTP channel while the tests read the codes from a log.
const BACKEND_PORT = 8001;
const API_BASE_URL = `http://127.0.0.1:${BACKEND_PORT}/api/v1`;

// Not 3100: the OTP WhatsApp sidecar listens there on a developer machine.
const PORT = 3110;
const DOWN_PORT = 3101;
const DEV_PORT = 3102;
const CAPTURE_PORT = 3199;
const PHASE = process.env.E2E_PHASE ?? "all";

const DEV_ONLY = /(backend-down|auth-dev|ip-forwarding)\.spec\.ts/;
/**
 * Changes stock, product activation, delivery fees or store settings: runs alone, after
 * the parallel tests.
 */
const STOCK = /(stock|checkout-global)\.spec\.ts/;

/**
 * Projects:
 * - `chromium`: the production build (`npm run build` first) against the running backend,
 *   with WEB_TRUST_PROXY_HEADERS=true like behind our Nginx: each test sends its own
 *   X-Real-IP (e2e/support/fixtures.ts), so the backend's per-IP login limits never
 *   collide between tests. The backend must list 127.0.0.1 in TRUSTED_PROXY_IPS.
 * - `stock`: the production build too, but alone and after `chromium` (it changes demo
 *   stock, product activation and the catalog_hide_out_of_stock setting through the
 *   admin API, and restores them), so no other test sees those changes.
 * - `backend-down`: `next dev` with API_BASE_URL on a closed port, to check that pages
 *   still render with fallbacks. Dev mode, because a production build would serve the
 *   data cached at build time.
 * - `auth-dev` and `ip-forwarding`: one `next dev` server (WEB_TRUST_PROXY_HEADERS=false)
 *   whose backend calls go through a recording proxy (e2e/support/capture-server.mjs)
 *   to the real backend: the dev-only Google button (needs the backend's
 *   GOOGLE_DEV_MODE=true; production hides it) and what the website forwards.
 *
 * Only two `next dev` servers: several in one project directory race on shared files
 * (next-env.d.ts) and slow each other's first compiles.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    locale: "ar",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: [DEV_ONLY, STOCK],
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${PORT}`,
      },
    },
    {
      name: "stock",
      testMatch: STOCK,
      dependencies: ["chromium"],
      fullyParallel: false,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${PORT}`,
      },
    },
    {
      name: "backend-down",
      testMatch: /backend-down\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${DOWN_PORT}`,
      },
    },
    {
      name: "auth-dev",
      testMatch: /auth-dev\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${DEV_PORT}`,
      },
    },
    {
      name: "ip-forwarding",
      testMatch: /ip-forwarding\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${DEV_PORT}`,
      },
    },
  ],
  webServer: [
    {
      command: `node e2e/support/otp-backend.mjs ${BACKEND_PORT}`,
      url: `http://127.0.0.1:${BACKEND_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
    ...(PHASE === "all" || PHASE === "production"
      ? [
          {
            command: `npm run start -- --port ${PORT}`,
            url: `http://localhost:${PORT}`,
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
            env: { WEB_TRUST_PROXY_HEADERS: "true", API_BASE_URL },
          },
        ]
      : []),
    ...(PHASE === "all" || PHASE === "backend-down"
      ? [
          {
            command: `npx next dev --port ${DOWN_PORT}`,
            url: `http://localhost:${DOWN_PORT}/robots.txt`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
            // Port 9 (discard) is closed: every backend call fails fast.
            // Its own build directory, so it runs next to a developer's `npm run dev`.
            env: {
              API_BASE_URL: "http://127.0.0.1:9/api/v1",
              NEXT_DIST_DIR: ".next-e2e",
            },
          },
        ]
      : []),
    ...(PHASE === "all" || PHASE === "auth-dev"
      ? [
          {
            command: `node e2e/support/capture-server.mjs ${CAPTURE_PORT} http://127.0.0.1:${BACKEND_PORT}`,
            url: `http://127.0.0.1:${CAPTURE_PORT}/__captured`,
            reuseExistingServer: !process.env.CI,
            timeout: 30_000,
          },
          {
            command: `npx next dev --port ${DEV_PORT}`,
            url: `http://localhost:${DEV_PORT}/robots.txt`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
            env: {
              API_BASE_URL: `http://127.0.0.1:${CAPTURE_PORT}/api/v1`,
              NEXT_PUBLIC_GOOGLE_CLIENT_ID: "",
              WEB_TRUST_PROXY_HEADERS: "false",
              NEXT_DIST_DIR: ".next-e2e-auth",
            },
          },
        ]
      : []),
  ],
});
