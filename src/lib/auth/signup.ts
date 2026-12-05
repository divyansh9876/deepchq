import { button, esc, layout, notifyAdmin, sendEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { TRIAL_DAYS } from "@/lib/plans";

/** Welcome email to the new user and a heads-up to the admin. Fire and forget. */
export function welcomeNewUser(email: string, trial: boolean, via: "email" | "Google" = "email") {
  void sendEmail({
    to: email,
    subject: "Welcome to Deepchq: your first AI visibility report",
    html: layout(
      "Welcome to Deepchq",
      `<p style="color:#475569">Add your brand and we'll generate starter prompts, audit your site for AI crawlers, and run your first scan automatically.${
        trial ? ` Your ${TRIAL_DAYS}-day Growth trial is active, with all six engines included.` : ""
      }</p>${button(`${SITE_URL}/dashboard`, "Add your brand")}`,
    ),
  });
  void notifyAdmin("New signup", `<p>${esc(email)} signed up with ${via} (${trial ? "Growth trial" : "free"}).</p>`);
}
