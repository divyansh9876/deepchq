/** Central place for runtime configuration and feature flags. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.deepchq.com").replace(/\/$/, "");

export const isProd = process.env.NODE_ENV === "production";

export const flags = {
  openai: () => !!process.env.OPENAI_API_KEY?.trim(),
  perplexity: () => !!process.env.PERPLEXITY_API_KEY?.trim(),
  gemini: () => !!process.env.GEMINI_API_KEY?.trim(),
  anthropic: () => !!process.env.ANTHROPIC_API_KEY?.trim(),
  email: () => !!process.env.RESEND_API_KEY?.trim() && !!process.env.EMAIL_FROM?.trim(),
  google: () => !!process.env.GOOGLE_CLIENT_ID?.trim() && !!process.env.GOOGLE_CLIENT_SECRET?.trim(),
  // Keys alone are not enough: checkout needs at least one Razorpay plan to subscribe to.
  billing: () =>
    !!process.env.RAZORPAY_KEY_ID?.trim() &&
    !!process.env.RAZORPAY_KEY_SECRET?.trim() &&
    !!process.env.RAZORPAY_PLAN_GROWTH_MONTHLY?.trim(),
  internalCron: () => process.env.ENABLE_INTERNAL_CRON !== "false",
};

export const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim() ?? "";
