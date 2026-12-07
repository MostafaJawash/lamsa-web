"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { t } from "@/i18n";

import { linkGoogle } from "../actions";
import { linkGoogleSchema, type LinkGoogleInput } from "../schemas";

import { PasswordField } from "./fields";
import { FormErrorView } from "./form-error";
import { SubmitButton } from "./submit-button";
import { useAuthSubmit } from "./use-auth-submit";

const FIELDS = ["password"] as const;

/** Google, email already used by a phone account: confirm that account's password once. */
export function LinkGoogleForm() {
  const form = useForm<LinkGoogleInput>({
    resolver: zodResolver(linkGoogleSchema),
    defaultValues: { password: "" },
  });
  const { onSubmit, pending, formError, secondsLeft, locked } = useAuthSubmit(
    form,
    linkGoogle,
    FIELDS,
  );
  const errors = form.formState.errors;

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <PasswordField
        name="password"
        label={t("auth.fields.password")}
        error={errors.password?.message}
        registration={form.register("password")}
        autoComplete="current-password"
      />
      <FormErrorView error={formError} secondsLeft={secondsLeft} />
      <SubmitButton
        label={t("auth.link.submit")}
        pending={pending}
        disabled={locked}
      />
    </form>
  );
}
