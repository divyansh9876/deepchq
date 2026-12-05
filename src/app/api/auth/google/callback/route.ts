import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { finishGoogleLogin, OAUTH_COOKIE, OAUTH_COOKIE_PATH, readPending } from "@/lib/auth/google";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { welcomeNewUser } from "@/lib/auth/signup";
import { db } from "@/lib/db/client";
import { SITE_URL } from "@/lib/env";
import { newId } from "@/lib/id";
import { TRIAL_DAYS } from "@/lib/plans";
import { EVENT_COOKIE } from "@/lib/track";

export const dynamic = "force-dynamic";

function fail(code: string) {
  const res = NextResponse.redirect(`${SITE_URL}/login?error=${code}`);
  res.cookies.set(OAUTH_COOKIE, "", { path: OAUTH_COOKIE_PATH, maxAge: 0 });
  return res;
}

/** Google sends the visitor back here. Log in the matching account, or create one. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return fail("google_cancelled");
  const pending = readPending(req.cookies.get(OAUTH_COOKIE)?.value, q.get("state"));
  const code = q.get("code");
  if (!pending || !code) return fail("google_expired");

  let profile;
  try {
    profile = await finishGoogleLogin(code, pending.verifier);
  } catch (e) {
    console.error("[google] sign-in failed:", (e as Error).message);
    return fail("google_failed");
  }

  let user = db.users.getByEmail(profile.email);
  let created = false;
  if (user) {
    // Google has verified this email, so it's the same person. Remember the Google id for next time.
    if (user.googleId !== profile.sub) db.users.update(user.id, { googleId: profile.sub });
  } else {
    const trial = pending.plan === "growth";
    const id = newId("usr");
    db.users.create({
      id,
      email: profile.email,
      // Unguessable placeholder: they sign in with Google, and can set a real password via "Forgot password".
      passwordHash: hashPassword(crypto.randomBytes(32).toString("base64url")),
      name: profile.name,
      planTier: trial ? "growth" : "free",
      trialEndsAt: trial ? new Date(Date.now() + TRIAL_DAYS * 86400_000) : null,
      digestEnabled: true,
      googleId: profile.sub,
      createdAt: new Date(),
    });
    user = db.users.get(id)!;
    created = true;
    welcomeNewUser(profile.email, trial, "Google");
  }

  const dest = created && pending.plan === "agency" ? "/settings?upgrade=agency" : (pending.next ?? "/dashboard");
  const res = NextResponse.redirect(`${SITE_URL}${dest}`);
  res.cookies.set(OAUTH_COOKIE, "", { path: OAUTH_COOKIE_PATH, maxAge: 0 });
  setSessionCookie(res, user.id);
  // Readable by the page so the ad tags (if the visitor allowed them) can count the sign-up.
  if (created) res.cookies.set(EVENT_COOKIE, "signup:google", { path: "/", maxAge: 600, sameSite: "lax", secure: SITE_URL.startsWith("https://") });
  return res;
}
