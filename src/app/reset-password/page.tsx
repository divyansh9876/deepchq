import { Suspense } from "react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { ResetPasswordForm } from "@/components/PasswordResetForms";
import { pageMetadata } from "@/lib/seo";

export const metadata = {
  ...pageMetadata({
    title: "Choose a new password",
    description: "Choose a new Deepchq password.",
    path: "/reset-password",
    noindex: true,
  }),
  // The URL carries the reset token; never leak it to other sites.
  referrer: "no-referrer" as const,
};

export default function Page() {
  return (
    <MarketingShell>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <Suspense fallback={<div className="card h-80 animate-pulse" />}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>
    </MarketingShell>
  );
}
