# lamsa-web

Customer website of the **Lamsa** (لمسة) beauty store. Arabic only for now, right to left.
The backend is the FastAPI project in [`../lamsa-backend`](../lamsa-backend); its README describes the API, the auth flow, error codes and image sizes.

> Status: phase 6. The account area is complete: profile, phone change, password change, notification preferences and the notifications inbox (see [Account settings and notifications](#account-settings-and-notifications)). Checkout, orders and addresses are built (see [Checkout, orders and addresses](#checkout-orders-and-addresses)). The global layout, the home page and the catalog pages (category, brand, new, sale, search, brand grid, product) reproduce the design prototype with real backend data. Authentication works end to end (phone + password, Google, silent refresh, forced password change, logout), and the account page shows the profile card. Cart and favorites work for guests and logged-in users: hearts everywhere, header and tabbar badges, the cart and favorites pages, and the merge after login. Checkout, the success page, the orders list and order page, the address book, the settings page and the notifications inbox are real.

## Stack

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| Framework | Next.js 16.4 (App Router, Turbopack, `src/` directory), React 19.3, React Compiler (Babel plugin) |
| Rendering | Cache Components + Partial Prefetching (as generated), `output: "standalone"`, typed routes       |
| Language  | TypeScript 5.9, `strict`, no `any` (ESLint error)                                                 |
| Styling   | Tailwind CSS 4 (Turbopack loader), shadcn/ui (Radix, RTL mode), tw-animate-css, lucide-react      |
| Data      | `openapi-fetch` client typed by `openapi-typescript` from the FastAPI OpenAPI schema; zod         |
| Forms     | react-hook-form + @hookform/resolvers (zod)                                                       |
| Tests     | Vitest + Testing Library (jsdom), Playwright (Chromium)                                           |
| Quality   | ESLint 9 (next/core-web-vitals + a local rule), Prettier + Tailwind plugin                        |

Versions are pinned exactly in `package.json`. See [Dependency policy](#dependency-policy).

## Folder structure

```
messages/ar.json            All UI texts (Arabic), read through t()
src/
  app/                      Routes only (pages, layouts, route handlers, metadata files)
    (shop)/                 Shop pages in the .pg box: home, /categories, /c, /brands, /p, /new, /sale, /search, /cart, /favorites
    (auth)/                 Login, register, complete-profile (Google onboarding), link-google (Google + an existing phone account) in the narrow .auth block
    (account)/account/      Account pages with the account navigation
    checkout/               Checkout and the success page
    (account)/account/orders, addresses   Orders list and order page, address book
    layout.tsx              <html lang="ar" dir="rtl">, fonts, metadata, site chrome (SiteShell), Toaster
    globals.css             Tailwind, design tokens (light, and dark under `data-theme`) and the prototype component classes (lm-*)
    not-found / error / global-error, sitemap.ts, robots.ts, manifest.ts
  features/<name>/          One folder per domain: catalog, cart, favorites, auth, account (addresses), checkout, orders, notifications, banners, system
    components/             UI of that feature
    queries.ts              Server-only reads (server components)
    actions.ts              Server actions (mutations), callable from client components
    types.ts                Aliases of the generated backend schemas
  components/ui/            shadcn/ui components (button, input, label, card, dialog, sheet, sonner)
  components/layout/        Site chrome: SiteShell, desktop header + nav, mobile header, tabbar, footer, dev backend notice
  components/shared/        Reusable pieces: icons, product card, price, BackendImage, category tile, brand logo, section, empty state, skeletons, error boundary
  config/site.ts            Store name, navigation (tabs, chips, tabbar) and navState(pathname) (active tab, mobile title)
  config/governorates.ts    The 14 governorate codes with their map centres, Syria's bounding box, isWithinSyria()
  i18n/                     Locale config and the typed t() helper
  hooks/                    Shared client hooks
  lib/api/client.ts         Server-only FastAPI client (timeout, token, error mapping)
  lib/api/result.ts         QueryResult + settle()/safeQuery(): backend failures become fallbacks, never errors
  lib/api/schema.d.ts       Generated OpenAPI types (committed; do not edit)
  lib/api/types.ts          Type helpers over the schema (Schema<"ProductCardOut">)
  lib/auth/                 Session (server-only): session.ts cookies, refresh.ts single-flight refresh, user.ts getSession/requireUser,
                            action-session.ts (actions), jwt.ts exp decoding, next-param.ts safeNext, paths.ts
  lib/http/client-context.ts  Visitor IP / user agent / request id forwarded to the backend
  lib/env.ts                Server env (zod, fail fast); lib/env.public.ts for NEXT_PUBLIC_*
  lib/errors.ts             ApiError, backend error codes, Arabic fallbacks
  lib/image-urls.ts         Backend image URLs and srcset (thumb / medium / large), server and client
  lib/images.ts             next/image loader, kept for completeness (the site renders BackendImage)
  lib/format.ts             formatPrice (SYP, USD), formatAmount (any currency, legacy EUR), formatDate, pluralize
  lib/form-failure.ts       Short-lived hand-over of a failed plain form post to its page (no-JavaScript forms)
  lib/utils.ts              cn()
  proxy.ts                  Next.js 16 Proxy (formerly middleware): silent refresh, auth gates, catalog 404s
tests/                      Vitest unit tests
e2e/                        Playwright tests (home, catalog, layout at 4 widths, auth, cart and favorites, checkout, orders, addresses, settings, notifications, stock changes, backend down, dev Google, IP forwarding); e2e/screenshots/ is git-ignored
scripts/start-standalone.mjs  Starts the standalone build with .env files and static assets (used by npm start)
scripts/visual-compare.mjs    Screenshots the prototype and the site side by side
scripts/bundle-report.mjs     Client JS per route from the Next.js bundle analyzer
scripts/lighthouse-runs.mjs   Runs Lighthouse N times and prints the median
```

## BFF and auth

The browser **never talks to FastAPI and never sees a token**. This app is a backend-for-frontend:

- Server components, server actions and the proxy call FastAPI through `src/lib/api/client.ts` (server-only). Public catalog reads use `publicApi` (no cookies, no visitor headers, cacheable with `"use cache"`). Personal reads use `await getApi()`, which reads cookies and headers, so that UI renders inside `<Suspense>` (Cache Components).
- Errors from the backend (`{"error": {"code", "message", "details"}}`) become a typed `ApiError`. Show `errorMessage(error)`, which prefers the backend's Arabic message, then the fallback for the code in `messages/ar.json`.

The admin panel is a separate project; nothing admin lives here.

### Cookies

All are set by server code only (`src/lib/auth/session.ts`): **httpOnly**, `SameSite=Lax`, `path=/`; in production `Secure` with the `__Host-` prefix (no `Domain`, so no subdomain can set them). Locally over http the prefix and `Secure` are dropped. Production must be served over https (browsers treat only `localhost` as secure over http).

| Cookie                  | Holds                                                           | maxAge                         |
| ----------------------- | --------------------------------------------------------------- | ------------------------------ |
| `__Host-lamsa_at`       | access token                                                    | `expires_in` (900 s)           |
| `__Host-lamsa_rt`       | refresh token                                                   | `refresh_expires_in` (60 days) |
| `__Host-lamsa_pwc`      | `1` while `user.must_change_password` is true                   | like the refresh token         |
| `__Host-lamsa_su`       | Google `signup_token` (+ Google name and email)                 | 10 minutes                     |
| `lamsa_devg` (dev only) | stable fake Google subject of the dev button                    | 1 year                         |
| `__Host-lamsa_gcart`    | guest cart (see [Cart and favorites](#cart-and-favorites))      | 90 days                        |
| `__Host-lamsa_gfav`     | guest favorites                                                 | 90 days                        |
| `__Host-lamsa_gmerge`   | `1` after a failed merge at login (retried once)                | 90 days                        |
| `lamsa_flash`           | a one-shot toast code (**not** httpOnly; codes and counts only) | 60 s                           |

Tokens are never in localStorage, props, URLs or logs. The e2e tests assert that they never appear in the HTML, the JS/RSC payloads, storage or `document.cookie`.

### Silent refresh in the proxy

`src/proxy.ts` runs for page and RSC requests (not static files, images, API routes or prefetches):

1. If the access cookie is missing or expires within 60 s, and a refresh cookie exists, it calls `POST /auth/refresh`. The token's `exp` is decoded **without** verification, only to decide this; the backend is the only verifier.
2. **Single-flight per process** (`src/lib/auth/refresh.ts`): requests with the same refresh token share one call (a map keyed by the token's SHA-256). A successful result is kept for 10 s, so requests that still carry the old cookie get the same new pair instead of re-using the old token. The backend's 20 s grace covers duplicates across processes.
3. Success: both new cookies go on the response **and** on the forwarded request (`NextResponse.next({ request: { headers } })`), so server components see the new token in the same request.
4. `TOKEN_REUSED` / `TOKEN_INVALID` / `TOKEN_EXPIRED` (or a disabled account): the session cookies are cleared and the request continues as a guest. Backend down or slow (3 s): continue as is, never a redirect loop.

Server actions are POSTs and skip that step. The two that need the access token (change password, logout from all devices) use `withAccess()` (`src/lib/auth/action-session.ts`), which refreshes through the same single-flight refresher when needed and retries once on `TOKEN_EXPIRED`.

`getSession()` / `getCurrentUser()` (`src/lib/auth/user.ts`) read the access cookie and call `GET /users/me` once per request (React `cache()`); they never throw for auth problems. `requireUser(path)` is the real check on account pages.

### Gates

In the proxy, from the cookies (optimistic; pages re-check with `requireUser()`):

- `/account/*` and `/checkout/*` without a session → `/login?next=<path>`.
- A temporary password (`lamsa_pwc`) → every page except `/account/change-password` redirects there (with `?next=`). The page explains that the store gave a temporary password and offers only "تسجيل الخروج": until the password is changed, the backend blocks `logout-all` and everything else except `/users/me`, change password, logout and refresh.
- `/login` and `/register` with a session the backend accepts (`GET /users/me`) → `next` or `/`. A rejected session is cleared, so a stale cookie can't bounce the visitor between `/login` and `/`.
- `/complete-profile` without the Google signup cookie → `/login`.
- `/link-google` without the Google link cookie → `/login`.

Every `next` goes through `safeNext()` (`src/lib/auth/next-param.ts`): only same-site paths starting with `/` (not `//` or `/\`, no backslashes or control characters, same origin once resolved); anything else becomes `/`. Server actions rely on the Origin check built into Next.js; there are no state-changing route handlers.

Backend behaviour to know: logout-all and an admin password reset end the refresh tokens at once, but an access token already issued stays valid until it expires (at most 15 minutes).

### Flows and forms

Login, register and Google completion are react-hook-form + zod forms (`src/features/auth`); change password is a plain `<form action>` that also works without JavaScript (`src/features/account/components/password-form.tsx`, see "Account settings and notifications"), re-using the same schemas and the `PasswordField` with its live rules. The same schemas (`schemas.ts`, `zod/mini`, loaded only on the auth pages) are re-validated in the server actions (`actions.ts`). The phone field is the prototype `.ph-row`: the country code (`phoneCountryCodes` in `src/config/site.ts`) plus the number without its trunk `0`; the backend normalizes it. New passwords show the backend rules live (8–128 characters, not only digits, not the phone).

Backend errors → fields (`errors.ts`, unit-tested):

- `PHONE_TAKEN`, `INVALID_PHONE` → the phone field.
- `WEAK_PASSWORD`, `SAME_PASSWORD` → the password field.
- `INVALID_CREDENTIALS` → form error (the same text for a wrong password and an unknown phone).
- `ALREADY_REGISTERED` → form error with a login link.
- `TOO_MANY_ATTEMPTS` → a live countdown from `Retry-After`; submit stays disabled until it ends.
- `ACCOUNT_DISABLED` → form error with the store's phone.
- `SERVICE_BUSY` → the action waits `Retry-After` (at most 5 s) and retries once, then shows the message.
- `VALIDATION_ERROR` → its `details` on the fields.

The backend's Arabic message always wins. Buttons are disabled while pending and until hydrated, and the forms use `method="post"`, so a password never lands in a URL. The first invalid field gets the focus; errors use `aria-invalid` and `aria-describedby`.

"نسيت كلمة المرور؟" opens a dialog: there is no self-service reset, so the store gives a temporary password by phone (`NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_SUPPORT_WHATSAPP`).

### Google sign-in

- With `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: the official Google Identity Services button, loaded only on `/login` and `/register` (`afterInteractive`), in Google's own styling (outline, "continue with", Arabic). The ID token goes to a server action → `POST /auth/google`. Registered: session and redirect. Not registered: the `signup_token` goes into its own 10-minute httpOnly cookie, and the visitor continues at `/complete-profile` (name prefilled from Google, plus the phone).
- **Same email as a phone account** (Google-verified): the backend answers `link_required` with a `link_token`, which goes into its own 10-minute httpOnly cookie (`lamsa_gl`), and the visitor continues at `/link-google` to confirm **that account's password once** (`linkGoogle` server action → `POST /auth/google/link`). The account keeps its password login (it is still a phone account), so it can sign in either way. A wrong password shows under the field and keeps the cookie (the attempts share the login rate limit and its countdown); an expired token clears it and offers to start again; an email on several accounts is refused by the backend (`GOOGLE_EMAIL_AMBIGUOUS`).
- Without it: in development a "دخول تجريبي بـ Google" button (prototype `.btn.google`) sends `dev-google|<sub>|<email>|<name>`, which needs the backend's `GOOGLE_DEV_MODE=true`. The sub is random once and kept in `lamsa_devg`, so repeated clicks are the same user. In production Google is hidden.
- **Google Cloud setup:** APIs & Services → Credentials → Create credentials → OAuth client ID → **Web application**. Authorized JavaScript origins: `http://localhost:3000` and `http://localhost` (development) and the production origin `https://<domain>`. No redirect URIs are needed (popup mode). Put the client id in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (then rebuild) **and** add the same id to the backend's `GOOGLE_CLIENT_IDS`.
- While the consent screen is in Testing mode only the listed test users can sign in. CSP (still a TODO in `next.config.ts`; none is sent today, so nothing blocks Google): allow `https://accounts.google.com/gsi/client` (script), `https://accounts.google.com/gsi/` (frame, connect) and `https://accounts.google.com/gsi/style` (style).

### Phone verification (OTP)

The backend requires a one-time code, sent to the phone over WhatsApp, for every new account (password and Google) and every phone change; the site asks for it in a second step on the same page (no extra routes):

- **Register** (`/register`): details, then the code (`OtpCodeForm`). `startRegister` calls `POST /auth/phone-otp/request`; `verifyRegister` calls `/auth/phone-otp/verify` and then `/auth/register` with the `phone_verification_token`. The token never reaches the browser: it stays on the server, and only if the account request fails after the code was accepted it is kept in the `lamsa_pv` cookie (httpOnly, the token's own lifetime) so fixing a field does not cost another code.
- **Google signup** (`/complete-profile`): the same two steps; the request also carries the `signup_token`.
- **Phone change** (`/account/settings`): step 1 sends the code to the new number and keeps the pending change in the `lamsa_pc` cookie; step 2 asks for the code and, for phone accounts, the current password. Both steps are plain form posts, so they also work without JavaScript. A code that was accepted is kept with the change (a wrong password asks only for the password).
- Digits typed with an Arabic keyboard are normalized; five wrong guesses kill a code (the form says to ask for a new one); the resend button follows the backend's cooldown. If the sending channel is down the backend answers `503 OTP_UNAVAILABLE` and the message is shown on the form (logging in is unaffected).

**e2e:** Playwright starts its own instance of the backend on port 8001 with `OTP_BACKEND=log` and raised OTP limits (`e2e/support/otp-backend.mjs`), points the web servers at it, and the tests read the codes from the log it writes (`e2e/otp.log`, git-ignored; `e2e/support/otp.ts`). Your own backend keeps the WhatsApp channel. The e2e website listens on port 3110 (3100 is the WhatsApp sidecar's).

### Session-dependent UI

The shell stays static. Small `<Suspense>` holes depend on the session, each with a fallback of the same size: the desktop header's account entry ("تسجيل الدخول" → `/login`, or the first name → `/account`), the tabbar's "حسابي" link (`/login` or `/account`), the four count badges (no fallback; they are absolutely positioned) and the commerce controller (renders nothing). The account label has a fixed width (the guest label's; longer names end in "…"), so nothing moves (CLS 0).

### Client IP forwarding

Every server-side call to the backend sends `X-Forwarded-For` (the visitor's IP), `User-Agent` and `X-Request-ID` (`src/lib/http/client-context.ts`; the proxy stamps the id on each request). The backend's per-IP login limits and session list then see visitors, not this server. `publicApi` never sends them (its cached responses are shared).

- `WEB_TRUST_PROXY_HEADERS=false` (default, development): the IP is always `127.0.0.1`, and whatever the browser sends is ignored (e2e-tested with a capture server).
- `WEB_TRUST_PROXY_HEADERS=true` (production, behind our Nginx only): `X-Real-IP`, else the rightmost `X-Forwarded-For` entry, both set by Nginx from the socket address (`proxy_set_header X-Real-IP $remote_addr;`). Never enable it when browsers can reach Next.js directly.

**Production settings:**

| Project       | Setting                                                                                                                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| lamsa-web     | `WEB_TRUST_PROXY_HEADERS=true`. Its Nginx sets `X-Real-IP $remote_addr` and overwrites `X-Forwarded-For`; Next.js listens only to that Nginx.                                                                                 |
| lamsa-backend | `TRUSTED_PROXY_IPS=<API Nginx IP>,<website server IP>` (only those) and Uvicorn with `--no-proxy-headers`. In the API's Nginx, `set_real_ip_from` lists only the website server (backend README, "Client IP behind proxies"). |

The mobile apps call the API directly or through Nginx. They are never in `TRUSTED_PROXY_IPS` or `set_real_ip_from`, so any `X-Forwarded-For` they send is ignored.

## Running backend + web together

1. Backend (see its README for the first-time setup: venv, MySQL, `.env`, migrations, seeds):

   ```powershell
   cd ..\lamsa-backend
   .\venv\Scripts\fastapi.exe dev app/main.py --no-proxy-headers   # http://127.0.0.1:8000/docs
   ```

   Optional demo data: `.\venv\Scripts\python.exe -m scripts.seed_demo_catalog`.

   Backend `.env` for local work with the website: `TRUSTED_PROXY_IPS=127.0.0.1,::1` (so it accepts the visitor IP this server forwards) and, for the dev Google button, `GOOGLE_DEV_MODE=true` (development only).

2. Web:

   ```powershell
   npm ci
   copy .env.example .env.local
   npm run dev                                         # http://localhost:3000
   ```

   The backend's `CORS_ORIGINS` doesn't matter for the BFF's server-to-server calls, but it does for [live order updates](#live-order-updates): the browser opens a WebSocket straight to the backend, which checks the page's `Origin` against `CORS_ORIGINS`. Keep `http://localhost:3000` in it (and any other dev port, e.g. `http://localhost:3001`).

## Environment variables

`.env.local` is git-ignored; `.env.example` is the template. Files must be UTF-8 **without BOM**: don't write them with PowerShell 5.1 `Set-Content` or `Out-File`. Missing or invalid values stop the app at startup with a clear message.

| Variable                       | Scope       | Example                                                                                |
| ------------------------------ | ----------- | -------------------------------------------------------------------------------------- |
| `API_BASE_URL`                 | server only | `http://127.0.0.1:8000/api/v1`                                                         |
| `NEXT_PUBLIC_SITE_URL`         | public      | `http://localhost:3000`                                                                |
| `NEXT_PUBLIC_MEDIA_BASE_URL`   | public      | `http://127.0.0.1:8000/media`                                                          |
| `NEXT_PUBLIC_REALTIME_URL`     | public      | empty: no live order updates (`http://127.0.0.1:8000` in development)                  |
| `WEB_TRUST_PROXY_HEADERS`      | server only | `false` (`true` only behind our Nginx, see _Client IP forwarding_)                     |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | public      | empty: the dev button in development, no Google in production                          |
| `NEXT_PUBLIC_SUPPORT_PHONE`    | public      | `+49 30 1234567` (optional, "forgot password")                                         |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | public      | `4915112345678` (optional)                                                             |
| `NEXT_PUBLIC_GOOGLE_PLAY_URL`  | public      | empty: footer badge shows "قريبًا" (see [Footer](#footer-app-badges-and-social-links)) |
| `NEXT_PUBLIC_APP_STORE_URL`    | public      | empty: footer badge shows "قريبًا"                                                     |
| `NEXT_PUBLIC_INSTAGRAM_URL`    | public      | empty: the Instagram icon is hidden                                                    |
| `NEXT_PUBLIC_FACEBOOK_URL`     | public      | empty: the Facebook icon is hidden                                                     |
| `NEXT_PUBLIC_WHATSAPP_URL`     | public      | empty: the WhatsApp icon is hidden (`https://wa.me/<digits>` or just the number)       |
| `NEXT_PUBLIC_MAP_TILE_URL`     | public      | empty: OpenStreetMap tiles (see [Map](#the-address-map))                               |
| `NEXT_PUBLIC_MAP_ATTRIBUTION`  | public      | empty: the OpenStreetMap credit                                                        |

`NEXT_PUBLIC_*` values are inlined at **build** time; rebuild after changing them.

## Scripts

| Script                            |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Dev server (Turbopack)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `npm run build`                   | Production build (`.next/standalone`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `npm run start`                   | Start the standalone build (`scripts/start-standalone.mjs`: loads `.env*` files like `next start`, copies static assets; `-- --port 3100`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `npm run lint`                    | ESLint                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `npm run typecheck`               | `next typegen` (route types) + `tsc --noEmit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run format` / `format:check` | Prettier write / check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `npm run test`                    | Vitest unit tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `npm run test:e2e`                | Playwright (run `npm run build` first; the backend's `.env` must have `GOOGLE_DEV_MODE=true`; the suite starts a second backend on port 8001 with the OTP channel on `log`, see _Phone verification (OTP)_): `chromium` against the production build, then `stock` alone (changes demo stock and the out-of-stock setting through the admin API and restores them; `--project=stock --no-deps` runs it by itself), `backend-down` against `next dev` with an unreachable backend, `auth-dev` + `ip-forwarding` against one `next dev` behind a recording proxy (dev Google button, forwarded headers). `stock` also runs `checkout-global.spec.ts` (changes a delivery fee, stock and product activation, and restores them). `scripts/test-e2e.mjs` runs the production phase with 2 workers, and the two `next dev` phases with 1 worker from a build directory emptied except its cache (each already has its own `NEXT_DIST_DIR`); a dev phase that fails is run once more from scratch, because `next dev` downloads the Google fonts at start and a failed download makes every page 500. Test accounts are named `e2e-…` and deleted by each test (their orders are cancelled by the store first, so the stock comes back); the global setup creates and deletes a test admin. First time: `npx playwright install chromium` |
| `npm run gen:api`                 | Regenerate the API types from the running backend                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `npm run audit`                   | `npm audit --omit=dev --audit-level=high` (fails on high/critical runtime issues)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

Before every commit: `npm run lint && npm run typecheck && npm run test && npm run build && npm run audit`.

**Building for e2e:** `NEXT_PUBLIC_*` values are inlined at build time, so `playwright.config.ts` cannot blank them for a build that already exists. The footer specs (`home-footer.spec.ts`) assert the "no social URL" state, so if your `.env.local` sets the social links, build with those three empty before `npm run test:e2e`. Also empty `NEXT_PUBLIC_REALTIME_URL`: with live order updates on, the order pages keep a connection busy and the specs that wait for `networkidle` (`orders.spec.ts`) time out (in a shell where an empty assignment is kept, such as Git Bash; PowerShell's `$env:X = ""` removes the variable instead):

```bash
NEXT_PUBLIC_INSTAGRAM_URL= NEXT_PUBLIC_FACEBOOK_URL= NEXT_PUBLIC_WHATSAPP_URL= NEXT_PUBLIC_REALTIME_URL= NEXT_PUBLIC_GOOGLE_CLIENT_ID= npm run build
```

## Regenerating the API types

With the backend running at `http://127.0.0.1:8000`:

```powershell
npm run gen:api
npm run typecheck
```

Commit `src/lib/api/schema.d.ts` together with the code that uses the changed endpoints. The client strips the `/api/v1` prefix at type level, so calls look like `publicApi.GET("/products", { params: { query: { category: "makeup" } } })`.

## Conventions

- **Server code** lives in `src/lib/api`, `src/lib/auth`, `src/lib/env.ts` and `src/features/*/queries.ts`, each starting with `import "server-only"`. Mutations are server actions in `src/features/*/actions.ts`. The ESLint rule `lamsa/no-server-imports-in-client` blocks these imports in `"use client"` files (type-only imports are fine).
- **Client components** only when needed (state, effects, browser APIs). Add `"use client"` at the top, keep them small and push them to the leaves.
- **Texts:** never hard-code UI text. Add it to `messages/ar.json` and use `t("section.key")`; keys are type-checked. Plurals: `pluralize(count, "products")`. Designed so a `[locale]` segment can be added later (`src/i18n/config.ts`).
- **Formatting:** prices always receive their backend currency: `formatPrice("15000.00", "SYP")` → `15,000 ل.س`; USD keeps meaningful decimals. Dates use Arabic with Latin digits in `Asia/Damascus`.
- **Images:** backend images use `BackendImage` (`src/components/shared/backend-image.tsx`): a plain server-rendered `<img>` whose `srcset` lists the three backend files (300 / 800 / 1600w), with `sizes` set to the rendered width. No client component per image. `priority` preloads above-the-fold images (the mobile LCP). For a fallback, render it in the tile _before_ the image (silhouette, monogram); the global module script hides an image that fails to load (`data-failed`) so the fallback shows.
- **Mixed directions:** any sign, percent or currency next to Arabic text goes in an isolated LTR run (`.lm-num` + `dir="ltr"`), like prices and the discount badge (`−25٪`).
- **RTL:** use logical utilities only (`ms-/me-`, `ps-/pe-`, `start-/end-`, `border-s/e`, `rounded-s/e`, `text-start/end`, `slide-in-from-start/end`), never `left/right`, `ml/mr`, `pl/pr`. The `Sheet` sides are `start | end | top | bottom`. shadcn is configured with `"rtl": true`, so `npx shadcn@4.21.4 add <component>` generates logical classes; still review each new component.
- **Design tokens:** brand colors as Tailwind utilities (`bg-surface`, `text-ink`, `text-ink-muted`, `border-line`, `text-brand`, `bg-brand-soft`, `text-gold`, `text-ok`, `text-warn`, `text-danger`, `shadow-card`), plus the shadcn tokens (`bg-primary`, …) mapped onto them. Fonts: the visitor's own system font everywhere (`--lamsa-font-system`, see _Fonts_ below); `font-display`, `font-heading` and `var(--lamsa-display)` are aliases of it. **Light is always the default** (whatever the device prefers); dark is chosen with the labelled sun/moon switch in the footer (desktop and mobile) or Settings → المظهر, and remembered in the `lamsa-theme` cookie. The root layout stays static, so a tiny blocking script in `<head>` (`src/lib/theme.ts`) reads the cookie before first paint and sets `data-theme="dark"` on `<html>`; the dark token values are unchanged, they just live under `:root[data-theme="dark"]` instead of `prefers-color-scheme`.
- **Naming:** files in kebab-case (`page-title.tsx`), components in PascalCase, one feature per folder; import with `@/…`.
- **Files:** UTF-8 without BOM, LF line endings (`.editorconfig`, `.gitattributes`).

### Production checkout checklist

- Nothing secret is needed for checkout: the idempotency key is derived from a random attempt id and the confirmed inputs (see [Idempotency](#idempotency-and-retries)), and the backend scopes it to the signed-in customer and checks the totals itself.
- Set `NEXT_PUBLIC_MAP_TILE_URL` and `NEXT_PUBLIC_MAP_ATTRIBUTION` if you do not want to use OpenStreetMap's own tile servers (see [The address map](#the-address-map)), then rebuild.
- The site sends `Permissions-Policy: geolocation=(self)` so "استخدم موقعي الحالي" works; keep it when you change the headers (a stricter `geolocation=()` silently disables the button).

## Design fidelity

**Source of truth:** the prototype `../lamsa-backend/docs/prototype/lamsa-presentation.html`: CSS in its `<style>`, markup in the `App` render functions (`desktop()`, `mobile()`, `pHome()`, `card()`, `rail()`, `pCats()`, …). Copy its values exactly (colors, fonts, sizes, spacing, radii, shadows, states); don't restyle.

- **Component classes:** the prototype classes live in `src/app/globals.css` under `@layer components`, renamed `lm-*` (`.card` → `.lm-card`, `.d-bar` → `.lm-dbar`, …), each with a comment naming its prototype selector. Their inner parts keep the prototype names (`.lm-card .c-name`, `.lm-banner .bt`). Tailwind utilities are for layout glue only (visibility per breakpoint, wrappers). For a new screen, copy the prototype rule into this layer first, then use the class.
- **Breakpoints:** below **768px** the site is the prototype mobile app (`.m-head` + fixed `.tabbar`, all `.m-app` overrides, and the `.lm-mfoot` footer); from **768px** it is the desktop site (`.d-bar` + `.d-nav` + `.d-foot`). The prototype `@container (min-width:720px)` rules apply from 768px. `<main>` is a size container, so the prototype `cqi` font sizes still work. Content box `.lm-pg`: 26px 32px, max 1120px (mobile 14px 14px 22px).
- **Icons:** `src/components/shared/icons.tsx` (the prototype set, not lucide).
- **RTL:** logical properties only, as in the prototype (`inset-inline-*`, `padding-inline`, `margin-inline-*`).

**How fidelity is checked:** with the backend (demo data) running:

```powershell
npm run build
npm run start -- --port 3300
node scripts/visual-compare.mjs --base http://localhost:3300
# Git Bash: MSYS_NO_PATHCONV=1 node scripts/visual-compare.mjs --base http://localhost:3300 --feature 2 --path /c/care
```

This screenshots a prototype feature (`--feature`: 1 home, 2 care list → `/c/care`, 3 velvet lipstick → `/p/demo-velvet-lipstick`, 4 brands → `/brands`; its frames expanded to full height) and the site at the same widths (1158 and 346px) and at 1280×800 and 390×844, in light and dark mode (the site's dark through its `lamsa-theme` cookie), into `e2e/screenshots/feature-<n>/`. Compare the pairs and fix differences. `npm run test:e2e` also checks 360, 768, 1024 and 1440px: no horizontal scroll, tabbar only below 768px, desktop nav from 768px, nothing hidden behind the tabbar.

**Known, intentional differences:** all customer-facing wording uses Modern Standard Arabic even where the prototype uses Levantine Arabic; real product photos instead of the prototype drawings (the demo images carry their own light backgrounds, also in dark mode); brand logos inside the round mark, with the monogram only as a fallback; rail order follows the backend (newest first); category tiles show every top-level category with products, and the desktop columns avoid an orphan tile (1–4 tiles in one row, 5–8 in two balanced rows); the subtitle of the "new" fallback banner is static. Auth (prototype feature 7, `--feature 7 --path /login`): the prototype logs in with an SMS code, the site with a password, so the password field (with a show/hide toggle and the rule hints), the register / forgot-password links and the forgot-password dialog are additions in the prototype's `.fld` / `.inp` / `.link` styles; the real Google button uses Google's own styling; the header's account label has a fixed width (no layout shift); the profile card has a second button (logout from all devices). Cart and favorites (features 6 and 5; `--prepare cart|favorites` fills a guest cart or favorites through the site, then `--state e2e/screenshots/state-<kind>.json`): the item count uses Arabic plural forms ("قطعتان"); the cart adds a "وفّرت" row when there are savings, an issues notice with "تحديث السلة", issue texts under lines, a disabled checkout button with a hint while the cart has issues, and "إفراغ السلة" after the lines; the line price keeps an 8px gap between the struck and the current price (as `.c-price`).

## Cart and favorites

Everything that decides prices, stock, visibility, issues and limits stays in the backend. The site only stores what a guest picked and renders what the backend computes.

Shipping availability comes from each delivery method's `allowed_governorates`. `rif_dimashq` (ريف دمشق) uses provincial shipping by default; an administrator can later add it to the Damascus courier's allowed governorates without a code change.

### Guest storage

`src/features/cart/guest-codec.ts` (pure) and `guest-store.ts`: two httpOnly cookies, read only by server code, `"v1." + base64url(JSON)`:

- `__Host-lamsa_gcart`: `[[product_id, variant_id or 0, quantity, product_slug], …]`, at most 50 lines, quantity 1..99;
- `__Host-lamsa_gfav`: `[[product_id, product_slug], …]`, oldest first, at most 200.

The limits are `guestLimits` in `src/config/site.ts` (the backend defaults). An encoded cookie stays under 3,800 bytes: a cart that would not fit is refused (`CART_LIMIT_REACHED`); 200 favorites always fit, because the slugs of the oldest are dropped (they are only hints). A malformed cookie (another version, bad base64, JSON or shape) is reset by the proxy and logged once per process; single bad entries are dropped. Nothing in them is trusted:

- **Guest cart:** every change writes the cookie and renders `POST /cart/preview`, the same CartOut as `GET /cart` (lines keyed `"<product>:<variant or 0>"`). Add to cart previews the cart **with** the new quantity first; an issue on that line becomes the error the logged-in `POST /cart/items` returns (`INSUFFICIENT_STOCK` with `available`, `OUT_OF_STOCK`, `QUANTITY_LIMIT_EXCEEDED` with `max`, `VARIANT_REQUIRED`, `PRODUCT_NOT_FOUND`); a 51st line is `CART_LIMIT_REACHED`. The cookie is written only when the change is valid.
- **Guest favorites:** a new id is checked with `GET /products?ids=` (visible products, out-of-stock included); the favorites page reads them the same way (two calls of 100 for 200), newest first.

### Merge after login

`src/features/cart/merge.ts`: login, register, Google, complete-profile, link-google and the forced password change call `POST /favorites/merge`, then `POST /cart/merge` with the cookies, then clear them (favorites first: merging them twice is harmless). A failure never blocks the sign-in: the cookies stay and `__Host-lamsa_gmerge` asks the proxy to retry **once** on the next page view. The result is a one-shot toast: "أعدنا <counted products> إلى سلتك" (lines added, merged or capped), plus "عُدّلت بعض المنتجات وفقًا للمخزون المتوفر" when anything was capped or skipped. Nothing merged: no toast.

**Flash toasts** (`src/features/cart/flash.ts`): `lamsa_flash` = `v1.<random id>.<kind>[.<a>[.<b>]]` (merge, cartAdded, favAdded, favRemoved, moved, error code). It is readable by JavaScript, so it never holds names, ids or tokens. The client controller shows it once (the id is remembered in sessionStorage) and deletes it. On a document request the proxy hands it to the page in a header and expires it, so a form posted without JavaScript shows it too, as a CSS-only toast.

### Hearts

There is no client component per card. Every heart is `HeartForm`: a real `<form>` posting to a server action, with a `<button aria-pressed>` holding both icons; CSS shows the filled one when pressed (prototype `.fav.on`), so nothing moves. Without JavaScript it toggles and redirects back. Product cards stay cacheable server components and render unpressed.

**One** client component, `CommerceController`, is mounted once in the layout. It:

- reads the visitor's favorite ids once per page view (a server action: `GET /favorites/ids`, or the cookie) and marks every `[data-product-id]` heart, including hearts that appear later (MutationObserver);
- takes over heart, "انقل إلى السلة" and remove-favorite submits by event delegation (capture phase, before React). It flips every heart of that product on the page at once and calls the action. On failure (`FAVORITES_LIMIT_REACHED`, `PRODUCT_NOT_FOUND`) it reverts and shows the error. It shows the toast ("أُضيف إلى المفضلة" + "المفضلة", "أُزيل من المفضلة") and updates the badges;
- shows flash toasts.

On cached pages, favorited hearts are drawn as outlines until the controller has run (a few hundred ms; color only). The favorites page renders them pressed on the server.

### Badges

Prototype `.badge`, on the desktop heart and bag and on the tabbar's favorites and cart tabs; hidden at 0, "99+" above 99. `CountBadge` subscribes to one tiny store (`badge-store.ts`, `useSyncExternalStore`):

- Small server holes seed it with this request's counts. Logged in: `GET /cart/count` and the length of `GET /favorites/ids`, read once per request. Guests: the cookies.
- Every cart or favorites action returns the new counts, so all badges follow without a reload.

The guest cart badge counts the cookie's quantities; the cart page re-seeds it from the preview's `items_count`, which leaves out lines with an issue.

### Product page

The add button is a form (`addToCart`) with a pending state and no double submit. Success shows the toast "أُضيف إلى السلة" + "عرض السلة". Errors:

- `INSUFFICIENT_STOCK`: "لم يتبقَّ سوى <n>", and the stepper is clamped;
- `OUT_OF_STOCK`: the button is disabled;
- `QUANTITY_LIMIT_EXCEEDED`: the maximum is shown.

Without JavaScript the same form adds and redirects back with a flash toast. Out of stock: "نفدت الكمية", the button disabled, the heart still working, and the hint "أضِفه إلى المفضلة وسنُعلمك عند توفّره من جديد".

### Cart page `/cart`

Prototype `pCart()`: the stored cart (logged in) or the guest preview, rendered by **one** client component, `cart-view.tsx`. It contains:

- `.line` rows: image, name → `/p/<slug>?v=<variant>`, brand + "، " + variant, prices, `.qty.sm`, `.l-rm`;
- the issue under a faded line: "لم يعد المنتج متوفرًا", "لم يعد هذا الخيار متوفرًا", "نفدت الكمية", "لم يتبقَّ سوى <n>" or "الحد الأقصى <n>";
- a notice bar with "تحديث السلة" when there are issues. Logged in: `POST /cart/resolve-issues`. Guests: the same fixes applied to the cookie from the preview's issues;
- the `.summary`:
  - the subtotal per currency (`Amounts`), then "التوصيل: يُحدَّد في الخطوة التالية": the delivery method and its fee depend on the address's governorate, so the cart shows none (checkout does);
  - "وفّرت" per currency when there are savings, then the total per currency;
  - "إتمام الطلب", disabled with a hint while `can_checkout` is false;
- "إفراغ السلة" with a confirmation dialog, and the empty state.

**State:** `server` is the last cart the backend computed.

- **Optimistic updates:** quantities change at once (`useOptimistic`), debounced per line (300 ms). "−" at 1 removes the line (prototype).
- **Reconciliation:** every action returns the new cart, which replaces `server`. Server actions run one at a time, in order, so the last answer is the newest state.
- **Totals:** never computed in the browser; the backend returns per-currency subtotals, delivery fees and totals, which the summary renders unchanged.
- **Errors:** an error reverts only that line and shows the message under it.

`/cart` and `/favorites` are **blocking routes** (`export const instant = false`). They are personal, so they are rendered in full per request instead of being streamed into a Suspense hole: they work without JavaScript and nothing is swapped in after the first paint. Both are `noindex` and never cached. If the backend is unavailable, the page is a 200 with "تعذّر تحميل سلتك الآن، يُرجى المحاولة لاحقًا". Pages never write cookies, so the guest cart is never lost.

### Favorites page `/favorites`

Prototype `pFavs()`: product cards with `.l-actions`, "انقل إلى السلة" (disabled "نفدت الكمية" when out of stock) and remove. Out-of-stock favorites stay listed.

- **Paging:** logged in, 24 per page with the list pager; guests, all of them (at most 200).
- **Move to cart:** logged in, `POST /favorites/{id}/move-to-cart`. Guests add to the guest cart (variable products: the first variant in stock, from the cached product detail) and the product leaves the guest favorites. Toast "نُقل إلى السلة" + "السلة".

### Out of stock while browsing

The backend leaves out-of-stock products out of lists, search, facets and `product_count` (store setting `catalog_hide_out_of_stock`; see "Out of stock while browsing" in the backend README). The site has no filtering logic of its own and no "المتوفر فقط" toggle any more. A category or brand whose products are all sold out shows its "سنضيف منتجات … قريبًا" state and drops out of the home tiles, the category grid and the sitemap. Product pages, favorites and the cart still show such products. The site's own caches follow within 45 s for lists and 120 s for product pages and related rails.

### Tests

- `npm run test`: the cookie codec, flash codes, the merge toast, error mapping, guest fixes and the badge store.
- `e2e/cart.spec.ts`: guest and logged-in flows, the merge, badges on desktop and mobile, the debounce, limits, bad cookies, forms without JavaScript, CLS.
- `e2e/stock.spec.ts`: the `stock` project. It runs alone after the parallel tests because it changes demo stock, activation and the setting through the admin API, and restores them.

## Checkout, orders and addresses

Everything that decides prices, delivery methods and order rules stays in the backend; the site renders what it computes and sends back what the customer confirmed.

### Pages

| Route                    | What                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/checkout`              | Prototype `pCheckout()`: 1 address (radio cards, or the inline form), 2 delivery method, 3 cash on delivery, 4 notes and a collapsible gift message; the `.summary` |
| `/checkout/success/[id]` | Prototype `pSuccess()`: the order number, delivery method (with the carrier-paid note), totals per currency, "تتبّع الطلب" and "متابعة التسوق"                      |
| `/account/orders`        | Prototype order rows, filter chips (الكل / قيد التنفيذ / مكتملة / ملغاة = the backend's `status_group`), the same pager as the catalog and favorites                |
| `/account/orders/[id]`   | Prototype `pOrder()`: status pill, the backend's timeline, items, delivery, address snapshot, payment, totals, "إلغاء الطلب" and "إعادة الطلب"                      |
| `/account/addresses`     | The address book (prototype `.addr` cards): add, edit (`?edit=<id>`), delete (a confirmation), "تعيين كافتراضي"                                                     |

All of them are **blocking routes** (`export const instant = false`, personal data read per request, like `/cart`), `noindex, nofollow`, behind the login gate (`/login?next=<path>`, `safeNext`), and work without JavaScript except the map. There is no client component per row or card: the client code is the checkout form wrapper (pending state, auto-refresh of the selection), the address form with its map, the shared delete dialog, the cancel dialog and the reorder button.

**Not found, with a real 404.** Someone else's order or address, a missing one and a malformed id all answer the same 404. Pages with a dynamic segment stream their shell before `notFound()` can set the status, so `src/proxy.ts` checks document requests to `/account/orders/<id>`, `/checkout/success/<id>` and `/account/addresses?edit=|delete=<id>` against the backend with the customer's token (1.5 s, not cached; backend down: passed through, the page then shows its own not-found).

### Currency and Syrian delivery rules

- Amounts are SYP (`ل.س`) and USD (`$`) only; a legacy order may carry EUR snapshots, which `formatAmount()` prints too. **No amount is ever added or converted on the website.** Subtotals, savings, delivery fees and totals come from the backend as one bucket per currency; `Amounts` (`src/components/shared/price.tsx`) draws them one per line (or on one row with dots in order lists), and the cart summary, the checkout summary, the success page and the order page all use it.
- Delivery is whatever the backend quotes for the **selected address's governorate** (`GET /cart?governorate=`): the Damascus courier (fee in SYP, added to the SYP bucket) or province shipping (fee 0, the backend's note "تُدفع أجرة الشحن لشركة الشحن عند الاستلام" is shown instead of an amount). The website never hard-codes which governorate gets which method; it auto-selects when exactly one is valid, and picking another address re-fetches the methods (soft navigation with JavaScript, the "تحديث" button without).
- The totals the customer confirms are the selected quote's `totals`, carried in a hidden field and sent as `expected_totals`.
- Payment is always cash on delivery (a fixed display in box 3).

### Idempotency and retries

Each render of `/checkout` is one **attempt**: a random id in a hidden field. The `Idempotency-Key` sent to `POST /orders` is `base64url(sha256(attemptId + address + method + notes + gift + totals))` (`src/features/checkout/attempt.ts`, unit-tested):

- a double click, a replayed form post or the automatic retry send the same id and inputs, so the same key: the backend answers with the order it already made (HTTP 200), never a second one;
- changing the address, method, notes, gift message or the totals on screen derives another key; a refreshed page (after a price change, a new address) has a new attempt id, so the customer always confirms anew with a new key;
- a busy backend (`SERVICE_BUSY`, honouring `Retry-After` up to 5 s), a timeout or a network error is retried **once** with the same key, then the message is shown.

Backend errors (`src/features/checkout/actions.ts`): `CART_EMPTY` / `CART_HAS_ISSUES` → `/cart`; `INSUFFICIENT_STOCK` → `/cart` with the available quantity as a toast; `PRICE_CHANGED` → back to `/checkout` with fresh totals, a notice and a new attempt; `DELIVERY_METHOD_NOT_AVAILABLE` / `NOT_FOUND` → the methods refreshed in place with a notice; `ADDRESS_REQUIRED` / `ADDRESS_NOT_FOUND` / `INVALID_LOCATION` → a notice and the address form; any other code → the backend's own Arabic message under the form. The submit button is disabled while pending.

### The address form

One shared component (`src/features/account/components/address-form.tsx`) for `/checkout` (inline) and `/account/addresses`: label, governorate (a select of the backend's `GET /governorates`, cached an hour), area, details (10–500 characters, live counter), notes and the optional map location. The limits mirror the backend (`address-validation.ts`: counted in code points after trimming) and give instant feedback; the server action runs the same check again, then the backend decides and **its Arabic message is shown** (`INVALID_LOCATION`, `ADDRESS_LIMIT_REACHED` (10 addresses), …).

### The address map

Leaflet, loaded only when an address form is on the page (a dynamic import, so no map code in the main bundle; its stylesheet is the static file `public/vendor/leaflet/leaflet.css`, a copy of the package's `leaflet.css` that a unit test keeps equal to the installed version, linked by the map component only, so it is not in the global CSS either). Click or tap places a draggable pin; "استخدم موقعي الحالي" uses browser geolocation (clear Arabic messages for denied, unavailable and outside Syria); "إزالة الموقع" clears it. The map opens on the selected governorate's centre (`config/governorates.ts`, Damascus by default). Points outside Syria's box (lat 32.3–37.4, lng 35.6–42.4) are refused in the browser and by the server action, and the backend checks again. Keyboard: the focused map is a labelled group; arrow keys nudge the pin (Shift: ten times as far), Enter or Space drops it at the centre, `+` and `-` zoom; a live region announces what happened. The map is LTR inside the RTL page. If JavaScript, the tiles or the permission are missing, the rest of the form still submits (the location is optional).

**Tile provider.** By default OpenStreetMap's standard tiles with its credit, which stays visible (its usage policy requires it, and asks for light use: set your own provider for real traffic). Configure it with two public variables, then rebuild:

```
NEXT_PUBLIC_MAP_TILE_URL=https://tiles.example.com/{z}/{x}/{y}.png
NEXT_PUBLIC_MAP_ATTRIBUTION=&copy; <a href="https://example.com">Example</a> contributors
```

The URL needs `{z}`, `{x}` and `{y}` (and may use `{s}`); an invalid value falls back to OpenStreetMap. The order page links to `openstreetmap.org` for a saved location ("عرض على الخريطة").

### Orders

`GET /orders` is filtered by the backend's `status_group` (`active`, `completed`, `cancelled`; "الكل" sends none) and paged 10 at a time; the status pill shows the backend's own `status_label`. The order page draws the backend's `timeline` (every step of the workflow, the current one highlighted, a cancelled order's steps then the cancelled step with its reason) and the **address snapshot exactly as stored**: the Syrian shape (`label, governorate, area, details, latitude, longitude, notes`), the old city / street / building shape, or none (old pickup orders) (`orders/address-snapshot.ts`). "إلغاء الطلب" appears only while the backend says `can_cancel` (pending); a dialog takes an optional reason, and when the store has moved the order on meanwhile the backend's message is shown and the page refreshes. "إعادة الطلب" calls `POST /orders/{id}/reorder` and shows the cart-merge toast ("أعدنا … إلى سلتك" plus the adjusted line), updates the badge and offers the cart.

### Without JavaScript

Every page works as plain HTML and plain form posts, except the map. The checkout selection lives in the URL (`?address=&method=`); radios re-render the page on change with JavaScript, and a "تحديث" button does it without. Next.js does not render a server action's `useActionState` result into the HTML of a no-JavaScript response, so with a plain post a failure is handed back by redirect: `?fs=<id>` names a short-lived, unguessable entry in `lib/form-failure.ts` (per process; another process or a restart just shows the form without the message). With JavaScript the form posts a `js=1` field and gets its failure back directly. Delete is a link to `?delete=<id>`, answered by a confirmation panel (JavaScript turns it into one shared dialog). One-shot toasts after a redirect to the same URL come from `PageFlash`.

### Demo customer

For clicking through checkout by hand on a development backend: sign in with the phone **+963 944 000 111** (country code +963, number `944000111`) and the password `Demo-pass-1234`. The account is not created by a seed script (there is none for customers): it was made through the API and has two addresses, a Damascus one with a map pin ("البيت", the default) and an Aleppo one ("العمل"). Recreate it the same way if the database is reset (`POST /auth/register`, then `POST /users/me/addresses`). Never use it outside development.

### Tests

- Unit (`npm run test`): governorate config and the bounds helper, address validation and backend error mapping, the idempotency-key logic, the checkout action (the key sent, the one automatic retry with the same key, every backend error's next step), the totals field, the status-filter mapping, the address snapshot formats, `Amounts` and `formatAmount`, the proxy's order and address route checks, the new flash kinds.
- `e2e/checkout.spec.ts`: Damascus (courier fee) and province (carrier note) checkouts, a SYP + USD cart, switching address and methods, notes and gift, the inline address form with and without a pin, an out-of-Syria pin, keyboard and geolocation, a changed total, a double click and a replayed post (one order), empty cart, the guest redirect, the success page's owner check, and the no-JavaScript flows.
- `e2e/orders.spec.ts`: pagination and filters, the order page and timeline following admin status changes, cancelling (and the late "not cancellable" case), reorder, someone else's order, no-JavaScript.
- `e2e/addresses.spec.ts`: the governorate list against the map config, CRUD, the default, delete with a dialog, the address limit, someone else's address, no-JavaScript.
- `e2e/checkout-global.spec.ts` (the `stock` project): a delivery fee changed while the customer looks at checkout, a cart with issues, stock running out at confirmation, reorder with an unavailable product.
- `e2e/account-pages.spec.ts`: the four responsive widths of `layout.spec.ts` and the rule that no token reaches the browser through these pages.

## Account settings and notifications

Phase 6 closes the account area. Everything is backend-decided (rules, errors, what counts as read); the site validates with the same rules for instant feedback and shows the backend's own Arabic message for anything it refuses.

### Pages

| Route                      | What                                                                                                                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/account/settings`        | Four boxes: **بياناتي** (name, email), **رقم الهاتف**, **كلمة المرور** (phone accounts) and **تفضيلات الإشعارات**. The inbox links to the last one (`#notifications`)                                                                                    |
| `/account/change-password` | The same password form. It is also the gate page while a temporary password must be changed (`src/proxy.ts` sends every page here with `?next=`); there only "تسجيل الخروج" is offered, and a successful change continues to `next` (default `/account`) |
| `/account/notifications`   | The inbox: unread summary, "تعليم الكل كمقروء", one row per notification, the catalog pager (10 per page), an empty state                                                                                                                                |

All are blocking routes (`export const instant = false`), `noindex, nofollow`, behind the login gate, and work without JavaScript. Forms are `<form action>` with server actions in `src/features/account/settings-actions.ts` and `src/features/notifications/actions.ts`; the shared hook `useSettingsForm` gives the live rules after a field is touched, server errors until that field is edited, one submit at a time and the focus on the first invalid field. A failed plain post comes back by redirect with `?fs=` (see "Without JavaScript" above), never carrying a password.

### Rules the backend enforces (and the site mirrors)

- **Name and email** (`PATCH /users/me`): name 1–100 characters after trimming, required; email optional, up to 255, a valid address (the backend is stricter than the site's shape check and refuses reserved domains such as `.test`: the field then shows the email error); a blank email removes it. The action sends only what changed, so a Google account's own address is never re-sent.
- **Phone** (`POST /users/me/phone`): a **phone account must send `current_password`** (the phone is its login: wrong → `INVALID_CREDENTIALS`, missing → `CURRENT_PASSWORD_REQUIRED`, both shown on the password field); a **Google account sends none** and the form has no password field. `PHONE_TAKEN` (another account has the number) and `INVALID_PHONE` show on the phone field. The number is validated like login and registration (`auth/schemas.ts`, `combinePhone`) and normalized by the backend. **Changing the phone does not end sessions, send an SMS or ask for a code**: the tokens belong to the account, so the visitor stays signed in.
- **Password** (`POST /auth/password/change`, phone accounts only; Google accounts get `NOT_A_PASSWORD_ACCOUNT`, so the page only explains): current password (`INVALID_CREDENTIALS` on its field), new password 8–128 characters, not only digits, not the phone (`WEAK_PASSWORD` with a specific message), different from the current one (`SAME_PASSWORD`). **The backend ends every other session and returns a fresh token pair for this one**: the action stores it (new cookies, the temporary-password flag cleared) and the guest cart merge runs, as after a login. The new tokens never reach the page. A wrong current password is also a 401, so error handling looks at the code (`isSessionGone`), never at the status alone.

### Notification preferences

`GET/PATCH /users/me/notification-preferences` exposes three switches, all on by default; the page renders one row per key the backend returns and has text for (`src/features/notifications/preferences.ts`, checked against the generated schema):

| Key                     | Label (Arabic)    | What it controls in the backend                                                                                              |
| ----------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `notify_marketing`      | العروض والتخفيضات | The store's promotional campaigns (broadcasts to everyone). While it is off they are not pushed **and the inbox hides them** |
| `notify_favorites`      | تنبيهات المفضلة   | "Back in stock" and "price dropped" alerts for products in the favorites (a cooldown per product applies)                    |
| `notify_cart_reminders` | تذكير السلة       | The reminder about a cart left without an order (once per cart change, after the delay the store configured)                 |

`order_updates` is returned as always on: **order status notifications cannot be switched off** (nor can the store's direct messages), so there is no switch for it, only a note. Each switch **saves at once** (the same optimistic idea as the hearts): it moves immediately, the server action runs, and on a failure (the backend's refusal or a lost connection) it moves back and shows the reason; a toast confirms a save. A single save button would hide which change failed and add a step to a one-tap setting. Without JavaScript each switch is its own small form with its own "حفظ" button.

### The inbox

`GET /notifications` returns the customer's own notifications **and the store's broadcasts**, sent ones only, newest first, with `unread_count`; paging is `page` / `page_size` (the site uses 10). "Read" is per customer: a broadcast read by one customer stays unread for the others, so "mark all as read" (`POST /notifications/read-all`) only ever concerns the signed-in customer; `POST /notifications/{id}/read` is idempotent and answers `NOTIFICATION_NOT_FOUND` for anything outside the customer's inbox (someone else's message, a hidden marketing one).

- A row shows the title, the body and the store-time date; unread rows have a dot, a tinted background and a stronger title (and a screen-reader "غير مقروء").
- A notification that **leads somewhere** (the backend's `link`: category, product, brand, new, sale, an https url, or the customer's order, also derived from `order_id`) is one whole `<button>` in a form: the server action marks it read, **looks the destination up from the backend's own list (the form carries only the id and the page)** and redirects there. One without a target is plain text with its own "تعليم كمقروء".
- **Badges**: the unread count is a third kind (`notifications`) in the existing client badge store (`features/cart/badge-store.ts`), shown on the "حسابي" tab of the mobile tabbar, on the desktop header's account entry and next to "الإشعارات" in the account navigation. `getBadgeCounts()` reads it with `GET /notifications/unread-count` (0 for guests); the inbox page seeds the store with what it just read (`UnreadSync`), so opening or marking read updates all three at once.
- There is no per-row client component: rows are server components, rows and "mark all" are plain form posts, the pager is the catalog's `PagerLinks`.

### Demo customer

The demo customer (+963 944 000 111) has two unread notifications to click through, both produced by real actions of earlier work: the order confirmation of a test order (it leads to the order) and the backend's cart reminder.

### Tests

- Unit: `tests/settings-validation.test.ts` (profile, phone and password rules, the reused phone and password schemas, the backend error → field mapping, `isSessionGone`), `tests/notifications.test.ts` (preference rows and their labels, where a notification leads, the notifications badge in the shared store, the new flash kinds, the Arabic plural of the unread count).
- `e2e/settings.spec.ts`: profile rules, save, clear and a backend refusal; phone (missing, wrong and right password, an invalid and a taken number); password (every rule, a wrong current password, the change keeps this session only and signs the other device out, no token in the page or storage after it); every preference switch and that it persists; a failed save moves the switch back; the same forms without JavaScript; another customer's data is not in the page.
- `e2e/notifications.spec.ts`: the empty state, pages of ten, one and all marked read with the badges following (desktop and phone), rows with a link, no-JavaScript paging and marking (including a forged foreign notification id), a foreign notification refused by the backend, no tokens in the pages or in the actions' payloads.
- `e2e/auth.spec.ts`: the forced password change, with and without JavaScript. `e2e/auth-dev.spec.ts`: a Google account's settings (no password anywhere, the phone changes without one). `e2e/account-pages.spec.ts` covers both new pages at 360, 768, 1024 and 1440px.

## Data, empty and error states

Pages never crash or go blank because of the backend:

- **Queries** (`src/features/*/queries.ts`) read through the typed `publicApi` with a 4 s page timeout, inside `"use cache"` functions. `cacheLife` matches the backend TTLs (banners 60 s, products 45 s, categories and brands 300 s), and `cacheTag` is set per kind (`banners`, `products`, `categories`, `brands`) for on-demand revalidation later. Nothing user-specific is cached.
- A cached function **must not throw**: Next.js treats that as a prerender error. `settle()` returns `{ ok: false }` instead and gives that result the short `"seconds"` cache profile. Next.js keeps such entries out of prerenders, so the section becomes a request-time hole (a build without backend still succeeds), and retries about once a second at runtime. `safeQuery()` turns the result into a `QueryResult` (`ok`, `empty` or `unavailable`) and logs a failure at most once a minute per kind.
- **Every home section** has its own `<Suspense>` with a same-size skeleton and its own error boundary (`SectionBoundary`).
- **Fallbacks:**
  - no or unavailable banners: the two prototype banners (sale and new) with the prototype drawings;
  - empty or unavailable rails: the section header with an `.lm-empty-st` message and no "عرض الكل";
  - no categories or no brands: the section is hidden (navigation uses the static config);
  - product without image, or a broken image URL: the prototype bottle silhouette;
  - brand without logo: the monogram on a color hashed from the brand id.
- **Backend down:** every page still returns 200 with the chrome and the fallbacks. In development a dismissible "الخادم غير متاح حاليًا" notice shows at the top.
- Unknown routes use `not-found.tsx` (the prototype `.empty-st`).

## Catalog pages

Category `/c/[slug]`, brand `/brands/[slug]`, `/new`, `/sale` and `/search` share one list template; `/brands` is the brand grid and `/p/[slug]` the product page. Data comes only from `src/features/catalog/queries.ts`.

**List template** (`src/features/catalog/components/list-results.tsx`, prototype `pList()`): list head with the count, one chips row (the category's first select attribute, then its child categories), the selects (brand, price, sort) and "المزيد من الفلاتر" with every facet, removable chips for the active filters, the grid, empty states and the pager (24 per page). The page passes a `scope` (`category`, `brand`, `new`, `sale`, `all` or `search`) that fixes the backend parameter of the page (`category`, `brand`, `is_new`, `on_sale`; `all` has none); the rest comes from the URL.

**Filter URL format:** the backend parameter names, so a list URL maps one to one onto `GET /products`:

| Parameter                 | Example                             | Notes                                                                                |
| ------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| `brand` (repeatable)      | `?brand=demo-baity&brand=demo-ward` | not on a brand page                                                                  |
| `min_price`, `max_price`  | `?min_price=5&max_price=14.99`      | the price select writes these (`lt5`, `5to15`, `gt15` are only accepted as `price=`) |
| `attr.<key>` (repeatable) | `?attr.skin_type=جافة`              | select / multiselect / boolean attributes; numbers as `attr.<key>.min/.max`          |
| `opt.<key>` (repeatable)  | `?opt.color=أحمر`                   | variant options (swatches, sizes)                                                    |
| `on_sale`                 | `?on_sale=true`                     | no `in_stock`: browsing never lists out-of-stock products (an old one is ignored)    |
| `sort`                    | `?sort=price_asc`                   | `newest` (default), `price_asc`, `price_desc`; `relevance` on search                 |
| `q`                       | `/search?q=عطر`                     | search only                                                                          |
| page (in the path)        | `/c/care/page/2?brand=x`            | page 1 is the list path; search keeps `?page=2` (noindex)                            |
| `filters=1`               | `?filters=1`                        | opens the filter form inline (the no-JS form of the sheet)                           |

`parseFilters()` (`filters.ts`) validates and sorts the parameters, so one result has one URL and one cache key. If the backend rejects a parameter (`INVALID_FILTER`), the list drops it, retries (up to three times) and shows a notice. Every change is a navigation (`router.push` with `scroll: false`), so back and forward restore the filters.

**Pages in the path:** page 2+ of a category, brand, new or sale list is `/…/page/[n]` (routes `c/[slug]/page/[n]`, `brands/[slug]/page/[n]`, `new/page/[n]`, `sale/page/[n]`; the views live next to the routes in `category-list.tsx`, `brand-list.tsx` and `flag-list.tsx`). So list metadata reads no search params and stays in the static `<head>` (metadata that reads `searchParams` is streamed into the body, which crawlers without JavaScript and Lighthouse do not see), every page has its own canonical, and pages 2+ are prerendered (up to 10 per list), including for visitors without JavaScript. `hrefWith()` builds these URLs; the old `?page=N` URLs and `…/page/1` redirect (308) in the Proxy.

**Without JavaScript:** streamed Suspense content is revealed by an inline script, so the filtered result needs JavaScript. The category, brand, new and sale lists therefore use the unfiltered first page (`ListPreview`, part of the prerendered shell) as the Suspense fallback: without JavaScript the visitor sees products, links work, and the selects and the filter form below the results are plain GET forms (they navigate; the result stays unfiltered). On a hard load of a filtered URL with JavaScript, a tiny inline script dims the preview with a loading bar (`data-pending`, no layout shift) until the filtered result streams in. Client-side filter changes keep the previous result until the new one is ready. Search keeps the skeleton fallback.

**Product page** (`/p/[slug]`, prototype `pProduct()`): a single client component (`product-purchase.tsx`) for the gallery, variants, quantity and add button. Thumbnails only with two or more images. A variant is selected with `?v=<variant id>`: the server renders that variant (price, availability, images), and changing it client-side updates the URL with `history.replaceState` (no navigation, no history entry). Without `?v` the first variant in stock is selected. The quantity stepper is bounded by `1..min(10, stock_left)`. Add to cart and the heart: see [Cart and favorites](#cart-and-favorites).

**404 status:** pages stream their static shell before `notFound()` can run, so an unknown slug would answer 200 (with noindex). `src/proxy.ts` therefore checks document requests to `/p/*`, `/c/*` and `/brands/*` against the backend detail endpoint, and list pages `…/page/[n]` against the product list (a page exists when it has items; 1.5 s timeout), and rewrites unknown ones to the not-found page with status 404. Invalid page segments (`/page/0`, `/page/x`) are a 404 without a backend call. Not checked: RSC requests (client navigations, where the page's own `notFound()` shows the not-found UI), router prefetches (`Next-Router-Prefetch`, `Next-Router-Segment-Prefetch`) and browser prefetches (`Purpose: prefetch`, `Sec-Purpose: prefetch…`). Results are cached in memory per server process (`existence.ts`: existing slugs 5 minutes, unknown slugs 60 seconds, at most 5,000 entries, least recently used evicted). Backend down, slow or 5xx: passed through, and the page shows its unavailable state.

**SEO:** `generateMetadata` on every catalog page; canonicals drop filters and sort and keep only the page (`/c/care/page/2`); search is `noindex, follow`. JSON-LD: `Product` with an `Offer` (an `AggregateOffer` over the variants for variable products) and a `BreadcrumbList`. `sitemap.ts` lists the static pages, categories, brands (with their pages 2+, from the product counts) and products from the API (at most 50 pages of 100 products), cached for an hour, with the static pages as fallback when the backend is down.

**Caching:** every query is a `"use cache"` function with a `cacheLife` and tags for on-demand revalidation:

| Data                    | Lifetime | Tags                                                              |
| ----------------------- | -------- | ----------------------------------------------------------------- |
| category detail         | 300 s    | `categories`, `category:<slug>`                                   |
| brand detail            | 300 s    | `brands`, `brand:<slug>`                                          |
| product detail, related | 120 s    | `products`, `product:<slug>`                                      |
| product lists, facets   | 45 s     | `products`, plus `category:<slug>` or `brand:<slug>` of the scope |
| sitemap index           | 1 h      | `categories`, `brands`, `products`                                |

A failed backend call is cached for about a second only (`settle()`), never for the full lifetime.

**Page chrome:** every page renders `<PageChrome path title activeTab>` (`src/components/layout/page-chrome.tsx`): the mobile header with the real page title (product, category or brand name), and the active desktop tab (on product pages, the product's top-level category). An e2e test checks that every page renders exactly one mobile header.

**Responsive check:** `node scripts/responsive-check.mjs --base http://localhost:3300` loads every page at 360×740, 390×844, 430×932, 844×390, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080 (dark mode too at 390 and 1280, through the `lamsa-theme` cookie). It reports horizontal scroll, elements outside the viewport, clipped labels, overlapping controls, the wrong chrome for the breakpoint, tap targets under 44px (counting `::before` hit areas), the filter sheet (side, inside the viewport, internal scroll) and 70-character names. Screenshots go to `e2e/screenshots/responsive/`.

## Performance

Measure before changing anything:

```powershell
npx next analyze --output                  # bundle analyzer data in .next/diagnostics/analyze
node scripts/bundle-report.mjs             # client JS per route, by package, our client modules
npm run build; npm run start -- --port 3300
node scripts/lighthouse-runs.mjs --runs 5  # mobile; add --desktop for desktop
```

Rules that keep the client small:

- **No client component per item.** Cards, tiles, images and hearts are server components; client code is limited to the tabbar (active tab), the back button, the section error boundaries, the deferred Toaster, the list filter controls, the product purchase box, the count badges, the one commerce controller (hearts, toasts) and the cart view. Use `clsx` (not `cn()`, which pulls tailwind-merge) in client components with static class lists.
- **Fonts: the system font, no web fonts.** `next/font` is not used any more (no IBM Plex Sans Arabic, no Reem Kufi, nothing downloaded, no `@font-face`). Every token (`--lamsa-body`, `--lamsa-display`, `--font-sans`, `--font-display`, `--font-heading`) resolves to one stack, `--lamsa-font-system` in `src/app/globals.css`: `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Arabic", Arial, sans-serif`, so each visitor sees their own device's default font. The logo is an SVG wordmark (`scripts/build-wordmark.py` shapes "لمسة" from Reem Kufi 700 outlines once and writes `src/components/shared/wordmark-data.ts`), not live text, so it is unaffected and stays a brand mark. `tests/system-font.test.ts` fails if `next/font`, the old variables or a `font-family` that is not a token come back.
- **Above the fold:** the first two cards of the first rail and the first banner image are preloaded with high priority.

**Lighthouse on a slow machine:** Lighthouse simulates a phone by slowing the host CPU 4×, assuming a host with a benchmark index of at least 1000. On a slower host it warns ("The tested device appears to have a slower CPU than Lighthouse expects") and the mobile score mostly reflects the machine. Check `environment.benchmarkIndex` in the report before comparing numbers, and compare builds on the same machine at the same time.

## Dependency policy

**Pin exact versions at least 2 weeks old, unless a newer patch fixes a published security advisory; in that case use the smallest patched version.**

- `next` and `eslint-config-next` are on **16.4.1**: 16.4.0 is affected by GHSA-673q-mjm6-r5xr (critical), GHSA-2464-fhr4-w9xw (critical) and GHSA-p3m5-59mp-jv5r (high).
- `zod` is on **4.6.6** (GHSA-mrhx-c7xc-m3w5). An `overrides` entry forces it for transitive copies too (the `shadcn` CLI pins an older one).
- `leaflet` is on **1.9.4** (the address map; imported dynamically, so it stays out of the main bundle) with its types `@types/leaflet` **1.9.22**.
- **Before deploying:** upgrade `next` and `eslint-config-next` to the newest 16.4.x patch that is at least 2 weeks old (or newer if a security fix requires it), then re-run all checks.

## Security updates

- Run `npm audit` regularly (the full report, including dev dependencies). `npm run audit` must report no high or critical issues before every commit.
- Before every deploy, re-check `next` for new advisories ([GitHub advisories for next](https://github.com/vercel/next.js/security/advisories)) and apply the smallest patched version.
- TODO: Content-Security-Policy (see `next.config.ts`).

## Mobile UX parity with the app (theme, tabbar, entry points)

Ported from lamsa_app.

- **Light by default.** Every new visitor gets the light theme, even on a device set to dark. Dark is opt-in: the `ThemeToggle` in the footer (desktop and mobile) and in Settings → المظهر stores `lamsa-theme=dark|light` (cookie, one year). The root layout cannot read cookies without making every page dynamic (Cache Components), so `THEME_INIT_SCRIPT` (`src/lib/theme.ts`) runs in `<head>` before first paint, sets `data-theme="dark"` on `<html>` and updates `<meta name="theme-color">`; `<html>` has `suppressHydrationWarning` for that. Without JavaScript the site is light. Color token values are unchanged. Scripts that screenshot dark (`shots`, `responsive-check`, `visual-compare`) set the cookie.
- **Mobile tabbar.** Background `--lamsa-surface-2` (`#f1e5ea` light, `#2c2029` dark) against the page's `--lamsa-bg` (`#f7f0f2` / `#161015`). After the first navigation `Tabbar` sets `data-pop` on the `<nav>` (a DOM attribute, no re-render), so the newly active icon plays `lm-tab-pop` (scale 0.6 → 1, 260ms, `cubic-bezier(0.34, 1.56, 0.64, 1)` = easeOutBack). `prefers-reduced-motion` already switches all animations off. Routing is unchanged.
- **كل المنتجات and علب الهدايا.** `/products` (and `/products/page/[n]`) is the unfiltered list: `FlagList` with the `all` scope, the same filters, pager and empty state as `/new` and `/sale`; the Proxy checks its pages 2+ (`existence.ts`) and the sitemap lists it. The gift boxes are the category `GIFTS_CATEGORY_SLUG` (`demo-gifts`, `src/config/site.ts`) at `/c/demo-gifts`; `getGiftsEntry()` gives its backend name (fallback «علب الهدايا»), and is `null` (entry hidden) when the category is missing or has no products. Entry points: the first two tiles of Home's "تسوّق حسب القسم", the first tiles of the الأقسام page, and desktop nav links (كل المنتجات first, the gifts link last, in a `<Suspense>` hole so the static header does not wait for the backend).
- **Home chip row removed.** Home no longer shows the six section chips (جديد، الماركات، مكياج، عناية وعطور، شعر، التخفيضات). They stay on `/new`, `/sale`, `/brands`, `/c/*` as sibling navigation. From Home, `/new` and `/sale` are reached through the rails' "عرض الكل", `/brands` through "كل الماركات", the categories through the tiles, and all of them through the الأقسام tab and the desktop nav.
- **Brands grid.** Checked at 320 and 360px with 1.5× text and a 60-character Arabic name: no overflow (cards size to their content and wrap), so no change; `e2e/theme-and-entries.spec.ts` keeps a regression test.

## Footer: app badges and social links

One global footer (`src/components/layout/footer.tsx`, part of `SiteShell`, so every page has it). It renders twice and CSS shows one: `.lm-dfoot` from 768px (the prototype `.d-foot`, with a new row above it) and `.lm-mfoot` below 768px (new: the mobile app had no footer). Both contain, in this order: **حمّل تطبيق لمسة** (store badges), **تابعونا** (social icons) and the theme switch.

- **Mobile footer placement.** At the very end of the page content, in the normal flow (not fixed, not sticky): it scrolls with the page. Its bottom padding is `--lamsa-tabbar-h + env(safe-area-inset-bottom) + 20px`, so at the end of any page the last line sits above the fixed tabbar (`.lm-main` has no bottom padding any more; the footer owns that space). Always in the shell, not per page, so every page behaves the same.
- **Theme switch.** A 44px-tall pill with a visible "المظهر" label and a 2px ink border; inside, a track with both a sun and a moon (20px), an accent thumb under the active one. The accessible name is the action ("المظهر الداكن" / "المظهر الفاتح"). In Settings the label is dropped (the section heading says it).

### Filling in the app store links (when the app is published)

Set these in the production environment (`.env.local` / the deployment's env), then **rebuild** (`NEXT_PUBLIC_*` are inlined at build time):

| Variable                      | Fill in with                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_GOOGLE_PLAY_URL` | the Play Store page, `https://play.google.com/store/apps/details?id=<package>` |
| `NEXT_PUBLIC_APP_STORE_URL`   | the App Store page, `https://apps.apple.com/app/id<number>`                    |

They are read in `src/config/site.ts` (`appStores`). While a value is empty the badge is shown greyed out with a "قريبًا" tag and is not a link (the section is not hidden). Each badge goes live on its own as soon as its variable is set. Only absolute `http(s)` URLs are accepted; anything else counts as empty.

### Filling in the social links

| Variable                    | Example                                                                         |
| --------------------------- | ------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_INSTAGRAM_URL` | `https://instagram.com/<account>`                                               |
| `NEXT_PUBLIC_FACEBOOK_URL`  | `https://facebook.com/<page>`                                                   |
| `NEXT_PUBLIC_WHATSAPP_URL`  | `https://wa.me/963944000111` (or just the number, which becomes a `wa.me` link) |

Read in `src/config/site.ts` (`socialLinks`). Unlike the badges, an icon whose URL is empty is **not rendered at all**, and with all three empty the whole "تابعونا" block disappears. Links open in a new tab (`rel="noopener noreferrer"`).

## Home quick shortcuts and the scroller edge fix

- **Shortcuts (mobile only).** Two pill links under the Home search field: "كل المنتجات" (`/products`, `ALL_PRODUCTS_HREF`) and the gift boxes (`GIFTS_HREF`, labelled with the backend category's own name, hidden if the category does not exist, like the desktop nav link). Not shown from 768px: the desktop nav already starts with "كل المنتجات" and ends with the gift boxes. Component: `src/features/catalog/components/home-shortcuts.tsx`.
- **Edge gap.** The banner carousel, the product rails and the brand row scroll horizontally inside `.lm-pg`'s 14px side padding, so the content scrolling out was cut 14px short of the screen edge (a dead vertical strip next to the screen edge). On mobile they now bleed to the edges (`margin-inline: -14px; padding-inline: 14px; scroll-padding-inline: 14px`), so the first item still sits on the page margin at rest. `e2e/home-footer.spec.ts` checks 360/390/414px: edge to edge, first item at 14px, no horizontal scroll.

## Live order updates

An enhancement of `/account/orders` and `/account/orders/<id>` (not the confirmation page, which shows no status): when an admin changes an order, its status pill changes at once and the page's server data is refetched, with no reload and no visible "live" indicator.

- **Ticket (BFF):** the browser cannot read the httpOnly session cookie, so `POST /api/realtime/ticket` (`src/app/api/realtime/ticket/route.ts`) reads it, calls the backend's `POST /realtime/ticket` with the Bearer token and returns only `{ticket, expires_in, ws_path, max_connection_seconds}`. The access token never reaches browser JavaScript. The proxy does not run for `/api`, so a stale access cookie answers 401; the page then calls `router.refresh()` (a page request, which the proxy refreshes) and the client asks again.
- **Socket:** opened directly to the backend (Next.js route handlers cannot hold a WebSocket upgrade) at `NEXT_PUBLIC_REALTIME_URL` + the ticket's `ws_path`. **The site's origin must be in the backend's `CORS_ORIGINS`** (production origin too), otherwise the backend closes the socket with 4403 and the client stops quietly.
- **Client:** `src/lib/realtime/` (framework-free: fresh ticket per attempt, backoff 1s→30s with jitter; 4401 retry, 4001 reconnect now, 4403/4408 stop, 1013 backoff; resync and every reconnect refetch). `src/features/orders/realtime/`: `<OrderRealtime>` (renders nothing; mounted by the two pages), `LiveStatusPill` (shows the event's Arabic `status_label` until the server data catches up) and a debounced `router.refresh()` that re-runs the (uncached) server components.
- **Off by default:** with `NEXT_PUBLIC_REALTIME_URL` empty, or if the socket never connects, nothing changes: the pages render and work exactly as before. At most 5 connections per customer (extra tabs/devices evict the oldest, which then stays off until the next page load).
