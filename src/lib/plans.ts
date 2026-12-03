import type { EngineId } from "@/lib/brand";
import type { PlanId, User } from "@/lib/types";

export type PlanLimits = {
  brands: number;
  prompts: number;
  engines: EngineId[] | "all";
  /** days between automatic scans */
  scanEveryDays: number;
  manualScansPerDay: number;
  auditsEveryDays: number;
  csvExport: boolean;
};

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: {
    brands: 1,
    prompts: 10,
    engines: ["chatgpt", "perplexity", "google_aio"],
    scanEveryDays: 30,
    manualScansPerDay: 2,
    auditsEveryDays: 30,
    csvExport: false,
  },
  growth: {
    brands: 3,
    prompts: 30,
    engines: "all",
    scanEveryDays: 7,
    manualScansPerDay: 5,
    auditsEveryDays: 0,
    csvExport: true,
  },
  agency: {
    brands: 15,
    prompts: 40,
    engines: "all",
    scanEveryDays: 3,
    manualScansPerDay: 10,
    auditsEveryDays: 0,
    csvExport: true,
  },
};

/**
 * USD prices in cents. Annual is billed yearly at the discounted monthly rate.
 * Razorpay charges whatever its plan objects say, so changing these numbers also
 * means creating matching Razorpay plans and updating the RAZORPAY_PLAN_* env vars.
 */
export const PLAN_PRICES: Record<Exclude<PlanId, "free">, { monthly: number; annualPerMonth: number }> = {
  growth: { monthly: 1900, annualPerMonth: 1500 },
  agency: { monthly: 9900, annualPerMonth: 7900 },
};

/** Smallest annual saving across paid plans, rounded down, so "save N%" is true for every plan. */
export const ANNUAL_SAVING_PCT = Math.min(
  ...Object.values(PLAN_PRICES).map((p) => Math.floor((1 - p.annualPerMonth / p.monthly) * 100)),
);

export const TRIAL_DAYS = 14;

/** The plan a user is effectively on right now (trials expire automatically). */
export function effectivePlan(user: Pick<User, "planTier" | "trialEndsAt" | "subscriptionStatus">): PlanId {
  if (user.planTier === "free") return "free";
  const onTrial = !!user.trialEndsAt && !user.subscriptionStatus;
  if (onTrial && user.trialEndsAt!.getTime() < Date.now()) return "free";
  return user.planTier;
}

export function limitsFor(user: Pick<User, "planTier" | "trialEndsAt" | "subscriptionStatus">): PlanLimits {
  return PLAN_LIMITS[effectivePlan(user)];
}

export function engineAllowed(limits: PlanLimits, engine: EngineId) {
  return limits.engines === "all" || limits.engines.includes(engine);
}

export function formatUsd(cents: number) {
  return `$${Math.round(cents / 100)}`;
}
