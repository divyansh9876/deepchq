"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AI_ENGINES } from "@/lib/brand";

/**
 * Small looping illustrations that make the marketing pages feel alive.
 * Everything is SVG/CSS (no image files), animates only transform/opacity, pauses while
 * off-screen, and sits still for visitors who prefer reduced motion (see `.scene` in globals.css).
 * The un-animated state of every element is its "finished" look, so nothing is hidden when motion is off.
 */
export function SceneFrame({ children, className = "", label }: { children: ReactNode; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("is-paused", !e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} role="img" aria-label={label} className={`scene is-paused ${className}`}>
      {children}
    </div>
  );
}

const ENGINE_LETTERS: Record<string, string> = { chatgpt: "G", perplexity: "P", google_aio: "AI", gemini: "Ge", claude: "C", copilot: "Co" };

/** Six AI engines orbiting your brand, streaming answers into it. */
export function OrbitScene() {
  const c = 200;
  const ring = 150;
  return (
    <SceneFrame label="Six AI engines orbiting your brand, each sending answers that mention it" className="relative mx-auto aspect-square w-full max-w-[26rem]">
      <svg viewBox="0 0 400 400" className="h-full w-full overflow-visible" aria-hidden>
        <defs>
          <radialGradient id="orb-core" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="55%" stopColor="#6e4dff" />
            <stop offset="100%" stopColor="#c026d3" />
          </radialGradient>
          <radialGradient id="orb-glow">
            <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={c} cy={c} r="190" fill="url(#orb-glow)" />
        <circle cx={c} cy={c} r={ring} fill="none" stroke="#c4b5fd" strokeOpacity="0.55" strokeDasharray="2 7" strokeLinecap="round" />
        <circle cx={c} cy={c} r="92" fill="none" stroke="#f0abfc" strokeOpacity="0.5" strokeDasharray="1 6" strokeLinecap="round" className="sc-spin-rev" />

        <g className="sc-spin">
          {AI_ENGINES.map((e, i) => {
            const a = (i / AI_ENGINES.length) * Math.PI * 2 - Math.PI / 2;
            const x = c + Math.cos(a) * ring;
            const y = c + Math.sin(a) * ring;
            return (
              <g key={e.id}>
                <line x1={x} y1={y} x2={c} y2={c} stroke={e.color} strokeOpacity="0.18" strokeWidth="2" />
                <line x1={x} y1={y} x2={c} y2={c} stroke={e.color} strokeWidth="3" strokeLinecap="round" strokeDasharray="6 22" className="sc-flow" style={{ animationDelay: `${i * -0.35}s` }} />
                <g className="sc-counter" style={{ transformOrigin: `${x}px ${y}px` }}>
                  <circle cx={x} cy={y} r="25" fill="white" stroke={e.color} strokeWidth="2.5" />
                  <circle cx={x} cy={y} r="25" fill={e.color} fillOpacity="0.12" />
                  <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={e.color} fontFamily="inherit">
                    {ENGINE_LETTERS[e.id] ?? e.name[0]}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        <circle cx={c} cy={c} r="46" fill="#6e4dff" fillOpacity="0.25" className="sc-ripple" />
        <circle cx={c} cy={c} r="46" fill="#d946ef" fillOpacity="0.2" className="sc-ripple" style={{ animationDelay: "1.3s" }} />
        <circle cx={c} cy={c} r="44" fill="url(#orb-core)" className="sc-breathe" />
        <text x={c} y={c - 3} textAnchor="middle" fontSize="15" fontWeight="700" fill="white" fontFamily="inherit">Your</text>
        <text x={c} y={c + 15} textAnchor="middle" fontSize="15" fontWeight="700" fill="white" fontFamily="inherit">brand</text>
      </svg>

      {/* Corners clear of every engine node, so all three can show at once when motion is off. */}
      <span className="sc-pop absolute bottom-[2%] left-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-emerald-700 shadow-lg ring-1 ring-emerald-100 sm:text-xs">✓ Cited by Perplexity</span>
      <span className="sc-pop absolute bottom-[2%] right-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-brand-700 shadow-lg ring-1 ring-brand-100 sm:text-xs" style={{ animationDelay: "2.2s" }}>
        #1 in ChatGPT
      </span>
      <span className="sc-pop absolute right-0 top-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-amber-700 shadow-lg ring-1 ring-amber-100 sm:text-xs" style={{ animationDelay: "4.4s" }}>
        Rival named in Gemini
      </span>
    </SceneFrame>
  );
}

/** A site being read by AI crawlers: a scan line sweeps the page and checks pop in. */
export function CrawlScene({ className = "" }: { className?: string }) {
  const rows = [
    { w: "w-3/4", ok: true },
    { w: "w-1/2", ok: true },
    { w: "w-5/6", ok: false },
    { w: "w-2/3", ok: true },
  ];
  return (
    <SceneFrame label="AI crawlers reading a website while each check passes or flags an issue" className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-brand-900/5 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-rose-300" />
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        <span className="h-2 w-2 rounded-full bg-emerald-300" />
        <span className="ml-2 h-4 flex-1 rounded bg-slate-100 px-2 text-[10px] leading-4 text-slate-400">yourbrand.com</span>
      </div>
      <div className="relative space-y-3 p-4">
        <div className="h-3 w-1/3 rounded bg-slate-800/80" />
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className={`h-2.5 ${r.w} rounded bg-slate-200`} />
            <span
              className={`sc-check ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${r.ok ? "bg-emerald-500" : "bg-amber-400"}`}
              style={{ animationDelay: `${0.6 + i * 0.55}s` }}
            >
              {r.ok ? "✓" : "!"}
            </span>
          </div>
        ))}
        <div className="sc-scan pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-brand-400/25 to-transparent" />
      </div>
      <div className="flex gap-1.5 border-t border-slate-100 bg-slate-50/80 px-3 py-2">
        {["GPTBot", "PerplexityBot", "ClaudeBot"].map((b, i) => (
          <span key={b} className="sc-bot rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200" style={{ animationDelay: `${i * 0.4}s` }}>
            {b}
          </span>
        ))}
      </div>
    </SceneFrame>
  );
}

/** AI answers arriving one after another, with your brand highlighted in each. */
export function AnswerStreamScene({ className = "" }: { className?: string }) {
  const answers = [
    { eng: AI_ENGINES[0], text: ["Top picks are ", "Acme", ", Northwind and Globex."] },
    { eng: AI_ENGINES[1], text: ["Sources point to ", "Acme", " for fast setup."] },
    { eng: AI_ENGINES[4], text: ["I'd start with ", "Acme", " or Initech."] },
  ];
  return (
    <SceneFrame label="Answers from ChatGPT, Perplexity and Claude arriving, each mentioning the brand" className={`relative space-y-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-fuchsia-900/5 ${className}`}>
      <div className="ml-auto w-fit rounded-2xl rounded-br-md bg-slate-900 px-3 py-1.5 text-[11px] text-white">best CRM for a small agency?</div>
      {answers.map((a, i) => (
        <div key={a.eng.id} className="sc-msg flex items-start gap-2" style={{ animationDelay: `${0.4 + i * 1.1}s` }}>
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: a.eng.color }}>
            {ENGINE_LETTERS[a.eng.id]}
          </span>
          <p className="rounded-2xl rounded-tl-md bg-slate-50 px-3 py-1.5 text-[11px] leading-relaxed text-slate-700 ring-1 ring-slate-100">
            {a.text[0]}
            <mark className="sc-mark rounded bg-brand-100 px-0.5 font-semibold text-brand-900" style={{ animationDelay: `${0.9 + i * 1.1}s` }}>
              {a.text[1]}
            </mark>
            {a.text[2]}
          </p>
        </div>
      ))}
      <div className="flex items-center gap-1 pl-7">
        <span className="sc-dot h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="sc-dot h-1.5 w-1.5 rounded-full bg-slate-300" style={{ animationDelay: "0.15s" }} />
        <span className="sc-dot h-1.5 w-1.5 rounded-full bg-slate-300" style={{ animationDelay: "0.3s" }} />
      </div>
    </SceneFrame>
  );
}

