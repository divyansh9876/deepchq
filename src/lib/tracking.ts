/**
 * Ad conversion tracking settings (Meta Pixel, Google Ads / Google tag).
 * Read at runtime from plain env vars, so adding or changing an ID on Render only needs a restart,
 * not a rebuild. Every value here is public by nature: it ends up in the visitor's browser.
 */

export type ConversionName = "audit" | "signup" | "purchase" | "contact";

export type TrackingConfig = {
  metaPixelId: string | null;
  /** Google tag IDs: AW-… for Google Ads, G-… for Google Analytics 4. */
  googleTagIds: string[];
  /** Google Ads conversion targets ("AW-123456789/AbCdEf"), per event. */
  googleAds: Partial<Record<ConversionName, string>>;
};

const CONVERSION_ENV: Record<ConversionName, string> = {
  audit: "GOOGLE_ADS_CONVERSION_AUDIT",
  signup: "GOOGLE_ADS_CONVERSION_SIGNUP",
  purchase: "GOOGLE_ADS_CONVERSION_PURCHASE",
  contact: "GOOGLE_ADS_CONVERSION_CONTACT",
};

export function trackingConfig(): TrackingConfig {
  const pixel = process.env.META_PIXEL_ID?.trim() ?? "";
  const tags = (process.env.GOOGLE_TAG_ID ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^(AW|G)-[A-Z0-9]{4,20}$/.test(s));
  const googleAds: TrackingConfig["googleAds"] = {};
  for (const [name, key] of Object.entries(CONVERSION_ENV) as [ConversionName, string][]) {
    const v = process.env[key]?.trim() ?? "";
    if (/^AW-\d{5,15}\/[\w-]{4,40}$/.test(v)) googleAds[name] = v;
  }
  // A conversion target implies its Google Ads tag, so it works even if GOOGLE_TAG_ID was left out.
  for (const target of Object.values(googleAds)) {
    const tag = target!.split("/")[0];
    if (!tags.includes(tag)) tags.push(tag);
  }
  return { metaPixelId: /^\d{8,20}$/.test(pixel) ? pixel : null, googleTagIds: tags, googleAds };
}

export function trackingEnabled(c = trackingConfig()) {
  return !!c.metaPixelId || c.googleTagIds.length > 0;
}

/** Env var names, for the admin checklist. */
export const TRACKING_ENV = { pixel: "META_PIXEL_ID", tag: "GOOGLE_TAG_ID", conversions: CONVERSION_ENV };
