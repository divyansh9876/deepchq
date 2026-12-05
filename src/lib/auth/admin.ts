import crypto from "crypto";
import { ADMIN_EMAIL } from "@/lib/env";
import type { User } from "@/lib/types";

/**
 * The owner's email, stored only as a SHA-256 fingerprint because this repo is public.
 * The owner is always an admin, even before ADMIN_EMAILS is set anywhere.
 */
const OWNER_EMAIL_SHA256 = "075d3e868f9b0423d5754e0710cef613d25138e1c5acff92f3334abc041c56f2";

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** Extra admin emails from ADMIN_EMAILS (comma-separated), else ADMIN_EMAIL. */
export function adminEmails() {
  const raw = process.env.ADMIN_EMAILS?.trim() || ADMIN_EMAIL;
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Owners can't be demoted or deleted from the panel. */
export function isOwner(email: string | null | undefined) {
  if (!email) return false;
  const e = email.trim().toLowerCase();
  return sha256(e) === OWNER_EMAIL_SHA256 || adminEmails().includes(e);
}

export function isAdmin(user: Pick<User, "email" | "role"> | null | undefined) {
  return !!user && (user.role === "admin" || isOwner(user.email));
}
