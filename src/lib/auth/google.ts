import crypto from "crypto";
import { sessionSecret } from "@/lib/auth/secret";
import { SITE_URL } from "@/lib/env";

/**
 * "Sign in with Google" via the OAuth 2.0 authorization-code flow with PKCE.
 * The ID token comes straight from Google's token endpoint over TLS, so per Google's docs
 * its signature doesn't need re-verifying; we still check audience, issuer, expiry and email_verified.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token";
export const OAUTH_COOKIE = "dq_oauth";
export const OAUTH_COOKIE_PATH = "/api/auth/google";

export const redirectUri = () => `${SITE_URL}/api/auth/google/callback`;

function config() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!id || !secret) throw new Error("Google sign-in is not configured");
  return { id, secret };
}

type Pending = { state: string; verifier: string; next: string | null; plan: string | null };

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (v: string) => crypto.createHmac("sha256", sessionSecret()).update(`oauth.${v}`).digest("base64url");

/** Builds Google's consent URL plus the signed cookie that remembers state, PKCE verifier and where to go after. */
export function startGoogleLogin(next: string | null, plan: string | null) {
  const { id } = config();
  const pending: Pending = { state: b64(crypto.randomBytes(24)), verifier: b64(crypto.randomBytes(48)), next, plan };
  const challenge = b64(crypto.createHash("sha256").update(pending.verifier).digest());
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state: pending.state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const payload = b64(JSON.stringify(pending));
  return { url: url.toString(), cookie: `${payload}.${sign(payload)}` };
}

export function readPending(cookie: string | undefined, state: string | null): Pending | null {
  if (!cookie || !state) return null;
  const [payload, sig] = cookie.split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const pending = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Pending;
  const s1 = Buffer.from(pending.state);
  const s2 = Buffer.from(state);
  return s1.length === s2.length && crypto.timingSafeEqual(s1, s2) ? pending : null;
}

export type GoogleProfile = { sub: string; email: string; name: string };

/** Swaps the one-time code for tokens and returns the verified Google profile. */
export async function finishGoogleLogin(code: string, verifier: string): Promise<GoogleProfile> {
  const { id, secret } = config();
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirectUri(), grant_type: "authorization_code", code_verifier: verifier }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google returned no ID token");
  const claims = JSON.parse(Buffer.from(id_token.split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(id)) throw new Error("ID token was issued for a different app");
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") throw new Error("ID token has an unexpected issuer");
  if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) throw new Error("ID token has expired");
  if (claims.email_verified !== true || typeof claims.email !== "string") throw new Error("Google account email is not verified");
  return {
    sub: String(claims.sub),
    email: claims.email.toLowerCase(),
    name: typeof claims.name === "string" && claims.name.trim() ? claims.name.trim().slice(0, 100) : claims.email.split("@")[0],
  };
}

/** Only same-site relative paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;
}
