import { NextRequest, NextResponse } from "next/server";
import { OAUTH_COOKIE, OAUTH_COOKIE_PATH, safeNext, startGoogleLogin } from "@/lib/auth/google";
import { flags, isProd, SITE_URL } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Sends the visitor to Google's account picker. */
export function GET(req: NextRequest) {
  if (!flags.google()) return NextResponse.redirect(`${SITE_URL}/login?error=google_off`);
  try {
    rateLimit(`google-start:${clientIp(req)}`, 30, 10 * 60_000);
  } catch {
    return NextResponse.redirect(`${SITE_URL}/login?error=google_busy`);
  }
  const plan = req.nextUrl.searchParams.get("plan");
  const { url, cookie } = startGoogleLogin(safeNext(req.nextUrl.searchParams.get("next")), plan === "growth" || plan === "agency" ? plan : null);
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, cookie, { httpOnly: true, secure: isProd, sameSite: "lax", path: OAUTH_COOKIE_PATH, maxAge: 600 });
  return res;
}
