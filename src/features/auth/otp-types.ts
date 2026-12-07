/**
 * auth: what a phone verification (OTP) step hands the forms. The challenge id is not a
 * secret (it only names the code that was sent); the verification token never leaves the
 * server (see src/lib/auth/session.ts).
 */
import type { AuthFailure } from "./errors";

export type OtpChallenge = {
  challengeId: string;
  /** Seconds the code lives. */
  expiresIn: number;
  /** Seconds before another code can be asked for. */
  resendAfter: number;
};

/** A first step: the failure, or the code was sent. */
export type OtpStartResult =
  AuthFailure | { ok: true; challenge: OtpChallenge };
