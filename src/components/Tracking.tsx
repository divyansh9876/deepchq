"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { TrackingConfig } from "@/lib/tracking";
import { EVENT_COOKIE, type TrackData, type TrackEvent } from "@/lib/track";

export const CONSENT_KEY = "dq_consent";
type Consent = "granted" | "denied" | null;

// Pages that never load or report to ad tags: admin, and pages whose URL can carry a one-time token.
const PRIVATE = [/^\/admin/, /^\/reset-password/, /^\/forgot-password/, /^\/api\//];
const isPrivate = (path: string) => PRIVATE.some((re) => re.test(path));

/* eslint-disable @typescript-eslint/no-explicit-any */
type Fn = (...args: any[]) => void;
type W = Window & { fbq?: Fn & Record<string, any>; _fbq?: unknown; gtag?: Fn; dataLayer?: unknown[]; __dqTrack?: [TrackEvent, TrackData | undefined][]; __dqFlush?: () => void };

function loadMeta(id: string) {
  const w = window as W;
  if (w.fbq) return;
  const fbq: any = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  };
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [], disablePushState: true });
  w.fbq = fbq;
  w._fbq = fbq;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  fbq("set", "autoConfig", false, id); // no automatic button/form scraping
  fbq("init", id);
}

function loadGoogle(ids: string[]) {
  const w = window as W;
  if (w.gtag || !ids.length) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    // gtag needs the real arguments object.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("js", new Date());
  for (const id of ids) w.gtag("config", id, { send_page_view: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`;
  document.head.appendChild(s);
}

function send(cfg: TrackingConfig, name: TrackEvent, d: TrackData = {}) {
  const { fbq, gtag } = window as W;
  const money = d.value ? { value: d.value, currency: "USD" } : {};
  const conversion = (key: keyof TrackingConfig["googleAds"], extra: Record<string, unknown> = {}) => {
    const to = cfg.googleAds[key];
    if (to) gtag?.("event", "conversion", { send_to: to, ...extra });
  };
  switch (name) {
    case "audit":
      fbq?.("track", "Lead", { content_name: "geo_audit" });
      gtag?.("event", "generate_lead", { method: "geo_audit" });
      conversion("audit");
      break;
    case "signup":
      fbq?.("track", "CompleteRegistration", { content_name: d.method ?? "email", status: true });
      gtag?.("event", "sign_up", { method: d.method ?? "email" });
      conversion("signup");
      break;
    case "purchase":
      fbq?.("track", "Subscribe", { ...money, content_name: d.plan }, d.id ? { eventID: d.id } : undefined);
      gtag?.("event", "purchase", { ...money, transaction_id: d.id, items: d.plan ? [{ item_id: d.plan, item_name: d.plan }] : undefined });
      conversion("purchase", { ...money, transaction_id: d.id });
      break;
    case "contact":
      fbq?.("track", "Contact");
      gtag?.("event", "generate_lead", { method: "contact" });
      conversion("contact");
      break;
    case "report_email":
      fbq?.("trackCustom", "ReportEmail");
      gtag?.("event", "report_email");
      break;
  }
}

/** Events a server redirect left in a short-lived cookie (Google sign-up lands here via a full redirect). */
function takeCookieEvents() {
  const m = document.cookie.match(new RegExp(`(?:^|; )${EVENT_COOKIE}=([^;]*)`));
  if (!m) return;
  document.cookie = `${EVENT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  const w = window as W;
  const q = (w.__dqTrack ??= []);
  for (const raw of decodeURIComponent(m[1]).split(",").slice(0, 5)) {
    const [name, method] = raw.split(":");
    if (name === "signup") q.push(["signup", { method: method || "email" }]);
  }
}

/**
 * Loads the Meta Pixel and Google tag only after the visitor accepts, and only if IDs are configured.
 * Respects Global Privacy Control. Reports page views on client-side navigation and flushes queued events.
 */
export function Tracking() {
  const pathname = usePathname() ?? "/";
  const [consent, setConsent] = useState<Consent | undefined>(undefined);
  const [cfg, setCfg] = useState<TrackingConfig | null>(null);
  const [loaded, setLoaded] = useState(false);
  const cfgRef = useRef<TrackingConfig | null>(null);

  useEffect(() => {
    const gpc = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(CONSENT_KEY);
    } catch {}
    setConsent(gpc ? "denied" : saved === "granted" || saved === "denied" ? saved : null);
  }, []);

  useEffect(() => {
    if (consent === undefined || consent === "denied") return;
    let alive = true;
    fetch("/api/public/tracking")
      .then((r) => (r.ok ? r.json() : null))
      .then((c: TrackingConfig | null) => alive && setCfg(c))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [consent]);

  useEffect(() => {
    if (!cfg || consent !== "granted" || loaded || isPrivate(pathname)) return;
    if (cfg.metaPixelId) loadMeta(cfg.metaPixelId);
    loadGoogle(cfg.googleTagIds);
    cfgRef.current = cfg;
    const w = window as W;
    w.__dqFlush = () => {
      const q = w.__dqTrack ?? [];
      w.__dqTrack = [];
      for (const [name, data] of q) send(cfgRef.current!, name, data);
    };
    setLoaded(true);
  }, [cfg, consent, loaded, pathname]);

  // One page view per route, then send anything queued.
  useEffect(() => {
    takeCookieEvents();
    const w = window as W;
    if (consent === "denied") {
      w.__dqTrack = [];
      return;
    }
    if (!loaded || isPrivate(pathname)) return;
    w.fbq?.("track", "PageView");
    w.gtag?.("event", "page_view", { page_location: location.origin + pathname, page_path: pathname, page_title: document.title });
    w.__dqFlush?.();
  }, [pathname, loaded, consent]);

  function choose(c: "granted" | "denied") {
    try {
      localStorage.setItem(CONSENT_KEY, c);
    } catch {}
    setConsent(c);
  }

  if (!cfg || consent !== null || isPrivate(pathname)) return null;
  return (
    <div role="dialog" aria-label="Cookie choice" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-md rounded-2xl border border-slate-200 bg-white/95 p-4 text-sm text-slate-600 shadow-xl shadow-slate-900/10 backdrop-blur sm:left-4 sm:right-auto sm:mx-0">
      <p>
        We&apos;d like to use cookies to see which of our ads bring people here. Nothing is sold, and the site works the same either way.{" "}
        <Link href="/privacy#cookies" className="font-medium text-brand-700 underline">Details</Link>
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => choose("denied")} className="rounded-lg px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100">
          No thanks
        </button>
        <button type="button" onClick={() => choose("granted")} className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700">
          Accept
        </button>
      </div>
    </div>
  );
}

/** "Change cookie choice" link for the privacy page. */
export function CookieChoiceReset() {
  return (
    <button
      type="button"
      className="font-medium text-brand-700 underline"
      onClick={() => {
        try {
          localStorage.removeItem(CONSENT_KEY);
        } catch {}
        location.reload();
      }}
    >
      Change your cookie choice
    </button>
  );
}
