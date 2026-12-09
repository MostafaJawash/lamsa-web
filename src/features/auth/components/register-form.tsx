"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { defaultCountryCode } from "@/config/site";
import { t } from "@/i18n";

import { resendOtp, startRegister, verifyRegister } from "../actions";
import type { GoogleMode } from "../google";
import type { OtpChallenge } from "../otp-types";
import {
  combinePhone,
  phoneForms,
  registerSchema,
  type RegisterInput,
} from "../schemas";

import { PasswordField, PhoneField, TextField } from "./fields";
import { FormErrorView } from "./form-error";
import { GoogleSignIn } from "./google-sign-in";
import { OtpCodeForm } from "./otp-code-form";
import { SubmitButton } from "./submit-button";
import { useAuthSubmit, useNextParam } from "./use-auth-submit";

const FIELDS = ["name", "phone", "password"] as const;

/**
 * Registration in two steps on one page: the details, then the code sent to the phone
 * (WhatsApp). The details stay in the form while the code step is shown, so going back
 * (or a later failure about a field) finds them as typed.
 */
export function RegisterForm({ google }: { google: GoogleMode }) {
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      countryCode: defaultCountryCode,
      phone: "",
      password: "",
    },
  });
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const { onSubmit, pending, formError, secondsLeft, locked, applyFailure } =
    useAuthSubmit(form, startRegister, FIELDS, (result) =>
      setChallenge(result.challenge),
    );
  const next = useNextParam();
  const [countryCode, phone, password] = useWatch({
    control: form.control,
    name: ["countryCode", "phone", "password"],
  });
  const errors = form.formState.errors;

  if (challenge) {
    const values = form.getValues();
    return (
      <>
        <OtpCodeForm
          phone={combinePhone(values.countryCode, values.phone)}
          challenge={challenge}
          verify={(step, nextPath) =>
            verifyRegister({ ...form.getValues(), ...step }, nextPath)
          }
          resend={() =>
            resendOtp(
              {
                countryCode: form.getValues("countryCode"),
                phone: form.getValues("phone"),
              },
              "register",
            )
          }
          onBack={(failure) => {
            setChallenge(null);
            if (failure) applyFailure(failure);
          }}
          submitLabel={t("auth.register.submit")}
        />
      </>
    );
  }

  return (
    <>
      <form method="post" onSubmit={onSubmit} noValidate>
        <TextField
          name="name"
          label={t("auth.fields.name")}
          placeholder={t("auth.fields.namePlaceholder")}
          autoComplete="name"
          error={errors.name?.message}
          registration={form.register("name")}
        />
        <PhoneField
          label={t("auth.fields.whatsapp")}
          error={errors.phone?.message}
          countryCode={form.register("countryCode")}
          phone={form.register("phone")}
        />
        <PasswordField
          name="password"
          label={t("auth.fields.password")}
          error={errors.password?.message}
          registration={form.register("password")}
          autoComplete="new-password"
          value={password ?? ""}
          phoneForms={phoneForms(
            countryCode ?? defaultCountryCode,
            phone ?? "",
          )}
        />
        <FormErrorView error={formError} secondsLeft={secondsLeft} />
        <SubmitButton
          label={t("auth.otp.continue")}
          pending={pending}
          disabled={locked}
        />
      </form>
      <GoogleSignIn mode={google} />
      <div className="lm-auth-links">
        <span>
          {t("auth.register.haveAccount")}{" "}
          <Link
            href={{ pathname: "/login", query: next ? { next } : {} }}
            className="lm-link"
          >
            {t("auth.register.login")}
          </Link>
        </span>
      </div>
    </>
  );
}
