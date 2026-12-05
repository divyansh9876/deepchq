import { ADMIN_EMAIL } from "@/lib/env";

/** Emails allowed to open /admin: ADMIN_EMAILS (comma-separated), else ADMIN_EMAIL. */
export function adminEmails() {
  const raw = process.env.ADMIN_EMAILS?.trim() || ADMIN_EMAIL;
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdmin(email: string | null | undefined) {
  return !!email && adminEmails().includes(email.toLowerCase());
}
