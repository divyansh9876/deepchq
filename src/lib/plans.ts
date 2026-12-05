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

export type Currency = "USD" | "INR";
type PaidPlanId = Exclude<PlanId, "free">;
type Price = { monthly: number; annualPerMonth: number };

/**
 * USD prices in cents. Annual is billed yearly at the discounted monthly rate.
 * Razorpay plans are created automatically per plan, interval, currency and amount, so changing a
 * number here creates a new Razorpay plan on the next checkout; existing subscribers keep their price.
 */
export const PLAN_PRICES: Record<PaidPlanId, Price> = {
  growth: { monthly: 900, annualPerMonth: 700 },
  agency: { monthly: 4900, annualPerMonth: 3900 },
};

/** India prices in paise, charged in rupees (UPI, Indian cards, netbanking). */
export const PLAN_PRICES_INR: Record<PaidPlanId, Price> = {
  growth: { monthly: 49900, annualPerMonth: 39900 },
  agency: { monthly: 249900, annualPerMonth: 199900 },
};

export function planPrice(plan: PaidPlanId, currency: Currency): Price {
  return currency === "INR" ? PLAN_PRICES_INR[plan] : PLAN_PRICES[plan];
}

/** "$9", "₹499", "₹2,499" from cents or paise. */
export function formatPrice(minor: number, currency: Currency) {
  const whole = Math.round(minor / 100);
  return currency === "INR" ? `₹${whole.toLocaleString("en-IN")}` : `$${whole.toLocaleString("en-US")}`;
}

/** Smallest annual saving across paid plans and currencies, rounded down, so "save N%" is always true. */
export const ANNUAL_SAVING_PCT = Math.min(
  ...[...Object.values(PLAN_PRICES), ...Object.values(PLAN_PRICES_INR)].map((p) => Math.floor((1 - p.annualPerMonth / p.monthly) * 100)),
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
