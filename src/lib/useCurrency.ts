"use client";

import { useEffect, useState } from "react";
import type { Currency } from "@/lib/plans";

const KEY = "dq_currency";
const INDIA_TIMEZONES = ["Asia/Kolkata", "Asia/Calcutta"];

/** Best guess at whether this visitor is in India, from the browser's timezone. No network call. */
function guess(): Currency {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "INR" || saved === "USD") return saved;
  } catch {}
  try {
    if (INDIA_TIMEZONES.includes(Intl.DateTimeFormat().resolvedOptions().timeZone)) return "INR";
  } catch {}
  return "USD";
}

/**
 * Pricing currency: rupees for visitors in India, dollars elsewhere, with a manual switch that is remembered.
 * Renders USD on the server and first paint, then switches after hydration.
 */
export function useCurrency(): [Currency, (c: Currency) => void] {
  const [currency, setCurrency] = useState<Currency>("USD");
  useEffect(() => setCurrency(guess()), []);
  return [
    currency,
    (c) => {
      try {
        localStorage.setItem(KEY, c);
      } catch {}
      setCurrency(c);
    },
  ];
}
