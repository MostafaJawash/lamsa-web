"use client";

import Script from "next/script";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { preconnect, preload } from "react-dom";

import { GoogleIcon } from "@/components/shared/icons";
import { t } from "@/i18n";
import { currentTheme, THEME_CHANGE_EVENT, type Theme } from "@/lib/theme";

import { devGoogleSignIn, googleSignIn } from "../actions";
import type { AuthResult, FormError } from "../errors";
import type { GoogleMode } from "../google";

import { FormErrorView } from "./form-error";
import { currentNext } from "./use-auth-submit";

/** Minimal typing of Google Identity Services (accounts.google.com/gsi/client). */
type GsiCredentialResponse = { credential?: string };
type Gsi = {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: GsiCredentialResponse) => void;
        ux_mode?: "popup" | "redirect";
        context?: "signin" | "signup" | "use";
        itp_support?: boolean;
      }): void;
      renderButton(
        parent: HTMLElement,
        options: {
          type?: "standard" | "icon";
          theme?: "outline" | "filled_blue" | "filled_black";
          size?: "large" | "medium" | "small";
          text?: "signin_with" | "signup_with" | "continue_with" | "signin";
          shape?: "rectangular" | "pill" | "circle" | "square";
          logo_alignment?: "left" | "center";
          width?: number;
          locale?: string;
        },
      ): void;
    };
  };
};

declare global {
  interface Window {
    google?: Gsi;
  }
}

/** `hl=ar`: Google draws its button in Arabic (together with `locale: "ar"` below). */
const GSI_SRC = "https://accounts.google.com/gsi/client?hl=ar";
/** GIS accepts 200–400 px; the .auth block is at most 380. */
const MAX_WIDTH = 380;

function useGoogleResult() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<FormError | null>(null);
  const run = (call: () => Promise<AuthResult>) => {
    setError(null);
    startTransition(async () => {
      const result = await call();
      if (result && !result.ok) setError(result.formError);
    });
  };
  return { pending, error, run };
}

function subscribeTheme(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
}

/**
 * The official Google button (renderButton: Google's own styling, "continue with", Arabic;
 * the black one in the dark theme). Google's script takes a moment, so a button drawn the
 * way Google's guidelines describe it (white, grey border, the "G", Google's type) is
 * there from the first paint and Google's own button replaces it as soon as it is ready:
 * nothing jumps, because both are 40px high.
 */
function GisButton({ clientId }: { clientId: string }) {
  const container = useRef<HTMLDivElement>(null);
  const { error, run } = useGoogleResult();
  const [ready, setReady] = useState(false);
  const theme = useSyncExternalStore<Theme>(
    subscribeTheme,
    currentTheme,
    () => "light",
  );

  // Start loading Google's script and its connection before React gets to the <Script>.
  preconnect("https://accounts.google.com");
  preload(GSI_SRC, { as: "script" });

  useEffect(() => {
    const element = container.current;
    const gsi = window.google;
    if (!ready || !element || !gsi) return;
    gsi.accounts.id.initialize({
      client_id: clientId,
      ux_mode: "popup",
      itp_support: true,
      callback: (response) => {
        const credential = response.credential;
        if (credential) run(() => googleSignIn(credential, currentNext()));
      },
    });
    element.replaceChildren();
    gsi.accounts.id.renderButton(element, {
      type: "standard",
      theme: theme === "dark" ? "filled_black" : "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      logo_alignment: "center",
      width: Math.max(200, Math.min(MAX_WIDTH, element.offsetWidth)),
      locale: "ar",
    });
    // `run` is stable enough: it only starts a transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, clientId, theme]);

  return (
    <>
      <Script
        src={GSI_SRC}
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div className="lm-gis" data-ready={ready || undefined}>
        <span className="lm-gbtn" aria-hidden="true">
          <GoogleIcon />
          <span>{t("auth.google.continue")}</span>
        </span>
        <div ref={container} className="lm-gis-real" />
      </div>
      <FormErrorView error={error} secondsLeft={0} />
    </>
  );
}

/** Development only (no client id): the prototype `.btn.google` with a fake token. */
function DevGoogleButton() {
  const { pending, error, run } = useGoogleResult();
  return (
    <>
      <button
        type="button"
        className="lm-btn google lm-gbtn block"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => run(() => devGoogleSignIn(currentNext()))}
      >
        <GoogleIcon />
        {pending ? t("auth.pending") : t("auth.google.dev")}
      </button>
      <FormErrorView error={error} secondsLeft={0} />
    </>
  );
}

/** The `.or` divider and the Google button; nothing in production without a client id. */
export function GoogleSignIn({ mode }: { mode: GoogleMode }) {
  if (mode.kind === "none") return null;
  return (
    <>
      <div className="lm-or">{t("auth.or")}</div>
      {mode.kind === "gis" ? (
        <GisButton clientId={mode.clientId} />
      ) : (
        <DevGoogleButton />
      )}
    </>
  );
}
