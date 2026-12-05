"use client";

import type { Currency } from "@/lib/plans";

/** "Prices in US dollars · Show in ₹ INR" toggle under the plan cards. */
export function CurrencySwitch({ currency, onChange, className = "" }: { currency: Currency; onChange: (c: Currency) => void; className?: string }) {
  const other: Currency = currency === "INR" ? "USD" : "INR";
  return (
    <p className={`text-center text-xs text-slate-500 ${className}`}>
      {currency === "INR" ? "Prices in Indian rupees, incl. UPI." : "Prices in US dollars."}{" "}
      <button type="button" onClick={() => onChange(other)} className="font-medium text-brand-700 underline underline-offset-2">
        {other === "INR" ? "In India? Show prices in ₹" : "Show prices in $ USD"}
      </button>
    </p>
  );
}
