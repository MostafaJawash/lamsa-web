import "server-only";

import { readPhoneChange } from "@/lib/auth/session";

/** What step 2 of a phone change needs to render (nothing secret: no code, no token). */
export type PendingPhoneChange = {
  /** The number the code went to (E.164). */
  phone: string;
  /** The code was accepted already: only the password is left. */
  verified: boolean;
  /** Seconds until another code can be asked for. */
  resendIn: number;
};

export async function pendingPhoneChange(): Promise<PendingPhoneChange | null> {
  const change = await readPhoneChange();
  if (!change) return null;
  return {
    phone: change.phone,
    verified: change.token !== null,
    resendIn: Math.max(0, Math.ceil((change.resendAt - Date.now()) / 1000)),
  };
}
