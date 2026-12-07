"use client";

import { t } from "@/i18n";
import { useLock } from "@/features/auth/components/use-auth-submit";

/**
 * "Send the code again": enabled once the backend's cooldown has passed (`resendIn`
 * seconds from when the page was rendered). Without JavaScript it is simply enabled and the
 * backend refuses a too early request.
 */
export function ResendCodeButton({ resendIn }: { resendIn: number }) {
  const { secondsLeft } = useLock(resendIn);
  return (
    <button
      type="submit"
      className="lm-link"
      data-otp-resend
      disabled={secondsLeft > 0}
    >
      {secondsLeft > 0 ? (
        <>
          {t("auth.otp.resendIn")}{" "}
          <span className="lm-num" dir="ltr">
            {Math.floor(secondsLeft / 60)}:
            {String(secondsLeft % 60).padStart(2, "0")}
          </span>
        </>
      ) : (
        t("auth.otp.resend")
      )}
    </button>
  );
}
