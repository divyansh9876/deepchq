import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/password";
import { resetTokenUserId, verifyResetToken } from "@/lib/auth/reset";
import { setSessionCookie } from "@/lib/auth/session";
import { clientIp, HttpError, rateLimit, route } from "@/lib/http";

const schema = z.object({
  token: z.string().min(1).max(500),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

export const POST = route(async (req) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 15 * 60_000);
  const body = schema.parse(await req.json());

  const userId = resetTokenUserId(body.token);
  const user = userId ? db.users.get(userId) : null;
  if (!user?.passwordHash || !verifyResetToken(body.token, user.id, user.passwordHash)) {
    throw new HttpError(400, "This reset link is invalid, already used or expired. Request a new one.");
  }

  db.users.update(user.id, { passwordHash: hashPassword(body.password) });

  const res = NextResponse.json({ ok: true });
  setSessionCookie(res, user.id);
  return res;
});
