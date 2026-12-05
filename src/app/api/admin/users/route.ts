import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth/password";
import { inviteLink } from "@/lib/auth/invite";
import { db } from "@/lib/db/client";
import { button, esc, layout, sendEmail } from "@/lib/email";
import { flags } from "@/lib/env";
import { HttpError, route } from "@/lib/http";
import { newId } from "@/lib/id";

const schema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().max(100).optional(),
  plan: z.enum(["free", "growth", "agency"]).default("free"),
  admin: z.boolean().default(false),
  /** Optional. Without it the user gets a link to set their own password. */
  password: z.string().min(8, "Use at least 8 characters").max(200).optional().or(z.literal("")),
  sendInvite: z.boolean().default(true),
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = schema.parse(await req.json());
  const email = body.email.toLowerCase();
  if (db.users.getByEmail(email)) throw new HttpError(400, "That email already has an account.");

  const id = newId("usr");
  // No password given: store an unguessable one so the account can only be opened via the invite link.
  const passwordHash = hashPassword(body.password || crypto.randomBytes(32).toString("base64url"));
  db.users.create({
    id,
    email,
    passwordHash,
    name: body.name || email.split("@")[0],
    planTier: body.plan,
    trialEndsAt: null,
    digestEnabled: true,
    role: body.admin ? "admin" : null,
    addedByAdmin: true,
    createdAt: new Date(),
  });

  const link = body.password ? null : inviteLink(id, passwordHash);
  let emailed = false;
  if (link && body.sendInvite && flags.email()) {
    emailed = await sendEmail({
      to: email,
      subject: "You've been invited to Deepchq",
      html: layout(
        "You're invited to Deepchq",
        `<p>${esc(admin.name)} added you to Deepchq${body.plan !== "free" ? ` on the <b>${esc(body.plan)}</b> plan` : ""}. Set a password to get started. The link works for 7 days.</p>${button(link, "Set your password")}`,
      ),
    }).catch(() => false);
  }
  return NextResponse.json({ id, email, inviteLink: link, emailed });
});
