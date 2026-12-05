import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/admin";
import { adminStats } from "@/lib/admin/stats";
import { storageStatus } from "@/lib/db/sync";
import { AI_ENGINES } from "@/lib/brand";
import { formatUsd } from "@/lib/plans";
import { DailyBars } from "@/components/admin/DailyBars";
import { UsersTable } from "@/components/admin/UsersTable";
import { SetupChecklist } from "@/components/admin/SetupChecklist";

export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default async function AdminPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login?next=/admin");
  if (!isAdmin(me)) notFound();

  const s = adminStats();
  const t = s.totals;
  const storage = storageStatus();
  const engineName = (id: string) => AI_ENGINES.find((e) => e.id === id)?.name ?? id;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Admin</h1>
          <p className="text-sm text-slate-500">Everything across all accounts · updated {when(s.generatedAt)} (reload for fresh numbers)</p>
        </div>
        <p className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${storage.mode === "mongodb" && storage.ready ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-amber-50 text-amber-800 ring-amber-100"}`}>
          {storage.mode === "mongodb"
            ? storage.ready
              ? `● Saved to MongoDB${storage.lastSavedAt ? ` · last save ${when(storage.lastSavedAt)}` : ""}`
              : "▲ MongoDB not connected. Changes are NOT being saved"
            : "▲ Local file only. Data is lost on redeploy"}
        </p>
      </div>

      <SetupChecklist />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Users" value={t.users} sub={`+${t.usersToday} today · +${t.users7d} this week · +${t.users30d} in 30 days`} />
        <Stat label="Paying" value={t.paying} sub={`${t.trials} on trial · ${t.comped} free upgrades · est. ${formatUsd(t.mrrCents)}/mo`} />
        <Stat label="Scans run" value={t.scanRuns} sub={`${t.scanRuns7d} this week · ${t.answers} AI answers checked`} />
        <Stat label="Free audits (public tool)" value={t.freeAudits} sub={`${t.freeAudits7d} this week · ${t.freeAuditEmails} left an email`} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Free plan" value={s.plans.free} />
        <Stat label="Growth plan" value={s.plans.growth} />
        <Stat label="Agency plan" value={s.plans.agency} />
        <Stat label="Brands · prompts" value={`${t.brands} · ${t.prompts}`} sub={`${t.audits} site audits · ${t.leads} contact leads`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <DailyBars title="Sign-ups per day" points={s.signups} total={`${t.users} all time`} />
        <DailyBars title="Scans per day" points={s.scanRunsDaily} total={`${t.scanRuns} all time`} />
        <DailyBars title="Free audits per day" points={s.freeAuditsDaily} total={`${t.freeAudits} all time`} />
      </div>

      <UsersTable rows={s.users} meId={me.id} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 p-4 text-sm font-semibold text-slate-900">Answers by AI engine</h2>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-semibold">Engine</th>
                <th className="px-4 py-2 text-right font-semibold">Answers</th>
                <th className="px-4 py-2 text-right font-semibold">Brand mentioned</th>
                <th className="px-4 py-2 text-right font-semibold">From live API</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {s.engines.map((e) => (
                <tr key={e.engine}>
                  <td className="px-4 py-2">{engineName(e.engine)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{e.answers}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{Math.round((e.mentioned / e.answers) * 100)}%</td>
                  <td className="px-4 py-2 text-right tabular-nums">{Math.round((e.live / e.answers) * 100)}%</td>
                </tr>
              ))}
              {!s.engines.length && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No scans yet.</td></tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 p-4 text-sm font-semibold text-slate-900">Latest free audits</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {s.recentFreeAudits.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{a.domain}</span>
                <span className="truncate text-xs text-slate-500">{a.email ?? "no email"}</span>
                <span className="w-10 text-right tabular-nums text-slate-700">{a.score}</span>
                <span className="w-28 text-right text-xs text-slate-400">{when(a.at)}</span>
              </li>
            ))}
            {!s.recentFreeAudits.length && <li className="px-4 py-8 text-center text-slate-400">No free audits yet.</li>}
          </ul>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="border-b border-slate-100 p-4 text-sm font-semibold text-slate-900">Latest contact leads</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {s.recentLeads.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2">
              <span className="font-medium text-slate-800">{l.email}</span>
              <span className="text-slate-500">{[l.name, l.company].filter(Boolean).join(" · ")}</span>
              <span className="text-xs text-slate-400">{[l.plan, l.source].filter(Boolean).join(" · ")}</span>
              <span className="ml-auto text-xs text-slate-400">{when(l.at)}</span>
            </li>
          ))}
          {!s.recentLeads.length && <li className="px-4 py-8 text-center text-slate-400">No leads yet.</li>}
        </ul>
      </section>
    </main>
  );
}
