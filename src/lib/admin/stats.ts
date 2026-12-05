import { db } from "@/lib/db/client";
import { effectivePlan, PLAN_PRICES } from "@/lib/plans";
import type { PlanId } from "@/lib/types";
import { isAdmin, isOwner } from "@/lib/auth/admin";

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export type DayPoint = { day: string; value: number };
export type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  plan: PlanId;
  status: "paying" | "trial" | "added by admin" | "free" | "trial ended";
  admin: boolean;
  owner: boolean;
  joined: string;
  brands: number;
  prompts: number;
  scanRuns: number;
  answers: number;
  freeAudits: number;
  lastActive: string;
};

function series(dates: Date[], days: number, now: Date): DayPoint[] {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(dayKey(d), (counts.get(dayKey(d)) ?? 0) + 1);
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = dayKey(new Date(now.getTime() - i * DAY));
    out.push({ day, value: counts.get(day) ?? 0 });
  }
  return out;
}

export function adminStats(now = new Date()) {
  const d = db.all();
  const since = (days: number) => now.getTime() - days * DAY;
  const startOfToday = new Date(`${dayKey(now)}T00:00:00.000Z`).getTime();

  // ----- users & plans
  const plans: Record<PlanId, number> = { free: 0, growth: 0, agency: 0 };
  let paying = 0;
  let trials = 0;
  let comped = 0;
  let mrrCents = 0;
  const statusOf = (u: (typeof d.users)[number]): AdminUserRow["status"] => {
    if (u.subscriptionStatus === "active") return "paying";
    if (u.trialEndsAt) return u.trialEndsAt.getTime() > now.getTime() ? "trial" : "trial ended";
    if (u.planTier !== "free") return "added by admin";
    return "free";
  };
  for (const u of d.users) {
    const plan = effectivePlan(u);
    plans[plan] += 1;
    const s = statusOf(u);
    if (s === "paying") {
      paying += 1;
      if (plan !== "free") mrrCents += PLAN_PRICES[plan].monthly;
    }
    if (s === "trial") trials += 1;
    if (s === "added by admin") comped += 1;
  }

  // ----- scans: one "run" = one scan of a brand across its prompts and engines
  const runs = new Map<string, { at: Date; brandId: string }>();
  const engines = new Map<string, { answers: number; mentioned: number; live: number }>();
  for (const s of d.scanResults) {
    const key = s.runId ?? `${s.brandId}:${s.createdAt.toISOString()}`;
    if (!runs.has(key)) runs.set(key, { at: s.createdAt, brandId: s.brandId });
    const e = engines.get(s.engine) ?? { answers: 0, mentioned: 0, live: 0 };
    e.answers += 1;
    if (s.mentioned) e.mentioned += 1;
    if (s.live) e.live += 1;
    engines.set(s.engine, e);
  }
  const runList = [...runs.values()];

  // ----- per-user rows
  const brandOwner = new Map(d.brands.map((b) => [b.id, b.userId]));
  const per = new Map<string, { brands: number; prompts: number; runs: number; answers: number; last: number }>();
  const bump = (userId: string | undefined, f: (r: { brands: number; prompts: number; runs: number; answers: number; last: number }) => void) => {
    if (!userId) return;
    const r = per.get(userId) ?? { brands: 0, prompts: 0, runs: 0, answers: 0, last: 0 };
    f(r);
    per.set(userId, r);
  };
  for (const b of d.brands) bump(b.userId, (r) => (r.brands += 1));
  for (const p of d.prompts) bump(brandOwner.get(p.brandId), (r) => (r.prompts += 1));
  for (const s of d.scanResults) bump(brandOwner.get(s.brandId), (r) => {
    r.answers += 1;
    r.last = Math.max(r.last, s.createdAt.getTime());
  });
  for (const run of runList) bump(brandOwner.get(run.brandId), (r) => (r.runs += 1));
  const auditsByEmail = new Map<string, number>();
  for (const a of d.publicAudits) if (a.email) auditsByEmail.set(a.email.toLowerCase(), (auditsByEmail.get(a.email.toLowerCase()) ?? 0) + 1);

  const users: AdminUserRow[] = d.users
    .map((u) => {
      const r = per.get(u.id);
      const last = Math.max(u.createdAt.getTime(), r?.last ?? 0, u.lastDigestAt?.getTime() ?? 0);
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        plan: effectivePlan(u),
        status: statusOf(u),
        admin: isAdmin(u),
        owner: isOwner(u.email),
        joined: u.createdAt.toISOString(),
        brands: r?.brands ?? 0,
        prompts: r?.prompts ?? 0,
        scanRuns: r?.runs ?? 0,
        answers: r?.answers ?? 0,
        freeAudits: auditsByEmail.get(u.email.toLowerCase()) ?? 0,
        lastActive: new Date(last).toISOString(),
      };
    })
    .sort((a, b) => b.joined.localeCompare(a.joined));

  const count = <T extends { createdAt: Date }>(rows: readonly T[], days: number) => rows.filter((r) => r.createdAt.getTime() >= since(days)).length;

  return {
    generatedAt: now.toISOString(),
    totals: {
      users: d.users.length,
      usersToday: d.users.filter((u) => u.createdAt.getTime() >= startOfToday).length,
      users7d: count(d.users, 7),
      users30d: count(d.users, 30),
      paying,
      trials,
      comped,
      mrrCents,
      brands: d.brands.length,
      prompts: d.prompts.length,
      scanRuns: runList.length,
      scanRuns7d: runList.filter((r) => r.at.getTime() >= since(7)).length,
      answers: d.scanResults.length,
      answers7d: count(d.scanResults, 7),
      liveAnswers: d.scanResults.filter((s) => s.live).length,
      audits: d.audits.length,
      freeAudits: d.publicAudits.length,
      freeAudits7d: count(d.publicAudits, 7),
      freeAuditEmails: d.publicAudits.filter((a) => a.email).length,
      leads: d.leads.length,
    },
    plans,
    engines: [...engines.entries()].map(([engine, e]) => ({ engine, ...e })).sort((a, b) => b.answers - a.answers),
    signups: series(d.users.map((u) => u.createdAt), 30, now),
    scanRunsDaily: series(runList.map((r) => r.at), 30, now),
    freeAuditsDaily: series(d.publicAudits.map((a) => a.createdAt), 30, now),
    users,
    recentFreeAudits: [...d.publicAudits]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 15)
      .map((a) => ({ id: a.id, domain: a.domain, email: a.email ?? null, score: a.overallScore, at: a.createdAt.toISOString() })),
    recentLeads: [...d.leads]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 15)
      .map((l) => ({ id: l.id, email: l.email, name: l.name, company: l.company, plan: l.plan, source: l.source, at: l.createdAt.toISOString() })),
  };
}

export type AdminStats = ReturnType<typeof adminStats>;
