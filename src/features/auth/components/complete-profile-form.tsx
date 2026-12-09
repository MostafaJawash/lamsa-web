"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { defaultCountryCode } from "@/config/site";
import { t } from "@/i18n";

import {
  resendOtp,
  startCompleteProfile,
  verifyCompleteProfile,
} from "../actions";
import type { OtpChallenge } from "../otp-types";
import {
  combinePhone,
  completeProfileSchema,
  type CompleteProfileInput,
} from "../schemas";

import { PhoneField, TextField } from "./fields";
import { FormErrorView } from "./form-error";
import { OtpCodeForm } from "./otp-code-form";
import { SubmitButton } from "./submit-button";
import { useAuthSubmit } from "./use-auth-submit";

const FIELDS = ["name", "phone"] as const;

/**
 * Google onboarding: name (prefilled from Google) and phone, then the code sent to that
 * phone (two steps on one page, like the registration).
 */
export function CompleteProfileForm({ name }: { name: string }) {
  const form = useForm<CompleteProfileInput>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: { name, countryCode: defaultCountryCode, phone: "" },
  });
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const { onSubmit, pending, formError, secondsLeft, locked, applyFailure } =
    useAuthSubmit(form, startCompleteProfile, FIELDS, (result) =>
      setChallenge(result.challenge),
    );
  const errors = form.formState.errors;

  if (challenge) {
    const values = form.getValues();
    return (
      <OtpCodeForm
        phone={combinePhone(values.countryCode, values.phone)}
        challenge={challenge}
        verify={(step, nextPath) =>
          verifyCompleteProfile({ ...form.getValues(), ...step }, nextPath)
        }
        resend={() =>
          resendOtp(
            {
              countryCode: form.getValues("countryCode"),
              phone: form.getValues("phone"),
            },
            "google",
          )
        }
        onBack={(failure) => {
          setChallenge(null);
          if (failure) applyFailure(failure);
        }}
        submitLabel={t("auth.complete.submit")}
      />
    );
  }

  return (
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
      <FormErrorView error={formError} secondsLeft={secondsLeft} />
      <SubmitButton
        label={t("auth.otp.continue")}
        pending={pending}
        disabled={locked}
      />
    </form>
  );
}
