"use server";

/**
 * catalog: server actions (mutations called from forms and client components).
 *
 * Belongs here: async functions that validate input with zod, call the backend through
 * "@/lib/api/client", map failures with `errorMessage()` from "@/lib/errors" and
 * revalidate what changed. Only async functions may be exported from this file.
 */

import { getProduct } from "./queries";
import type { ProductDetail } from "./types";

/**
 * The product a card's "أضِف للسلة" dialog needs to offer its options (the cached product
 * detail); null when it can't be read, the dialog then says so.
 */
export async function loadQuickAddProduct(
  slug: string,
): Promise<ProductDetail | null> {
  if (typeof slug !== "string" || slug.length === 0 || slug.length > 200)
    return null;
  const result = await getProduct(slug);
  return result.status === "ok" ? result.data : null;
}
