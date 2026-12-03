import crypto from "crypto";
import fs from "fs";
import path from "path";
import { isProd } from "@/lib/env";

const DEV_SECRET = "dev-only-insecure-session-secret-change-me-please";
let cached: string | null = null;

/** Same folder the JSON database lives in, so the secret shares its persistence. */
function secretFile() {
  const dbFile = process.env.DATABASE_URL?.replace(/^file:/, "") ?? path.join(process.cwd(), "data", "deepchq.json");
  return path.join(path.dirname(dbFile), ".session-secret");
}

/**
 * HMAC key for session cookies.
 * Uses SESSION_SECRET when it is set (32+ chars). In production without it, a random
 * secret is generated once and stored next to the database, so sign-up and login keep
 * working instead of failing on every request.
 */
export function sessionSecret(): string {
  if (cached) return cached;
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) return (cached = fromEnv);
  if (!isProd || process.env.NEXT_PHASE === "phase-production-build") return DEV_SECRET;

  const file = secretFile();
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return (cached = existing);
  } catch {
    // not created yet
  }
  const generated = crypto.randomBytes(48).toString("base64url");
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, generated, { mode: 0o600, flag: "wx" });
  } catch {
    // Another request may have written it first; prefer that value.
    try {
      const raced = fs.readFileSync(file, "utf8").trim();
      if (raced.length >= 32) return (cached = raced);
    } catch {
      // fall through: keep the generated value in memory for this process
    }
  }
  console.warn("[auth] SESSION_SECRET is not set; using a generated secret stored next to the database. Set SESSION_SECRET (32+ chars) so sessions survive a lost data folder.");
  return (cached = generated);
}
