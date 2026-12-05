"use client";

import { formatPrice, planPrice } from "@/lib/plans";
import { useCurrency } from "@/lib/useCurrency";
import type { PlanId } from "@/lib/types";

/** A plan's monthly price in the visitor's currency (rupees in India, dollars elsewhere). */
export function PlanPrice({ plan }: { plan: PlanId }) {
  const [currency] = useCurrency();
  if (plan === "free") return <>{currency === "INR" ? "₹0" : "$0"}</>;
  return <>{formatPrice(planPrice(plan, currency).monthly, currency)}</>;
}
