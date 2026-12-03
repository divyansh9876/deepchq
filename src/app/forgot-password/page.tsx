import { MarketingShell } from "@/components/marketing/MarketingShell";
import { ForgotPasswordForm } from "@/components/PasswordResetForms";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Reset your password",
  description: "Get a link to choose a new Deepchq password.",
  path: "/forgot-password",
  noindex: true,
});

export default function Page() {
  return (
    <MarketingShell>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <ForgotPasswordForm />
        </div>
      </div>
    </MarketingShell>
  );
}
