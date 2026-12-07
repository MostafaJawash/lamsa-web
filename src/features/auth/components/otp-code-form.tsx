"use client";

import { useState, useTransition } from "react";

import { t } from "@/i18n";

import type { AuthFailure, AuthResult, FormError } from "../errors";
import type { OtpChallenge, OtpStartResult } from "../otp-types";
import { normalizeCode, otpCode } from "../schemas";
import * as z from "zod/mini";

import { TextField } from "./fields";
import { FormErrorView } from "./form-error";
import { SubmitButton } from "./submit-button";
import { currentNext, useLock } from "./use-auth-submit";

function formatWait(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The code step of a phone verification (registration, Google signup): the code field, the
 * resend button with its cooldown and a way back to the details. Used inside the form of
 * the flow, which keeps the details; `verify` finishes the flow (it redirects on success),
 * `resend` asks for a new code. A failure about the details (taken phone, weak password,
 * a verification that is gone) goes back to the flow through `onBack`.
 */
export function OtpCodeForm({
  phone,
  challenge: initial,
  verify,
  resend,
  onBack,
  submitLabel = t("auth.otp.confirm"),
}: {
  /** The number the code went to, as shown (E.164). */
  phone: string;
  challenge: OtpChallenge;
  verify: (
    step: { challengeId: string; code: string },
    next: string | null,
  ) => Promise<AuthResult>;
  resend: () => Promise<OtpStartResult>;
  /** The details are wrong (`failure`) or the visitor wants to change the number (null). */
  onBack: (failure: AuthFailure | null) => void;
  submitLabel?: string;
}) {
  const [challenge, setChallenge] = useState(initial);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<FormError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [sending, startSending] = useTransition();
  const cooldown = useLock(initial.resendAfter);
  const lock = useLock();

  function show(failure: AuthFailure) {
    setCodeError(failure.fieldErrors.code ?? null);
    setFormError(failure.formError);
    lock.lock(failure.retryAfter);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || lock.secondsLeft > 0) return;
    const parsed = z.safeParse(otpCode, code);
    if (!parsed.success) {
      setCodeError(
        parsed.error.issues[0]?.message ?? t("auth.otp.codeInvalid"),
      );
      return;
    }
    setCodeError(null);
    setFormError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await verify(
        { challengeId: challenge.challengeId, code: normalizeCode(code) },
        currentNext(),
      );
      if (!result || result.ok) return;
      const aboutDetails = Object.keys(result.fieldErrors).some(
        (field) => field !== "code",
      );
      if (aboutDetails || result.formError?.kind === "otpUnverified") {
        onBack(result);
        return;
      }
      show(result);
      if (result.formError?.kind === "otpRestart") setCode("");
    });
  }

  function sendAgain() {
    if (sending || cooldown.secondsLeft > 0) return;
    setCodeError(null);
    setFormError(null);
    setNotice(null);
    startSending(async () => {
      const result = await resend();
      if (!result.ok) {
        if (Object.keys(result.fieldErrors).length > 0) onBack(result);
        else show(result);
        // A refused resend carries its own wait (OTP_RESEND_TOO_SOON): the button follows it.
        if (result.retryAfter) cooldown.lock(result.retryAfter);
        return;
      }
      setChallenge(result.challenge);
      setCode("");
      setNotice(t("auth.otp.sent"));
      cooldown.lock(result.challenge.resendAfter);
    });
  }

  return (
    <form method="post" onSubmit={submit} noValidate data-otp-form>
      <p className="lm-hint">
        {t("auth.otp.lead")}{" "}
        <span className="lm-num" dir="ltr" data-otp-phone>
          {phone}
        </span>
      </p>
      <TextField
        name="code"
        label={t("auth.otp.code")}
        placeholder={t("auth.otp.codePlaceholder")}
        error={codeError ?? undefined}
        value={code}
        onChange={(event) => {
          setCode(event.target.value);
          setCodeError(null);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        dir="ltr"
        maxLength={16}
        autoFocus
      />
      {notice ? (
        <p className="lm-hint" role="status" data-otp-notice>
          {notice}
        </p>
      ) : null}
      <FormErrorView error={formError} secondsLeft={lock.secondsLeft} />
      <SubmitButton
        label={submitLabel}
        pending={pending}
        disabled={lock.secondsLeft > 0}
      />
      <div className="lm-auth-links">
        <button
          type="button"
          className="lm-link"
          data-otp-resend
          disabled={sending || cooldown.secondsLeft > 0}
          onClick={sendAgain}
        >
          {cooldown.secondsLeft > 0 ? (
            <>
              {t("auth.otp.resendIn")}{" "}
              <span className="lm-num" dir="ltr">
                {formatWait(cooldown.secondsLeft)}
              </span>
            </>
          ) : (
            t("auth.otp.resend")
          )}
        </button>
        <button
          type="button"
          className="lm-link"
          data-otp-edit
          onClick={() => onBack(null)}
        >
          {t("auth.otp.editPhone")}
        </button>
      </div>
    </form>
  );
}
