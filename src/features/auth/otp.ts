import "server-only";

import { getApi, unwrap } from "@/lib/api/client";
import { withAccess } from "@/lib/auth/action-session";

import { retryOnceIfBusy } from "./retry";
import type { OtpChallenge } from "./otp-types";

/**
 * auth: the calls of a phone verification (OTP), shared by registration, the Google signup
 * and the phone change. They throw ApiError; the actions map it with mapAuthError.
 */

function challengeOf(out: {
  challenge_id: string;
  expires_in: number;
  resend_after: number;
}): OtpChallenge {
  return {
    challengeId: out.challenge_id,
    expiresIn: out.expires_in,
    resendAfter: out.resend_after,
  };
}

/** Sends a code to a new account's phone (`signupToken`: a Google signup). */
export async function requestSignupCode(
  phone: string,
  signupToken: string | null = null,
): Promise<OtpChallenge> {
  const api = await getApi({ accessToken: null });
  return challengeOf(
    await retryOnceIfBusy(() =>
      unwrap(
        api.POST("/auth/phone-otp/request", {
          body: {
            phone,
            ...(signupToken ? { signup_token: signupToken } : {}),
          },
        }),
      ),
    ),
  );
}

/** Sends a code to the NEW phone of a signed-in user. */
export async function requestChangeCode(phone: string): Promise<OtpChallenge> {
  return challengeOf(
    await withAccess((api) =>
      retryOnceIfBusy(() =>
        unwrap(api.POST("/users/me/phone/otp/request", { body: { phone } })),
      ),
    ),
  );
}

/** Checks the code: the one-time token the account request needs, and its lifetime. */
export async function verifyCode(
  challengeId: string,
  code: string,
): Promise<{ token: string; expiresIn: number }> {
  const api = await getApi({ accessToken: null });
  const out = await retryOnceIfBusy(() =>
    unwrap(
      api.POST("/auth/phone-otp/verify", {
        body: { challenge_id: challengeId, code },
      }),
    ),
  );
  return { token: out.verification_token, expiresIn: out.expires_in };
}
