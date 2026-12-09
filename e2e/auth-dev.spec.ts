import { randomBytes } from "node:crypto";

import {
  loginViaApi,
  PASSWORD,
  registerViaApi,
  setEmailInDb,
  uniquePhone,
} from "./support/backend";
import {
  cookieValue,
  enterCode,
  expect,
  ready,
  submitButton,
  test,
} from "./support/fixtures";
import { waitForOtp } from "./support/otp";

// `next dev` against the backend (GOOGLE_DEV_MODE=true there): the dev Google button.
test.describe.configure({ timeout: 180_000 });

async function clickDevGoogle(page: import("@playwright/test").Page) {
  await page.goto("/login", { timeout: 150_000 });
  await ready(page);
  const button = page.locator(".lm-btn.google");
  await expect(button).toHaveText(/دخول تجريبي بـ Google/);
  await button.click();
}

test("Google dev: a new user completes the profile, then comes back", async ({
  page,
  accounts,
}) => {
  await clickDevGoogle(page);
  await page.waitForURL("/complete-profile", { timeout: 60_000 });
  const sub = (await cookieValue(page, "lamsa_devg")) ?? "";
  expect(sub).toMatch(/^[a-f0-9]{16}$/);
  accounts.google(sub);

  // Signup token: its own short-lived httpOnly cookie, never in the URL or the page.
  const signup = (await page.context().cookies()).find(
    (cookie) => cookie.name === "lamsa_su",
  );
  expect(signup?.httpOnly).toBe(true);
  expect((signup?.expires ?? 0) - Date.now() / 1000).toBeLessThanOrEqual(600);
  expect(await page.content()).not.toContain(signup?.value ?? "-");

  await ready(page);
  await expect(page.locator('[data-field="name"]:visible')).toHaveValue(
    "مستخدم تجريبي",
  );
  await page.locator('[data-field="name"]:visible').fill("e2e-google تجربة");
  const phone = uniquePhone();
  await page.locator('[data-field="phone"]:visible').fill(phone.national);
  await submitButton(page).click();
  await enterCode(page, phone.e164);
  await page.waitForURL("/", { timeout: 60_000 });
  await expect(page.locator(".lm-acct span:visible")).toHaveText("e2e-google");
  expect(await cookieValue(page, "lamsa_su")).toBeUndefined();

  await page.goto("/account");
  await expect(page.locator(".lm-acc-meta span").last()).toHaveText(
    "سجّلت الدخول عبر Google",
  );
  await page
    .locator(".lm-acc-card button", { hasText: /^تسجيل الخروج$/ })
    .click();
  await page.waitForURL("/");

  // Same browser, same dev cookie: the same (now registered) user, straight in.
  await clickDevGoogle(page);
  await page.waitForURL("/", { timeout: 60_000 });
  await expect(page.locator(".lm-acct span:visible")).toHaveText("e2e-google");
});

