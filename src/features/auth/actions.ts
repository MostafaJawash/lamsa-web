"use server";

/**
 * auth: server actions. Each one re-validates its input with the same zod schema as
 * the form, calls the backend through "@/lib/api/client" (with the visitor's IP), maps
 * failures with mapAuthError() and, on success, sets the session cookies and redirects
 * to the validated `next`. Tokens never leave the server: the client only gets an
 * AuthResult. Next.js checks the Origin of every server action.
 */
import { randomBytes } from "node:crypto";

import type { Route } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { mergeAfterSignIn } from "@/features/cart/merge";
import { t } from "@/i18n";
import { getApi, unwrap } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { withAccess } from "@/lib/auth/action-session";
import { needsRefresh } from "@/lib/auth/jwt";
import { safeNext, withNext } from "@/lib/auth/next-param";
import {
  CHANGE_PASSWORD_PATH,
  COMPLETE_PROFILE_PATH,
  LINK_GOOGLE_PATH,
} from "@/lib/auth/paths";
import {
  clearGoogleLink,
  clearGoogleSignup,
  clearSession,
  clearVerifiedPhone,
  DEV_GOOGLE_COOKIE,
  readGoogleLink,
  readGoogleSignup,
  readTokens,
  readVerifiedPhone,
  sessionCookieOptions,
  setGoogleLink,
  setGoogleSignup,
  setSession,
  setVerifiedPhone,
} from "@/lib/auth/session";
import { ApiError } from "@/lib/errors";
import * as z from "zod/mini";

import { failure, mapAuthError, type AuthResult } from "./errors";
import { devGoogleAvailable } from "./google";
import { requestSignupCode, verifyCode } from "./otp";
import type { OtpStartResult } from "./otp-types";
import { retryOnceIfBusy } from "./retry";
import {
  combinePhone,
  completeProfileSchema,
  fieldErrorsOf,
  linkGoogleSchema,
  loginSchema,
  normalizeCode,
  otpStepSchema,
  phone as phoneSchema,
  registerSchema,
} from "./schemas";

type TokenPair = Schema<"TokenPair">;

/**
 * Stores the pair, moves the guest cart and favorites into the account (never blocks:
 * see mergeAfterSignIn) and leaves: to the password change first when it is required
 * (the backend refuses the merge until then; it runs after the change).
 */
async function signedIn(pair: TokenPair, next: unknown): Promise<never> {
  await setSession(pair);
  if (!pair.user.must_change_password)
    await mergeAfterSignIn(pair.access_token);
  if (pair.user.must_change_password)
    redirect(withNext(CHANGE_PASSWORD_PATH, next) as Route);
  redirect(safeNext(next) as Route);
}

export async function login(
  input: unknown,
  next: unknown,
): Promise<AuthResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success)
    return failure({ fieldErrors: fieldErrorsOf(parsed.error) });
  const { countryCode, phone, password } = parsed.data;
  let pair: TokenPair;
  try {
    const api = await getApi({ accessToken: null });
    pair = await retryOnceIfBusy(() =>
      unwrap(
        api.POST("/auth/login", {
          body: { phone: combinePhone(countryCode, phone), password },
        }),
      ),
    );
  } catch (error) {
    return mapAuthError(error);
  }
  return signedIn(pair, next);
}

type RegisterData = Pick<
  Schema<"RegisterRequest">,
  "name" | "phone" | "password"
>;

/**
 * POST /auth/register with the one-time verification token. A failure after the code was
 * accepted keeps the token (the backend gives it back) in a cookie, so fixing a field and
 * submitting again does not ask for a new code; a refused token clears it.
 */
