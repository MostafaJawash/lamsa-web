import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PageChrome } from "@/components/layout/page-chrome";
import { AuthHeader } from "@/features/auth/components/auth-header";
import { LinkGoogleForm } from "@/features/auth/components/link-google-form";
import { t } from "@/i18n";
import { readGoogleLink } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: t("pages.linkGoogle"),
  robots: { index: false },
};

/** Needs the Google link cookie (set by the Google sign-in); otherwise /login. */
async function LinkGoogle() {
  const link = await readGoogleLink();
  if (!link) redirect("/login");
  return (
    <>
      {link.email ? (
        <p className="lm-hint">
          {t("auth.link.googleAccount")}{" "}
          <span className="lm-num" dir="ltr">
            {link.email}
          </span>
        </p>
      ) : null}
      <LinkGoogleForm />
    </>
  );
}

export default function LinkGooglePage() {
  return (
    <PageChrome path="/link-google" width="narrow">
      <AuthHeader title={t("pages.linkGoogle")} lead={t("auth.link.lead")} />
      <Suspense fallback={null}>
        <LinkGoogle />
      </Suspense>
    </PageChrome>
  );
}
