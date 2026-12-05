import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { CookieChoiceReset } from "@/components/Tracking";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "How Deepchq collects, uses and protects account, scan and audit data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-bold text-slate-900">Privacy policy</h1>
      <p className="mt-2 text-sm text-slate-400">Last updated December 5, 2026</p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600">
        <p>
          Deepchq (“we”) provides AI search visibility software. This policy explains what we collect when you use the
          product and marketing site.
        </p>
        <h2 className="text-lg font-semibold text-slate-900">Account data</h2>
        <p>
          When you register we store your name, email, and a hashed password. You can request deletion by emailing
          hello@deepchq.com.
        </p>
        <h2 className="text-lg font-semibold text-slate-900">Brand and scan data</h2>
        <p>
          Brand names, domains, competitors, prompts, audit results, and scan outputs live in your workspace so we can
          show reports. We do not sell this data. Simulated or live engine queries may include the prompt text you
          configure.
        </p>
        <h2 id="cookies" className="text-lg font-semibold text-slate-900">Cookies and ad measurement</h2>
        <p>
          We use a session cookie to keep you signed in. It is always on, because the app can&apos;t work without it.
        </p>
        <p>
          To learn which of our ads bring people to Deepchq, we may use the Meta Pixel and Google Ads / Google tag. These
          load only if you click <b>Accept</b> on the cookie notice, and never if your browser sends a Global Privacy Control
          signal. When allowed, they record page views and a few actions: running a free audit, creating an account,
          sending the contact form, and starting a paid plan (the plan and price). We do not send your email, name,
          brand data or form contents to Meta or Google, and we turn off Meta&apos;s automatic form and button tracking.
          These tags never load on admin pages or password reset pages.
        </p>
        <p>
          <CookieChoiceReset /> at any time. Meta and Google handle the data they receive under their own privacy
          policies.
        </p>
        <h2 className="text-lg font-semibold text-slate-900">Contact</h2>
        <p>Privacy questions: hello@deepchq.com</p>
      </div>
    </main>
  );
}
