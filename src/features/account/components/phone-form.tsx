"use client";

import { defaultCountryCode } from "@/config/site";
import {
  PasswordField,
  PhoneField,
  TextField,
} from "@/features/auth/components/fields";
import { t } from "@/i18n";

import type { PendingPhoneChange } from "../phone-change";
import {
  cancelPhoneChange,
  changePhone,
  confirmPhoneChange,
  resendPhoneChangeCode,
} from "../settings-actions";
import {
  validatePhoneChange,
  validatePhoneConfirm,
  type PhoneConfirmValues,
  type PhoneValues,
  type SettingsFormState,
} from "../settings-validation";

import { ResendCodeButton } from "./resend-code-button";
import { FormMessage, SaveButton } from "./save-button";
import { useSettingsForm } from "./use-settings-form";

/**
 * The login phone, in two steps: the new number (a code is sent to it), then the code and,
 * for phone accounts (`needsPassword`), the current password. Both are plain forms; the
 * pending change lives on the server (`pending`), so it also works without JavaScript.
 */
export function PhoneForm({
  needsPassword,
  initialState,
  pending,
}: {
  needsPassword: boolean;
  initialState: SettingsFormState;
  pending: PendingPhoneChange | null;
}) {
  return pending ? (
    <PhoneConfirm
      needsPassword={needsPassword}
      initialState={initialState}
      pending={pending}
    />
  ) : (
    <PhoneStart initialState={initialState} />
  );
}

/** Step 1: country code and number (checked like the auth forms). */
function PhoneStart({ initialState }: { initialState: SettingsFormState }) {
  const form = useSettingsForm<Omit<PhoneValues, "currentPassword">>({
    action: changePhone,
    initialState,
    initial: { countryCode: defaultCountryCode, phone: "" },
    validate: (values) =>
      validatePhoneChange({ ...values, currentPassword: "" }, false),
  });
  return (
    <form
      action={form.formAction}
      onSubmit={form.onSubmit}
      noValidate
      data-settings-form="phone"
    >
      {form.scripted ? <input type="hidden" name="js" value="1" /> : null}
      <PhoneField
        label={t("settings.phone.newPhone")}
        error={form.errorOf("phone")}
        countryCode={form.bind("countryCode")}
        phone={form.bind("phone")}
      />
      <FormMessage message={form.errorOf("form")} />
      <SaveButton pending={form.pending} label={t("settings.phone.save")} />
    </form>
  );
}

/** Step 2: the code sent to the new number, and the password; or only the password. */
function PhoneConfirm({
  needsPassword,
  initialState,
  pending,
}: {
  needsPassword: boolean;
  initialState: SettingsFormState;
  pending: PendingPhoneChange;
}) {
  const needsCode = !pending.verified;
  const form = useSettingsForm<PhoneConfirmValues>({
    action: confirmPhoneChange,
    initialState,
    initial: { code: "", currentPassword: "" },
    validate: (values) =>
      validatePhoneConfirm(values, { needsCode, needsPassword }),
  });
  return (
    <>
      <form
        action={form.formAction}
        onSubmit={form.onSubmit}
        noValidate
        data-settings-form="phone"
      >
        {form.scripted ? <input type="hidden" name="js" value="1" /> : null}
        <p className="lm-hint">
          {needsCode ? t("auth.otp.lead") : t("settings.phone.verified")}{" "}
          <span className="lm-num" dir="ltr" data-otp-phone>
            {pending.phone}
          </span>
        </p>
        {needsCode ? (
          <TextField
            label={t("auth.otp.code")}
            placeholder={t("auth.otp.codePlaceholder")}
            error={form.errorOf("code")}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={16}
            {...form.bind("code")}
          />
        ) : null}
        {needsPassword ? (
          <PasswordField
            name="currentPassword"
            label={t("auth.fields.currentPassword")}
            error={form.errorOf("currentPassword")}
            autoComplete="current-password"
            inputProps={form.bind("currentPassword")}
          />
        ) : null}
        <FormMessage message={form.errorOf("form")} />
        <SaveButton
          pending={form.pending}
          label={t("settings.phone.confirm")}
        />
      </form>
      <div className="lm-auth-links">
        {needsCode ? (
          <form action={resendPhoneChangeCode}>
            <ResendCodeButton resendIn={pending.resendIn} />
          </form>
        ) : (
          <span />
        )}
        <form action={cancelPhoneChange}>
          <button type="submit" className="lm-link" data-otp-edit>
            {t("auth.otp.editPhone")}
          </button>
        </form>
      </div>
    </>
  );
}
