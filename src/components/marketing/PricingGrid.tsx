"use client";

import { useState } from "react";
import Link from "next/link";
import { PLANS } from "@/lib/marketing";
import { ANNUAL_SAVING_PCT, TRIAL_DAYS, formatPrice, planPrice } from "@/lib/plans";
import { useCurrency } from "@/lib/useCurrency";
import { CurrencySwitch } from "@/components/CurrencySwitch";

const extras = [
  { t: "Annual billing", d: "Save about 20% on Growth and Agency when you pay yearly.", wash: "bg-amber-50 border-amber-100" },
  { t: "Switch anytime", d: "Upgrade, downgrade, or cancel from the workspace. No lock-in.", wash: "bg-sky-50 border-sky-100" },
  { t: "Human support", d: "Growth gets email support. Agency gets a named onboarding lead.", wash: "bg-fuchsia-50 border-fuchsia-100" },
];

const PLAN_WRAP: Record<string, string> = {
  free: "border-sky-200 bg-gradient-to-b from-sky-50 to-white",
  growth: "relative border-brand-400 bg-gradient-to-b from-brand-50 to-white ring-2 ring-brand-100",
  agency: "border-fuchsia-200 bg-gradient-to-b from-fuchsia-50 to-white",
};

const PLAN_CHECK: Record<string, string> = {
  free: "text-sky-600",
  growth: "text-brand-600",
  agency: "text-fuchsia-600",
};

export function PricingGrid() {
  const [annual, setAnnual] = useState(false);
  const [currency, setCurrency] = useCurrency();

  return (
    <>
      <div className="mt-8 flex justify-center">
        <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-slate-200">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${!annual ? "bg-brand-600 text-white" : "text-slate-600"}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${annual ? "bg-fuchsia-600 text-white" : "text-slate-600"}`}
          >
            Annual · save {ANNUAL_SAVING_PCT}%
          </button>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PLANS.map((p) => {
          const paid = p.id !== "free";
          const pr = paid ? planPrice(p.id, currency) : null;
          const price = !pr ? (currency === "INR" ? "₹0" : p.price) : formatPrice(annual ? pr.annualPerMonth : pr.monthly, currency);
          const period = !paid ? p.period : annual ? "/ month, billed yearly" : p.period;
          return (
            <div key={p.id} className={`spotlight flex flex-col rounded-2xl border p-6 shadow-sm transition hover:-translate-y-1 ${PLAN_WRAP[p.id]}`}>
              {p.featured && (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                  Most popular
                </span>
              )}
              <h2 className="text-xl font-semibold text-slate-900">{p.name}</h2>
              <p className="mt-4 text-4xl font-bold text-slate-900">
                {price}
                <span className="text-base font-normal text-slate-500">{period}</span>
              </p>
              {pr && (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {annual
                    ? `${formatPrice(pr.annualPerMonth * 12, currency)} billed once a year`
                    : p.id === "growth"
                      ? `About ${currency === "INR" ? `₹${Math.ceil(pr.monthly / 100 / 30)}` : `${Math.ceil(pr.monthly / 30)}¢`} a day · cancel anytime`
                      : "Cancel anytime"}
                </p>
              )}
              <p className="mt-3 text-sm text-slate-600">{p.blurb}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className={PLAN_CHECK[p.id]}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={p.href}
                className={`mt-8 w-full ${
                  p.id === "growth"
                    ? "btn-primary"
                    : p.id === "agency"
                      ? "inline-flex items-center justify-center rounded-xl bg-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-fuchsia-700"
                      : "btn-secondary"
                }`}
              >
                {p.cta}
              </Link>
            </div>
          );
        })}
      </div>

      <CurrencySwitch currency={currency} onChange={setCurrency} className="mt-6" />

      <div className="mt-16 grid gap-6 md:grid-cols-3">
        {extras.map((x) => (
          <div key={x.t} className={`rounded-2xl border p-6 shadow-sm ${x.wash}`}>
            <h3 className="font-semibold text-slate-900">{x.t}</h3>
            <p className="mt-2 text-sm text-slate-600">{x.d}</p>
          </div>
        ))}
      </div>
      <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
        {[`${TRIAL_DAYS}-day free trial on Growth`, "No credit card to start", "Cancel in one click", "Free plan stays free"].map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <span className="text-brand-600">✓</span>
            {t}
          </li>
        ))}
      </ul>
    </>
  );
}
