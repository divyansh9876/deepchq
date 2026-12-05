import crypto from "crypto";
import { db } from "@/lib/db/client";
import { isProd } from "@/lib/env";

const DEV_SECRET = "dev-only-insecure-session-secret-change-me-please";
let cached: string | null = null;

/**
 * HMAC key for session cookies and signed links.
 * Uses SESSION_SECRET when it is set (32+ chars). In production without it, a random secret is
 * generated once and kept in the database's meta record, which is saved to MongoDB, so people
 * stay logged in across deploys and free-plan restarts instead of being signed out every time.
 */
export function sessionSecret(): string {
  if (cached) return cached;
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) return (cached = fromEnv);
  if (!isProd || process.env.NEXT_PHASE === "phase-production-build") return DEV_SECRET;

  const stored = db.meta.get().sessionSecret;
  if (stored && stored.length >= 32) return (cached = stored);
  const generated = crypto.randomBytes(48).toString("base64url");
  db.meta.set({ sessionSecret: generated });
  console.warn("[auth] SESSION_SECRET is not set; generated one and stored it with the database (MongoDB) so sessions survive restarts.");
  return (cached = generated);
}

/** Where the session key comes from, for the admin setup checklist. */
export function sessionSecretSource(): "env" | "database" | "dev" {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) return "env";
  return isProd ? "database" : "dev";
}
