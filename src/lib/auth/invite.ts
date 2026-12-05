import { createResetToken } from "@/lib/auth/reset";
import { SITE_URL } from "@/lib/env";

const INVITE_TTL_SECONDS = 7 * 24 * 60 * 60;

/** A 7-day "set your password" link. It stops working once the password changes. */
export function inviteLink(userId: string, passwordHash: string) {
  return `${SITE_URL}/reset-password?token=${encodeURIComponent(createResetToken(userId, passwordHash, INVITE_TTL_SECONDS))}`;
}