/** Visibility climbing week over week. */
export function GrowthScene({ className = "" }: { className?: string }) {
  const pts = [
    [10, 112],
    [55, 100],
    [100, 104],
    [145, 82],
    [190, 70],
    [235, 52],
    [280, 30],
  ];
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <SceneFrame label="A visibility chart climbing week over week" className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-amber-900/5 ${className}`}>
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">AI visibility</p>
        <p className="sc-tag rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100">▲ +38%</p>
      </div>
      <svg viewBox="0 0 290 130" className="mt-2 w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="grow-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6e4dff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#6e4dff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="grow-line" x1="0" x2="1">
            <stop offset="0%" stopColor="#6e4dff" />
            <stop offset="100%" stopColor="#d946ef" />
          </linearGradient>
        </defs>
        {[30, 70, 110].map((y) => (
          <line key={y} x1="0" x2="290" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 5" />
        ))}
        <path d={`${d} L${last[0]},126 L10,126 Z`} fill="url(#grow-fill)" className="sc-fade" />
        <path d={d} fill="none" stroke="url(#grow-line)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="sc-draw" />
        <circle cx={last[0]} cy={last[1]} r="11" fill="#d946ef" fillOpacity="0.2" className="sc-ripple" />
        <circle cx={last[0]} cy={last[1]} r="5" fill="#d946ef" stroke="white" strokeWidth="2" />
      </svg>
      <div className="mt-2 flex h-8 items-end gap-1.5">
        {[30, 45, 38, 60, 72, 85, 100].map((h, i) => (
          <span key={i} className="sc-bar flex-1 origin-bottom rounded-t bg-gradient-to-t from-brand-200 to-fuchsia-200" style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
      <span className="sc-spark absolute right-6 top-10 text-amber-400" aria-hidden>✦</span>
      <span className="sc-spark absolute right-14 top-16 text-fuchsia-400" style={{ animationDelay: "1.1s" }} aria-hidden>✦</span>
    </SceneFrame>
  );
}

/** Little live cards that float around the hero demo on wide screens. */
export function HeroFloaters() {
  return (
    <SceneFrame label="Live updates: a new citation and a visibility gain" className="pointer-events-none absolute inset-0 hidden xl:block">
      <div className="sc-float absolute -top-10 left-6 flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 text-xs shadow-xl ring-1 ring-slate-200 backdrop-blur">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-white">✓</span>
        <span>
          <b className="block text-slate-900">New citation</b>
          <span className="text-slate-500">Perplexity linked your pricing page</span>
        </span>
      </div>
      <div className="sc-float absolute -bottom-12 right-2 flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 text-xs shadow-xl ring-1 ring-slate-200 backdrop-blur" style={{ animationDelay: "1.6s" }}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">▲</span>
        <span>
          <b className="block text-slate-900">Visibility +12%</b>
          <span className="text-slate-500">this week, across 6 engines</span>
        </span>
      </div>
    </SceneFrame>
  );
}
