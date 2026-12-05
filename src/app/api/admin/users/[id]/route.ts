import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guard";
import { isOwner } from "@/lib/auth/admin";
import { db } from "@/lib/db/client";
import { HttpError, route } from "@/lib/http";
import { inviteLink } from "@/lib/auth/invite";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  plan: z.enum(["free", "growth", "agency"]).optional(),
  admin: z.boolean().optional(),
  /** Returns a fresh 7-day "set your password" link. */
  newLink: z.boolean().optional(),
});

async function target(ctx: Ctx) {
  const user = db.users.get((await ctx.params).id);
  if (!user) throw new HttpError(404, "User not found.");
  return user;
}

export const PATCH = route<Ctx>(async (req, ctx) => {
  const me = await requireAdmin();
  const user = await target(ctx);
  const body = patchSchema.parse(await req.json());

  if (body.admin === false && (user.id === me.id || isOwner(user.email))) {
    throw new HttpError(400, user.id === me.id ? "You can't remove your own admin access." : "The owner always stays an admin.");
  }
  if (body.newLink && isOwner(user.email) && user.id !== me.id) {
    throw new HttpError(400, "Only the owner can create a password link for the owner's account.");
  }
  if (body.plan && user.subscriptionStatus === "active" && body.plan !== user.planTier) {
    throw new HttpError(400, "This user pays through Razorpay. Change or cancel the subscription there instead.");
  }

  db.users.update(user.id, {
    ...(body.plan ? { planTier: body.plan, trialEndsAt: null, addedByAdmin: body.plan !== "free" ? true : user.addedByAdmin } : {}),
    ...(body.admin !== undefined ? { role: body.admin ? "admin" : null } : {}),
  });

  const fresh = db.users.get(user.id)!;
  return NextResponse.json({
    ok: true,
    inviteLink: body.newLink && fresh.passwordHash ? inviteLink(fresh.id, fresh.passwordHash) : null,
  });
});

export const DELETE = route<Ctx>(async (_req, ctx) => {
  const me = await requireAdmin();
  const user = await target(ctx);
  if (user.id === me.id) throw new HttpError(400, "You can't delete your own account here.");
  if (isOwner(user.email)) throw new HttpError(400, "The owner's account can't be deleted.");
  if (user.subscriptionStatus === "active") throw new HttpError(400, "Cancel this user's Razorpay subscription before deleting them.");
  db.users.delete(user.id);
  return NextResponse.json({ ok: true });
});
