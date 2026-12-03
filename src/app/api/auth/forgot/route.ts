import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { createResetToken } from "@/lib/auth/reset";
import { clientIp, HttpError, rateLimit, route } from "@/lib/http";
import { button, layout, sendEmail } from "@/lib/email";
import { SITE_URL, flags } from "@/lib/env";

const schema = z.object({ email: z.string().trim().email().max(200) });

export const POST = route(async (req) => {
  rateLimit(`forgot:${clientIp(req)}`, 5, 60 * 60_000);
  const email = schema.parse(await req.json()).email.toLowerCase();
  rateLimit(`forgot-email:${email}`, 3, 60 * 60_000);

  if (!flags.email()) {
    throw new HttpError(
      503,
      "Password reset emails aren't switched on yet. Email hello@deepchq.com from the address you signed up with and we'll reset it for you.",
    );
  }

  const user = db.users.getByEmail(email);
  if (user?.passwordHash) {
    const link = `${SITE_URL}/reset-password?token=${encodeURIComponent(createResetToken(user.id, user.passwordHash))}`;
    // Not awaited, so the response time doesn't reveal whether the account exists.
    void sendEmail({
      to: user.email,
      subject: "Reset your Deepchq password",
      html: layout(
        "Reset your password",
        `<p style="color:#475569">Someone asked to reset the password for this account. If that was you, choose a new one below. The link works once and expires in 1 hour.</p>${button(link, "Choose a new password")}<p style="color:#94a3b8;font-size:13px;margin-top:20px">If you didn't ask for this, ignore this email — your password stays the same.</p>`,
      ),
    });
  }

  // Same answer either way, so this form can't be used to find out who has an account.
  return NextResponse.json({ ok: true });
});
