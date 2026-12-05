import { sessionSecretSource } from "@/lib/auth/secret";
import { razorpayMode } from "@/lib/billing/razorpay";
import { db } from "@/lib/db/client";
import { storageStatus } from "@/lib/db/sync";
import { flags, SITE_URL } from "@/lib/env";
import { TRACKING_ENV, trackingConfig } from "@/lib/tracking";

type Item = { ok: boolean | "warn"; label: string; detail: string };

/** What's connected, and the one thing to do for anything that isn't. Server-rendered; shows no secret values. */
export function SetupChecklist() {
  const storage = storageStatus();
  const mode = razorpayMode();
  const plans = Object.keys(db.meta.get().razorpayPlans ?? {}).length;
  const engines = [
    ["OpenAI", flags.openai()],
    ["Perplexity", flags.perplexity()],
    ["Gemini", flags.gemini()],
    ["Claude", flags.anthropic()],
  ] as const;
  const liveEngines = engines.filter(([, on]) => on).map(([n]) => n);

  const ads = trackingConfig();
  const hasAdsTag = ads.googleTagIds.some((t) => t.startsWith("AW-"));
  const missingConversions = (Object.keys(TRACKING_ENV.conversions) as (keyof typeof TRACKING_ENV.conversions)[]).filter((k) => !ads.googleAds[k]);
  const adsParts = [
    ads.metaPixelId ? "Meta Pixel on (page views, audits, sign-ups, contacts, purchases)." : `Meta Pixel off: add ${TRACKING_ENV.pixel}.`,
    ads.googleTagIds.length ? `Google tag on (${ads.googleTagIds.join(", ")}).` : `Google Ads off: add ${TRACKING_ENV.tag} (AW-…).`,
    hasAdsTag && missingConversions.length ? `No Google Ads conversion target for: ${missingConversions.join(", ")} (${missingConversions.map((k) => TRACKING_ENV.conversions[k]).join(", ")}).` : "",
    ads.metaPixelId || ads.googleTagIds.length ? "Tags load only for visitors who accept the cookie notice." : "",
  ];

  const items: Item[] = [
    {
      ok: storage.mode === "mongodb" && storage.ready,
      label: "Database (MongoDB)",
      detail: storage.mode === "mongodb" ? (storage.ready ? "Connected. Data survives deploys and restarts." : "Set but not connected. Check Atlas Network Access.") : "Not set. Add MONGODB_URI on Render or data is lost on every deploy.",
    },
    {
      ok: sessionSecretSource() !== "dev",
      label: "Login sessions",
      detail: sessionSecretSource() === "env" ? "SESSION_SECRET is set." : "Key generated and stored in the database, so logins survive restarts.",
    },
    {
      ok: flags.google() ? "warn" : false,
      label: "Sign in with Google",
      detail: flags.google()
        ? `Keys set. The Google OAuth client must list ${SITE_URL}/api/auth/google/callback as an authorized redirect URI.`
        : "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on Render.",
    },
    {
      ok: flags.billing() ? (mode === "live" && process.env.RAZORPAY_WEBHOOK_SECRET ? true : "warn") : false,
      label: `Payments (Razorpay${mode ? `, ${mode} mode` : ""})`,
      detail: !flags.billing()
        ? "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on Render."
        : `Checkout is on: rupees for India (needs nothing extra), US dollars elsewhere (needs International payments on in Razorpay). ${plans ? `${plans} subscription plan${plans === 1 ? "" : "s"} created.` : "Plans are created automatically on the first checkout."}${
            mode === "test" ? " Test keys: no real money is charged." : ""
          } Webhook: ${process.env.RAZORPAY_WEBHOOK_SECRET ? `add ${SITE_URL}/api/billing/webhook in Razorpay with the same secret, for subscription.* events.` : "add RAZORPAY_WEBHOOK_SECRET on Render."}`,
    },
    {
      ok: flags.email(),
      label: "Email (Resend)",
      detail: flags.email() ? "Welcome, reset and invite emails are sent." : "Off. Add RESEND_API_KEY and EMAIL_FROM so password resets and invites are emailed.",
    },
    {
      ok: liveEngines.length === engines.length ? true : liveEngines.length ? "warn" : false,
      label: "Live AI engines",
      detail: liveEngines.length
        ? `Live: ${liveEngines.join(", ")}.${liveEngines.length < engines.length ? ` Estimated: ${engines.filter(([, on]) => !on).map(([n]) => n).join(", ")}.` : ""}`
        : "None. Scans show labelled estimates until you add OPENAI_API_KEY, PERPLEXITY_API_KEY, GEMINI_API_KEY or ANTHROPIC_API_KEY.",
    },
    {
      ok: ads.metaPixelId && hasAdsTag && !missingConversions.length ? true : ads.metaPixelId || ads.googleTagIds.length ? "warn" : false,
      label: "Ad conversion tracking",
      detail: adsParts.filter(Boolean).join(" "),
    },
  ];
  const done = items.filter((i) => i.ok === true).length;

  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">Setup checklist</h2>
        <p className="text-xs text-slate-500">
          <b className="text-slate-900">{done}</b> of {items.length} fully set up
        </p>
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {items.map((i) => (
          <li key={i.label} className="flex gap-3 py-2.5 text-sm">
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${i.ok === true ? "bg-emerald-500" : i.ok === "warn" ? "bg-amber-400" : "bg-rose-500"}`}
              aria-label={i.ok === true ? "Done" : i.ok === "warn" ? "Needs attention" : "Missing"}
            >
              {i.ok === true ? "✓" : "!"}
            </span>
            <span>
              <b className="font-semibold text-slate-900">{i.label}.</b> <span className="text-slate-600">{i.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