async function finishRegister(
  data: RegisterData,
  token: { value: string; remember: number | null },
  next: unknown,
): Promise<AuthResult> {
  let pair: TokenPair;
  try {
    const api = await getApi({ accessToken: null });
    pair = await retryOnceIfBusy(() =>
      unwrap(
        api.POST("/auth/register", {
          body: { ...data, phone_verification_token: token.value },
        }),
      ),
    );
  } catch (error) {
    const mapped = mapAuthError(error);
    if (mapped.formError?.kind === "otpUnverified") await clearVerifiedPhone();
    else if (token.remember !== null)
      await setVerifiedPhone(
        { phone: data.phone, token: token.value },
        token.remember,
      );
    return mapped;
  }
  await clearVerifiedPhone();
  return signedIn(pair, next);
}

/**
 * Registration, step 1: the details. Sends the code to the phone and answers with the
 * challenge (step 2 asks for the code), unless this phone was verified a moment ago and
 * only a later field failed: then it registers straight away.
 */
export async function startRegister(
  input: unknown,
  next: unknown,
): Promise<OtpStartResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success)
    return failure({ fieldErrors: fieldErrorsOf(parsed.error) });
  const { name, countryCode, phone, password } = parsed.data;
  const e164 = combinePhone(countryCode, phone);
  const verified = await readVerifiedPhone();
  if (verified && verified.phone === e164) {
    const done = await finishRegister(
      { name, phone: e164, password },
      { value: verified.token, remember: null },
      next,
    );
    if (!done.ok && done.formError?.kind !== "otpUnverified") return done;
  }
  try {
    return { ok: true, challenge: await requestSignupCode(e164) };
  } catch (error) {
    return mapAuthError(error);
  }
}

/** Registration, step 2: checks the code, then creates the account and signs in. */
export async function verifyRegister(
  input: unknown,
  next: unknown,
): Promise<AuthResult> {
  const details = registerSchema.safeParse(input);
  if (!details.success)
    return failure({ fieldErrors: fieldErrorsOf(details.error) });
  const step = otpStepSchema.safeParse(input);
  if (!step.success) return failure({ fieldErrors: fieldErrorsOf(step.error) });
  const { name, countryCode, phone, password } = details.data;
  let verified: { token: string; expiresIn: number };
  try {
    verified = await verifyCode(
      step.data.challengeId,
      normalizeCode(step.data.code),
    );
  } catch (error) {
    return mapAuthError(error);
  }
  return finishRegister(
    { name, phone: combinePhone(countryCode, phone), password },
    { value: verified.token, remember: verified.expiresIn },
    next,
  );
}

/**
 * A new code for the same phone (the cooldown and limits are the backend's). `google`: a
 * Google signup, which sends its signup token along.
 */
export async function resendOtp(
  input: unknown,
  flow: unknown,
): Promise<OtpStartResult> {
  const parsed = z.safeParse(
    z.object({ countryCode: z.string(), phone: phoneSchema }),
    input,
  );
  if (!parsed.success)
    return failure({ fieldErrors: fieldErrorsOf(parsed.error) });
  const e164 = combinePhone(parsed.data.countryCode, parsed.data.phone);
  try {
    if (flow === "google") {
      const signup = await readGoogleSignup();
      if (!signup)
        return failure({
          formError: {
            kind: "signupExpired",
            message: t("auth.complete.expired"),
          },
        });
      return {
        ok: true,
        challenge: await requestSignupCode(e164, signup.signupToken),
      };
    }
    return { ok: true, challenge: await requestSignupCode(e164) };
  } catch (error) {
    return mapAuthError(error, { signup: flow === "google" });
  }
}

async function signInWithIdToken(
  idToken: string,
  next: unknown,
): Promise<AuthResult> {
  let result: Schema<"GoogleLoginResponse">;
  try {
    const api = await getApi({ accessToken: null });
    result = await retryOnceIfBusy(() =>
      unwrap(api.POST("/auth/google", { body: { id_token: idToken } })),
    );
  } catch (error) {
    return mapAuthError(error);
  }
  if (result.registered && result.tokens) return signedIn(result.tokens, next);
  if (result.link_required && result.link_token) {
    // A phone account has this email: its password must be confirmed once. The token stays
    // in an httpOnly cookie, like the signup token.
    await setGoogleLink({
      linkToken: result.link_token,
      email: result.profile?.email ?? null,
    });
    redirect(withNext(LINK_GOOGLE_PATH, next) as Route);
  }
  if (!result.signup_token)
    return failure({
      formError: { kind: "generic", message: t("auth.google.failed") },
    });
  await setGoogleSignup({
    signupToken: result.signup_token,
    name: result.profile?.name ?? null,
    email: result.profile?.email ?? null,
  });
  redirect(withNext(COMPLETE_PROFILE_PATH, next) as Route);
}

