"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { TRIAL_DAYS } from "@/lib/plans";
import { track } from "@/lib/track";

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. Try again, or use your email.",
  google_expired: "That Google sign-in took too long or was opened in another tab. Please try again.",
  google_failed: "We couldn't sign you in with Google. Please try again, or use your email.",
  google_off: "Google sign-in isn't available right now. Please use your email.",
  google_busy: "Too many sign-in attempts. Wait a few minutes and try again.",
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function AuthForm({ mode, googleEnabled = false }: { mode: "login" | "register"; googleEnabled?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const plan = params.get("plan");
  const next = params.get("next");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(GOOGLE_ERRORS[params.get("error") ?? ""] ?? "");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "register" ? { ...form, plan: plan === "growth" || plan === "agency" ? plan : undefined } : { email: form.email, password: form.password }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Something went wrong");
      setBusy(false);
      return;
    }
    if (mode === "register") track("signup", { method: "email" });
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    router.push(mode === "register" && plan === "agency" ? "/settings?upgrade=agency" : (safeNext ?? "/dashboard"));
    router.refresh();
  }

  const reg = mode === "register";
  return (
    <div className="card shadow-lg shadow-brand-100/50">
      <h1 className="text-2xl font-bold text-slate-900">{reg ? "Create your free account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {reg
          ? plan === "growth"
            ? `Includes a ${TRIAL_DAYS}-day Growth trial with all 6 engines. No card needed.`
            : "Add your brand and we'll run your first AI visibility scan automatically."
          : "Log in to your brand reports."}
      </p>
      {googleEnabled && (
        <>
          <a
            href={`/api/auth/google?${new URLSearchParams({ ...(next ? { next } : {}), ...(reg && (plan === "growth" || plan === "agency") ? { plan } : {}) }).toString()}`}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
          >
            <GoogleIcon />
            {reg ? "Sign up with Google" : "Continue with Google"}
          </a>
          <div className="mt-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            or with email
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </>
      )}
      <form onSubmit={submit} className={`${googleEnabled ? "mt-5" : "mt-6"} space-y-3`}>
        {reg && (
          <label className="block text-sm font-medium text-slate-700">
            Name
            <input className="input mt-1" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
        )}
        <label className="block text-sm font-medium text-slate-700">
          {reg ? "Work email" : "Email"}
          <input className="input mt-1" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <div className="relative mt-1">
            <input
              className="input pr-16"
              type={show ? "text" : "password"}
              autoComplete={reg ? "new-password" : "current-password"}
              minLength={reg ? 8 : 1}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100">
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {reg && <span className="mt-1 block text-xs font-normal text-slate-400">At least 8 characters</span>}
        </label>
        {!reg && (
          <p className="-mt-1 text-right text-sm">
            <Link href="/forgot-password" className="font-medium text-brand-700 hover:underline">
              Forgot password?
            </Link>
          </p>
        )}
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">
          {busy ? "Please wait…" : reg ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        {reg ? (
          <>Already have an account? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></>
        ) : (
          <>No account? <Link href="/register" className="font-semibold text-brand-700 hover:underline">Start free</Link></>
        )}
      </p>
      {reg && (
        <p className="mt-3 text-center text-xs text-slate-400">
          By signing up you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      )}
    </div>
  );
}
