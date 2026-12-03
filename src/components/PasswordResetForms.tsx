"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

async function post(url: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const d = await res?.json().catch(() => ({}));
  return d?.error ?? "Something went wrong. Please try again.";
}

const backToLogin = (
  <p className="mt-5 text-center text-sm text-slate-500">
    Remembered it? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link>
  </p>
);

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const err = await post("/api/auth/forgot", { email });
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="card shadow-lg shadow-brand-100/50">
        <h1 className="text-2xl font-bold text-slate-900">Check your email</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          If <span className="font-semibold text-slate-900">{email}</span> has a Deepchq account, a reset link is on its way. It works once and expires in 1 hour. Check spam if it isn&apos;t there in a few minutes.
        </p>
        <button type="button" onClick={() => setSent(false)} className="btn-secondary mt-6 w-full py-3">
          Use a different email
        </button>
        {backToLogin}
      </div>
    );
  }

  return (
    <div className="card shadow-lg shadow-brand-100/50">
      <h1 className="text-2xl font-bold text-slate-900">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-500">Enter the email you signed up with and we&apos;ll send you a link to choose a new password.</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input className="input mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">
          {busy ? "Please wait…" : "Send reset link"}
        </button>
      </form>
      {backToLogin}
    </div>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!token) {
    return (
      <div className="card shadow-lg shadow-brand-100/50">
        <h1 className="text-2xl font-bold text-slate-900">Link not valid</h1>
        <p className="mt-2 text-sm text-slate-600">This page needs the link from your reset email. Request a new one and open the link from that email.</p>
        <Link href="/forgot-password" className="btn-primary mt-6 w-full py-3">Request a new link</Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    const err = await post("/api/auth/reset", { token, password });
    if (err) {
      setError(err);
      setBusy(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="card shadow-lg shadow-brand-100/50">
      <h1 className="text-2xl font-bold text-slate-900">Choose a new password</h1>
      <p className="mt-1 text-sm text-slate-500">You&apos;ll be logged in as soon as it&apos;s saved.</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label className="block text-sm font-medium text-slate-700">
          New password
          <div className="relative mt-1">
            <input className="input pr-16" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100">
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <span className="mt-1 block text-xs font-normal text-slate-400">At least 8 characters</span>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Confirm new password
          <input className="input mt-1" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </label>
        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}{" "}
            {error.includes("Request a new one") && <Link href="/forgot-password" className="font-semibold underline">Request a new link</Link>}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </div>
  );
}