/** The ID token (credential) from Google Identity Services. */
export async function googleSignIn(
  credential: unknown,
  next: unknown,
): Promise<AuthResult> {
  if (typeof credential !== "string" || !credential || credential.length > 8192)
    return failure({
      formError: { kind: "generic", message: t("auth.google.failed") },
    });
  return signInWithIdToken(credential, next);
}

/**
 * "دخول تجريبي بـ Google": a token in the backend's GOOGLE_DEV_MODE format,
 * `dev-google|<sub>|<email>|<name>`. The sub is random once and kept in a dev cookie,
 * so repeated clicks in the same browser are the same user.
 */
export async function devGoogleSignIn(next: unknown): Promise<AuthResult> {
  if (!devGoogleAvailable())
    return failure({
      formError: { kind: "generic", message: t("auth.google.failed") },
    });
  const store = await cookies();
  let sub = store.get(DEV_GOOGLE_COOKIE)?.value ?? "";
  if (!/^[a-f0-9]{16}$/.test(sub)) {
    sub = randomBytes(8).toString("hex");
    store.set(DEV_GOOGLE_COOKIE, sub, sessionCookieOptions(365 * 24 * 60 * 60));
  }
  const token = `dev-google|${sub}|dev-${sub}@example.test|${t("auth.google.devName")}`;
  return signInWithIdToken(token, next);
}

type SignupData = { signupToken: string; name: string; phone: string };

/**
 * POST /auth/google/complete with the one-time verification token (kept in a cookie on a
 * failure after the code was accepted, like finishRegister).
 */
async function finishCompleteProfile(
  data: SignupData,
  token: { value: string; remember: number | null },
  next: unknown,
): Promise<AuthResult> {
  let pair: TokenPair;
  try {
    const api = await getApi({ accessToken: null });
    pair = await retryOnceIfBusy(() =>
      unwrap(
        api.POST("/auth/google/complete", {
          body: {
            signup_token: data.signupToken,
            name: data.name,
            phone: data.phone,
            phone_verification_token: token.value,
          },
        }),
      ),
    );
  } catch (error) {
    const mapped = mapAuthError(error, { signup: true });
    if (mapped.formError?.kind === "signupExpired") {
      await clearGoogleSignup();
      await clearVerifiedPhone();
    } else if (mapped.formError?.kind === "otpUnverified")
      await clearVerifiedPhone();
    else if (token.remember !== null)
      await setVerifiedPhone(
        { phone: data.phone, token: token.value },
        token.remember,
      );
    return mapped;
  }
  await clearGoogleSignup();
  await clearVerifiedPhone();
  return signedIn(pair, next);
}

const signupExpired = () =>
  failure({
    formError: { kind: "signupExpired", message: t("auth.complete.expired") },
  });

/**
 * Google signup, step 1: name and phone. Sends the code (with the signup token) and answers
 * with the challenge, unless this phone was verified a moment ago and the rest failed.
 */