test("Google dev: an email that matches a phone account asks for its password, then links", async ({
  page,
  accounts,
  context,
  baseURL,
}) => {
  // A phone account whose email is the one the dev Google token carries.
  const sub = randomBytes(8).toString("hex"); // a fresh Google subject per run
  const user = uniquePhone();
  accounts.phone(user.e164);
  await registerViaApi("e2e-link", user.e164, PASSWORD);
  setEmailInDb(user.e164, `dev-${sub}@example.test`);
  await context.addCookies([
    { name: "lamsa_devg", value: sub, url: baseURL ?? "http://localhost:3000" },
  ]);

  await clickDevGoogle(page);
  await page.waitForURL("/link-google", { timeout: 60_000 });

  // The link token: its own short-lived httpOnly cookie, never in the URL or the page.
  const link = (await page.context().cookies()).find(
    (cookie) => cookie.name === "lamsa_gl",
  );
  expect(link?.httpOnly).toBe(true);
  expect((link?.expires ?? 0) - Date.now() / 1000).toBeLessThanOrEqual(600);
  expect(await page.content()).not.toContain(link?.value ?? "-");
  expect(await cookieValue(page, "lamsa_su")).toBeUndefined();
  await ready(page);
  await expect(page.locator(".lm-hint")).toContainText(
    `dev-${sub}@example.test`,
  );

  // A wrong password: under the field, still on the page, nothing linked.
  await page.locator('[data-field="password"]:visible').fill("Wrong-pass-9999");
  await submitButton(page).click();
  await expect(
    page.locator('[data-field-error="password"]:visible'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/link-google$/);

  // The right one: signed in as the phone account, the link cookie is gone.
  await page.locator('[data-field="password"]:visible').fill(PASSWORD);
  await submitButton(page).click();
  await page.waitForURL("/", { timeout: 60_000 });
  await expect(page.locator(".lm-acct span:visible")).toHaveText("e2e-link");
  expect(await cookieValue(page, "lamsa_gl")).toBeUndefined();
  await page.goto("/account");
  await expect(page.locator(".lm-acc-meta span").last()).not.toHaveText(
    "سجّلت الدخول عبر Google",
  ); // auth_provider stays "phone"
  await page
    .locator(".lm-acc-card button", { hasText: /^تسجيل الخروج$/ })
    .click();
  await page.waitForURL("/");

  // Both ways work now: Google goes straight in, and so does the password.
  await clickDevGoogle(page);
  await page.waitForURL("/", { timeout: 60_000 });
  await expect(page.locator(".lm-acct span:visible")).toHaveText("e2e-link");
  expect((await loginViaApi(user.e164, PASSWORD)).user.phone).toBe(user.e164);
});

test("Google dev: PHONE_TAKEN on complete-profile", async ({
  page,
  accounts,
}) => {
  const taken = uniquePhone();
  accounts.phone(taken.e164);
  await registerViaApi("e2e-taken", taken.e164, PASSWORD);

  await clickDevGoogle(page);
  await page.waitForURL("/complete-profile", { timeout: 60_000 });
  accounts.google((await cookieValue(page, "lamsa_devg")) ?? "");
  await ready(page);
  await page.locator('[data-field="phone"]:visible').fill(taken.national);
  await submitButton(page).click();
  await expect(
    page.locator('[data-field-error="phone"]:visible'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/complete-profile$/);
});

test("Google account settings: no password anywhere, the phone changes without one", async ({
  page,
  accounts,
}) => {
  await clickDevGoogle(page);
  await page.waitForURL("/complete-profile", { timeout: 60_000 });
  const sub = (await cookieValue(page, "lamsa_devg")) ?? "";
  accounts.google(sub);
  await ready(page);
  await page.locator('[data-field="name"]:visible').fill("e2e-google إعدادات");
  const phone = uniquePhone();
  await page.locator('[data-field="phone"]:visible').fill(phone.national);
  await submitButton(page).click();
  await enterCode(page, phone.e164);
  await page.waitForURL("/", { timeout: 60_000 });

  await page.goto("/account/settings", { timeout: 150_000 });
  await page.locator('html[data-hydrated="1"]').waitFor({ timeout: 60_000 });
  // The password section only explains; the phone form has no password field.
  await expect(page.getByTestId("google-password-note")).toBeVisible();
  await expect(page.locator('[data-settings-form="password"]')).toHaveCount(0);
  const phoneForm = page.locator('[data-settings-form="phone"]:visible');
  await expect(phoneForm).toBeVisible();
  await expect(phoneForm.locator('[data-field="currentPassword"]')).toHaveCount(
    0,
  );

  // The Google address (not one the backend would accept as new) stays when only the name changes.
  const profile = page.locator('[data-settings-form="profile"]:visible');
  await expect(profile.locator('[data-field="email"]')).toHaveValue(
    /^dev-[a-f0-9]{16}@example\.test$/,
  );
  await profile.locator('[data-field="name"]').fill("e2e-google جديد");
  await profile.locator("button[type=submit]").click();
  await expect(page.locator(".lm-toast").first()).toContainText(
    "تم حفظ بياناتك",
  );

  const target = uniquePhone();
  await phoneForm.locator('[data-field="phone"]').fill(target.national);
  await phoneForm.locator("button[type=submit]").click();
  // Step 2: the code sent to the new number; a Google account has no password to give.
  const confirm = page.locator('[data-settings-form="phone"]:visible');
  await expect(page.locator("[data-otp-phone]")).toHaveText(target.e164);
  await expect(confirm.locator('[data-field="currentPassword"]')).toHaveCount(
    0,
  );
  await confirm
    .locator('[data-field="code"]')
    .fill(await waitForOtp(target.e164));
  await confirm.locator("button[type=submit]").click();
  // (The earlier "saved" toast may still be on screen: match this one by its text.)
  await expect(
    page.locator(".lm-toast", { hasText: "تم تغيير رقم الهاتف" }),
  ).toBeVisible();
  await expect(page.getByTestId("current-phone")).toHaveText(target.e164);

  // The password page explains too; the backend's own guard is NOT_A_PASSWORD_ACCOUNT.
  await page.goto("/account/change-password");
  await expect(page.locator(".lm-note")).toContainText("Google");
  await expect(page.locator('[data-settings-form="password"]')).toHaveCount(0);
});

test("Google dev: a wrong code is refused, the number can be edited, then the account is made", async ({
  page,
  accounts,
}) => {
  await clickDevGoogle(page);
  await page.waitForURL("/complete-profile", { timeout: 60_000 });
  accounts.google((await cookieValue(page, "lamsa_devg")) ?? "");
  await ready(page);
  const first = uniquePhone();
  const second = uniquePhone();
  await page.locator('[data-field="phone"]:visible').fill(first.national);
  await submitButton(page).click();
  await expect(page.locator("[data-otp-phone]")).toHaveText(first.e164);

  const real = await waitForOtp(first.e164);
  const wrong = real === "000000" ? "111111" : "000000";
  await page.locator('[data-field="code"]:visible').fill(wrong);
  await submitButton(page).click();
  await expect(page.locator('[data-field-error="code"]:visible')).toContainText(
    "رمز التحقق غير صحيح",
  );

  // Edit the number: back to the details as typed, the signup is still alive.
  await page.locator("[data-otp-edit]").click();
  await expect(page.locator('[data-field="phone"]:visible')).toHaveValue(
    first.national,
  );
  await page.locator('[data-field="phone"]:visible').fill(second.national);
  await submitButton(page).click();
  await enterCode(page, second.e164);
  await page.waitForURL("/", { timeout: 60_000 });
  await page.goto("/account");
  await expect(page.locator(".lm-acc-meta span").last()).toHaveText(
    "سجّلت الدخول عبر Google",
  );
});
