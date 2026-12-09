"use client";

import { useEffect, useRef, useState } from "react";

import { ShareIcon } from "@/components/shared/icons";
import { showToast } from "@/features/cart/toast";
import { t } from "@/i18n";
import { publicEnv } from "@/lib/env.public";

import {
  productShareText,
  shareImageUrl,
  type ShareLinks,
} from "../share-text";
import type { ProductDetail, Variant } from "../types";

const LINKS: ShareLinks = {
  siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
  appUrl:
    publicEnv.NEXT_PUBLIC_GOOGLE_PLAY_URL ||
    publicEnv.NEXT_PUBLIC_APP_STORE_URL,
  instagramUrl: publicEnv.NEXT_PUBLIC_INSTAGRAM_URL,
  facebookUrl: publicEnv.NEXT_PUBLIC_FACEBOOK_URL,
};

/**
 * The picture as a PNG file (some apps do not understand WebP, or take it for a sticker),
 * or null when it cannot be had (offline, or the media host does not allow this origin).
 */
async function pngFile(url: string): Promise<File | null> {
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    const png = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    return png
      ? new File([png], "lamsa-product.png", { type: "image/png" })
      : null;
  } catch {
    return null;
  }
}

/** Copies text; works without HTTPS too (navigator.clipboard needs a secure page). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy way
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/**
 * Share button of the product page, same logic as the app: the message of
 * `productShareText` with the product's own picture, through the Web Share API where the
 * browser has it (text only when it cannot share files); without it the message is copied.
 */
export function ShareButton({
  product,
  variant,
}: {
  product: ProductDetail;
  variant: Variant | null;
}) {
  const [busy, setBusy] = useState(false);
  const text = productShareText(product, variant, LINKS);
  const imageUrl = shareImageUrl(product, variant);
  // The picture is prepared ahead: the share sheet only opens from the tap itself (Safari
  // and Chrome on phones refuse it after a slow fetch), so the tap must not wait for it.
  const file = useRef<{ url: string | null; file: File | null }>({
    url: null,
    file: null,
  });

  useEffect(() => {
    if (typeof navigator.share !== "function" || !imageUrl) return;
    let live = true;
    void pngFile(imageUrl).then((png) => {
      if (live) file.current = { url: imageUrl, file: png };
    });
    return () => {
      live = false;
    };
  }, [imageUrl]);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (typeof navigator.share === "function") {
        const ready = file.current.url === imageUrl ? file.current.file : null;
        const withFile =
          ready && navigator.canShare?.({ files: [ready], text })
            ? [ready]
            : null;
        await navigator.share(withFile ? { text, files: withFile } : { text });
        return;
      }
      // No Web Share API (desktop, or a page without HTTPS): copy the message.
      if (!(await copyText(text))) throw new Error("copy failed");
      showToast({ text: t("share.copied") });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast({ text: t("share.failed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className="lm-btn ghost lm-fav-lg"
      aria-label={t("share.button")}
      title={t("share.button")}
      aria-busy={busy}
      onClick={() => void share()}
    >
      <ShareIcon />
    </button>
  );
}
