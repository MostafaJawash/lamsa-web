import {
  call,
  loginViaApi,
  PASSWORD,
  registerViaApi,
  uniquePhone,
} from "./support/backend";
import { otpCodes, waitForOtp } from "./support/otp";
import {
  codeField,
  enterCode,
  expect,
  ready,
  submitButton,
  test,
} from "./support/fixtures";

/**
 * Phone verification (OTP) on the website: the registration's second step. The e2e backend
 * logs every code instead of sending it (OTP_BACKEND=log, e2e/support/otp-backend.mjs);
 * the tests read it there.
 */

async function fillDetails(
  page: import("@playwright/test").Page,
  national: string,
  name = `e2e-otp ${Date.now()}`,
  password = PASSWORD,
) {
  await page.locator('[data-field="name"]:visible').fill(name);
  await page.locator('[data-field="phone"]:visible').fill(national);
  await page.locator('[data-field="password"]:visible').fill(password);
  await submitButton(page).click();
}

test.describe("registration: the code step", () => {
  test("the code goes to the phone, then the account is made", async ({
    page,
    accounts,
  }) => {
    const phone = uniquePhone();
    accounts.phone(phone.e164);
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, phone.national, "e2e-otp ليلى");

    await expect(codeField(page)).toBeVisible();
    await expect(page.locator("[data-otp-phone]")).toHaveText(phone.e164);
    // Nobody is signed in until the code is accepted.
    expect(otpCodes(phone.e164)).toHaveLength(1);
    await expect(page.locator('[data-field="name"]')).toHaveCount(0);

    await enterCode(page, phone.e164);
    await page.waitForURL("/");
    await expect(page.locator(".lm-acct span:visible")).toHaveText("e2e-otp");
    const pair = await loginViaApi(phone.e164, PASSWORD);
    expect(pair.user.phone).toBe(phone.e164);
  });

  test("a wrong code is refused on the field with the attempts left; the right one still works", async ({
    page,
    accounts,
  }) => {
    const phone = uniquePhone();
    accounts.phone(phone.e164);
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, phone.national);

    const real = await waitForOtp(phone.e164);
    const wrong = real === "000000" ? "111111" : "000000";
    await expect(codeField(page)).toBeVisible();
    await codeField(page).fill(wrong);
    await submitButton(page).click();
    await expect(
      page.locator('[data-field-error="code"]:visible'),
    ).toContainText("رمز التحقق غير صحيح");
    await expect(
      page.locator('[data-field-error="code"]:visible'),
    ).toContainText("4");

    // Short or empty input never leaves the browser.
    await codeField(page).fill("12");
    await submitButton(page).click();
    await expect(
      page.locator('[data-field-error="code"]:visible'),
    ).toBeVisible();
    expect(otpCodes(phone.e164)).toHaveLength(1);

    // Arabic-Indic digits are accepted like the ASCII ones.
    const arabic = real.replace(/\d/g, (digit) =>
      String.fromCharCode(0x0660 + Number(digit)),
    );
    await codeField(page).fill(arabic);
    await submitButton(page).click();
    await page.waitForURL("/");
  });

  test("five wrong codes kill the code: a new one is asked for with the resend button", async ({
    page,
    accounts,
  }) => {
    test.setTimeout(120_000);
    const phone = uniquePhone();
    accounts.phone(phone.e164);
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, phone.national);

    const real = await waitForOtp(phone.e164);
    const wrong = real === "000000" ? "111111" : "000000";
    await expect(codeField(page)).toBeVisible();
    for (let attempt = 0; attempt < 5; attempt++) {
      await codeField(page).fill(wrong);
      await submitButton(page).click();
      await expect(page.locator(".lm-err:visible").first()).toBeVisible();
    }
    // The fifth wrong guess killed the code: the message says to ask for a new one.
    await expect(page.locator(".lm-err [role=alert]:visible")).toContainText(
      "اطلب رمزًا جديدًا",
    );

    const resend = page.locator("[data-otp-resend]");
    await expect(resend).toBeEnabled({ timeout: 15_000 });
    await resend.click();
    await expect(page.locator("[data-otp-notice]")).toBeVisible();
    await enterCode(page, phone.e164, 2);
    await page.waitForURL("/");
  });

  test("resend waits for the cooldown, then sends a new code", async ({
    page,
    accounts,
  }) => {
    const phone = uniquePhone();
    accounts.phone(phone.e164);
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, phone.national);

    const resend = page.locator("[data-otp-resend]");
    await expect(resend).toBeDisabled();
    await expect(resend).toContainText("إعادة الإرسال بعد");
    await expect(resend).toBeEnabled({ timeout: 15_000 });
    await resend.click();
    await expect(page.locator("[data-otp-notice]")).toBeVisible();
    await expect(resend).toBeDisabled();
    expect(await waitForOtp(phone.e164, 2)).toMatch(/^\d{6}$/);
    // The first code belongs to a replaced challenge: only the newest one is accepted.
    await enterCode(page, phone.e164, 2);
    await page.waitForURL("/");
  });

  test("editing the number goes back to the details as typed and sends a new code to the new number", async ({
    page,
    accounts,
  }) => {
    const first = uniquePhone();
    const second = uniquePhone();
    accounts.phone(second.e164);
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, first.national, "e2e-otp edit");
    await expect(codeField(page)).toBeVisible();

    await page.locator("[data-otp-edit]").click();
    await expect(page.locator('[data-field="name"]:visible')).toHaveValue(
      "e2e-otp edit",
    );
    await expect(page.locator('[data-field="phone"]:visible')).toHaveValue(
      first.national,
    );
    await page.locator('[data-field="phone"]:visible').fill(second.national);
    await submitButton(page).click();
    await enterCode(page, second.e164);
    await page.waitForURL("/");
    expect(otpCodes(first.e164)).toHaveLength(1);
    expect((await loginViaApi(second.e164, PASSWORD)).user.phone).toBe(
      second.e164,
    );
  });

  test("a taken phone is refused on the first step: no code is sent", async ({
    page,
    accounts,
  }) => {
    const taken = uniquePhone();
    accounts.phone(taken.e164);
    await registerViaApi("e2e-otp-taken", taken.e164, PASSWORD);
    const before = otpCodes(taken.e164).length;
    await page.goto("/register");
    await ready(page);
    await fillDetails(page, taken.national);
    await expect(
      page.locator('[data-field-error="phone"]:visible'),
    ).toBeVisible();
    await expect(codeField(page)).toHaveCount(0);
    expect(otpCodes(taken.e164)).toHaveLength(before);
  });

  test("the backend refuses a registration without a verified phone", async () => {
    const phone = uniquePhone();
    await expect(
      call("POST", "/auth/register", {
        body: { name: "e2e-otp-raw", phone: phone.e164, password: PASSWORD },
      }),
    ).rejects.toMatchObject({ code: "PHONE_NOT_VERIFIED" });
  });
});
