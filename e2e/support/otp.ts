import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Verification codes, read from what the e2e backend logs (OTP_BACKEND=log; see
 * ./otp-backend.mjs). Every phone in the suite is unique, so the codes of one phone are
 * the codes of one test, oldest first.
 */
export const OTP_LOG = resolve(process.cwd(), "e2e", "otp.log");

// "… OTP (log backend) for +963933000111: 304260 {"request_id": "…"}"
const LINE = /OTP \(log backend\) for (\S+): (\d+)/;
const NEWLINE = /\r?\n/;

export function otpCodes(phone: string): string[] {
  if (!existsSync(OTP_LOG)) return [];
  const codes: string[] = [];
  for (const line of readFileSync(OTP_LOG, "utf8").split(NEWLINE)) {
    const match = LINE.exec(line);
    if (match && match[1] === phone) codes.push(match[2]!);
  }
  return codes;
}

/**
 * The code sent to `phone`: the `count`-th one (1 = the first), once it is logged. Ask for
 * the next one after a resend.
 */
export async function waitForOtp(
  phone: string,
  count = 1,
  timeoutMs = 15_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const codes = otpCodes(phone);
    if (codes.length >= count) return codes[count - 1]!;
    if (Date.now() > deadline)
      throw new Error(`No OTP code number ${count} for ${phone} in the log`);
    await new Promise((resolveTimer) => setTimeout(resolveTimer, 150));
  }
}
