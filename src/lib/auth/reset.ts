import crypto from "crypto";
import { sessionSecret } from "@/lib/auth/secret";

const TTL_SECONDS = 60 * 60;

/**
 * Stateless password-reset token: `<userId>.<exp>.<sig>`.
 * The signature covers the user's current password hash, so a token stops working
 * as soon as the password changes — each link can be used once, with no table to keep.
 */
function sign(userId: string, exp: string, passwordHash: string) {
  return crypto.createHmac("sha256", sessionSecret()).update(`reset.${userId}.${exp}.${passwordHash}`).digest("base64url");
}

export function createResetToken(userId: string, passwordHash: string, ttlSeconds = TTL_SECONDS) {
  const exp = String(Math.floor(Date.now() / 1000) + ttlSeconds);
  return `${userId}.${exp}.${sign(userId, exp, passwordHash)}`;
}

/** The user id the token was issued for, before checking it against the user's current hash. */
export function resetTokenUserId(token: string): string | null {
  const parts = token.split(".");
  return parts.length === 3 && parts[0] ? parts[0] : null;
}

export function verifyResetToken(token: string, userId: string, passwordHash: string): boolean {
  const [id, exp, sig] = token.split(".");
  if (id !== userId || !exp || !sig) return false;
  if (!/^\d+$/.test(exp) || Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(userId, exp, passwordHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