export async function startCompleteProfile(
  input: unknown,
  next: unknown,
): Promise<OtpStartResult> {
  const parsed = completeProfileSchema.safeParse(input);
  if (!parsed.success)
    return failure({ fieldErrors: fieldErrorsOf(parsed.error) });
  const signup = await readGoogleSignup();
  if (!signup) return signupExpired();
  const { name, countryCode, phone } = parsed.data;
  const e164 = combinePhone(countryCode, phone);
  const verified = await readVerifiedPhone();
  if (verified && verified.phone === e164) {
    const done = await finishCompleteProfile(
      { signupToken: signup.signupToken, name, phone: e164 },
      { value: verified.token, remember: null },
      next,
    );
    if (!done.ok && done.formError?.kind !== "otpUnverified") return done;
  }
  try {
    return {
      ok: true,
      challenge: await requestSignupCode(e164, signup.signupToken),
    };
  } catch (error) {
    const mapped = mapAuthError(error, { signup: true });
    if (mapped.formError?.kind === "signupExpired") await clearGoogleSignup();
    return mapped;
  }
}

/** Google signup, step 2: checks the code, then creates the account and signs in. */
export async function verifyCompleteProfile(
  input: unknown,
  next: unknown,
): Promise<AuthResult> {
  const details = completeProfileSchema.safeParse(input);
  if (!details.success)
    return failure({ fieldErrors: fieldErrorsOf(details.error) });
  const step = otpStepSchema.safeParse(input);
  if (!step.success) return failure({ fieldErrors: fieldErrorsOf(step.error) });
  const signup = await readGoogleSignup();
  if (!signup) return signupExpired();
  const { name, countryCode, phone } = details.data;
  let verified: { token: string; expiresIn: number };
  try {
    verified = await verifyCode(
      step.data.challengeId,
      normalizeCode(step.data.code),
    );
  } catch (error) {
    return mapAuthError(error, { signup: true });
  }
  return finishCompleteProfile(
    {
      signupToken: signup.signupToken,
      name,
      phone: combinePhone(countryCode, phone),
    },
    { value: verified.token, remember: verified.expiresIn },
    next,
  );
}

/** Confirms the password of the phone account with the Google email, then links Google. */
export async function linkGoogle(
  input: unknown,
  next: unknown,
): Promise<AuthResult> {
  const parsed = linkGoogleSchema.safeParse(input);
  if (!parsed.success)
    return failure({ fieldErrors: fieldErrorsOf(parsed.error) });
  const link = await readGoogleLink();
  if (!link)
    return failure({
      formError: { kind: "signupExpired", message: t("auth.complete.expired") },
    });
  let pair: TokenPair;
  try {
    const api = await getApi({ accessToken: null });
    pair = await retryOnceIfBusy(() =>
      unwrap(
        api.POST("/auth/google/link", {
          body: {
            link_token: link.linkToken,
            password: parsed.data.password,
          },
        }),
      ),
    );
  } catch (error) {
    const mapped = mapAuthError(error, { signup: true });
    // An expired / stale token: start Google again. A wrong password keeps the cookie.
    if (mapped.formError?.kind === "signupExpired") await clearGoogleLink();
    return mapped;
  }
  await clearGoogleLink();
  return signedIn(pair, next);
}

/**
 * Ends this session: POST /auth/logout with the refresh token (works even when the
 * access token has expired; the access token is sent only while still valid), then
 * clears the cookies whatever the backend said.
 */
export async function logout(): Promise<AuthResult> {
  const { accessToken, refreshToken } = await readTokens();
  if (refreshToken) {
    try {
      const usable =
        accessToken && !needsRefresh(accessToken) ? accessToken : null;
      const api = await getApi({ accessToken: usable });
      await api.POST("/auth/logout", { body: { refresh_token: refreshToken } });
    } catch {
      // The cookies go anyway; the refresh token expires on its own.
    }
  }
  await clearSession();
  redirect("/");
}

/** Ends every session of the user (POST /auth/logout-all), then like logout(). */
export async function logoutAll(): Promise<AuthResult> {
  try {
    await withAccess((api) => unwrap(api.POST("/auth/logout-all")));
  } catch (error) {
    if (!(error instanceof ApiError) || !error.is("NOT_AUTHENTICATED"))
      return mapAuthError(error);
  }
  await clearSession();
  redirect("/");
}
