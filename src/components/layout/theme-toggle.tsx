"use client";

import { useSyncExternalStore } from "react";

import { MoonIcon, SunIcon } from "@/components/shared/icons";
import { t } from "@/i18n";
import {
  currentTheme,
  setTheme,
  THEME_CHANGE_EVENT,
  type Theme,
} from "@/lib/theme";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
}

/**
 * Light / dark switch: a labelled sun/moon track (44px tall, 2px border, accent thumb) so
 * it reads as a theme switch at a glance. The accessible name is the action it performs.
 * The server (and the first client render) always say "light", the
 * truth the static HTML was drawn with; the real theme, which the head script set before
 * paint, is read right after hydration.
 */
export function ThemeToggle({ showLabel = true }: { showLabel?: boolean }) {
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    currentTheme,
    () => "light",
  );
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="lm-theme-toggle"
      aria-pressed={dark}
      data-testid="theme-toggle"
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {showLabel ? (
        <span className="lm-tt-label">{t("theme.title")}</span>
      ) : null}
      {/* A switch with both marks always in view: the sun and the moon, the active one
          under the accent thumb. */}
      <span className="lm-tt-track" aria-hidden="true">
        <span className="lm-tt-thumb" />
        <SunIcon />
        <MoonIcon />
      </span>
      <span className="sr-only">
        {t(dark ? "theme.switchToLight" : "theme.switchToDark")}
      </span>
    </button>
  );
}
