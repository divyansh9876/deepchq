"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminUserRow } from "@/lib/admin/stats";
import { useApi, useToast } from "@/components/app/ui";

type SortKey = "joined" | "lastActive" | "scanRuns" | "answers" | "brands";
type Plan = AdminUserRow["plan"];
const PLANS: Plan[] = ["free", "growth", "agency"];
const STATUS_TONE: Record<AdminUserRow["status"], string> = {
  paying: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  trial: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100",
  "added by admin": "bg-brand-50 text-brand-700 ring-brand-100",
  "trial ended": "bg-amber-50 text-amber-700 ring-amber-100",
  free: "bg-slate-50 text-slate-600 ring-slate-200",
};
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });

/** Shows a "set your password" link once, with a copy button. */
function LinkBox({ email, link, emailed, onClose }: { email: string; link: string; emailed: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="border-b border-brand-100 bg-brand-50/60 px-4 py-3 text-sm">
      <p className="text-slate-700">
        {emailed ? (
          <>Invite emailed to <b>{email}</b>. You can also send them this link yourself:</>
        ) : (
          <>Send this link to <b>{email}</b> so they can set a password (email isn&apos;t set up, so it wasn&apos;t sent). It works for 7 days:</>
        )}
      </p>
      <div className="mt-2 flex gap-2">
        <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="input h-9 flex-1 font-mono text-xs" aria-label="Invite link" />
        <button
          type="button"
          className="btn-primary h-9 text-sm"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="btn-secondary h-9 text-sm" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function AddUser({ onAdded }: { onAdded: (email: string, link: string | null, emailed: boolean) => void }) {
  const api = useApi();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [plan, setPlan] = useState<Plan>("free");
  const [admin, setAdmin] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await api<{ inviteLink: string | null; emailed: boolean }>("/api/admin/users", {
      method: "POST",
      json: { email, name: name || undefined, plan, admin, password: password || undefined },
    });
    setBusy(false);
    if (!res) return;
    onAdded(email.trim().toLowerCase(), res.inviteLink, res.emailed);
    setEmail("");
    setName("");
    setPlan("free");
    setAdmin(false);
    setPassword("");
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border-b border-slate-100 bg-slate-50/70 p-4 md:grid-cols-[1.4fr_1fr_auto_auto_1fr_auto] md:items-end">
      <label className="text-xs font-medium text-slate-600">
        Email
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input mt-1 h-9 text-sm" placeholder="name@company.com" />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Name <span className="font-normal text-slate-400">(optional)</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 h-9 text-sm" />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Plan
        <select value={plan} onChange={(e) => setPlan(e.target.value as Plan)} className="input mt-1 block h-9 w-auto text-sm capitalize">
          {PLANS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="flex h-9 items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} className="h-4 w-4 accent-brand-600" />
        Admin
      </label>
      <label className="text-xs font-medium text-slate-600">
        Password <span className="font-normal text-slate-400">(blank = invite link)</span>
        <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-1 h-9 text-sm" autoComplete="new-password" />
      </label>
      <button type="submit" disabled={busy} className="btn-primary h-9 text-sm">
        {busy ? "Adding…" : "Add user"}
      </button>
    </form>
  );
}

export function UsersTable({ rows, meId }: { rows: AdminUserRow[]; meId: string }) {
  const api = useApi();
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "admins" | AdminUserRow["status"]>("all");
  const [sort, setSort] = useState<SortKey>("joined");
  const [adding, setAdding] = useState(false);
  const [link, setLink] = useState<{ email: string; link: string; emailed: boolean } | null>(null);
  const [busyId, setBusyId] = useState("");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => (status === "all" || (status === "admins" ? r.admin : r.status === status)) && (!needle || r.email.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)))
      .sort((a, b) => (sort === "joined" || sort === "lastActive" ? b[sort].localeCompare(a[sort]) : b[sort] - a[sort]));
  }, [rows, q, status, sort]);

  async function patch(r: AdminUserRow, json: Record<string, unknown>, done: string) {
    setBusyId(r.id);
    const res = await api<{ inviteLink: string | null }>(`/api/admin/users/${r.id}`, { method: "PATCH", json });
    setBusyId("");
    if (!res) return;
    if (res.inviteLink) setLink({ email: r.email, link: res.inviteLink, emailed: false });
    else toast(done);
    router.refresh();
  }

  async function remove(r: AdminUserRow) {
    if (!window.confirm(`Delete ${r.email}?\n\nThis permanently removes the account and all of its brands, prompts and scans. It can't be undone.`)) return;
    setBusyId(r.id);
    const res = await api(`/api/admin/users/${r.id}`, { method: "DELETE" });
    setBusyId("");
    if (!res) return;
    toast(`Deleted ${r.email}`);
    router.refresh();
  }

  function csv() {
    const head = ["email", "name", "plan", "status", "admin", "joined", "brands", "prompts", "scanRuns", "answers", "freeAudits", "lastActive"];
    const esc = (v: unknown) => {
      const s = String(v).replace(/^[=+\-@\t\r]/, "'$&");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const body = shown.map((r) => head.map((h) => esc(r[h as keyof AdminUserRow])).join(","));
    const url = URL.createObjectURL(new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `deepchq-users-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
        <h2 className="mr-auto text-sm font-semibold text-slate-900">
          Users <span className="font-normal text-slate-400">({shown.length}{shown.length !== rows.length ? ` of ${rows.length}` : ""})</span>
        </h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or name" className="input h-9 w-52 text-sm" aria-label="Search users" />
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input h-9 w-auto text-sm" aria-label="Filter by status">
          <option value="all">All users</option>
          <option value="paying">Paying</option>
          <option value="trial">On trial</option>
          <option value="added by admin">Added by admin</option>
          <option value="trial ended">Trial ended</option>
          <option value="free">Free</option>
          <option value="admins">Admins</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input h-9 w-auto text-sm" aria-label="Sort by">
          <option value="joined">Newest first</option>
          <option value="lastActive">Recently active</option>
          <option value="scanRuns">Most scans</option>
          <option value="answers">Most answers</option>
          <option value="brands">Most brands</option>
        </select>
        <button type="button" onClick={csv} className="btn-secondary h-9 text-sm">Export CSV</button>
        <button type="button" onClick={() => setAdding((v) => !v)} className="btn-primary h-9 text-sm" aria-expanded={adding}>
          {adding ? "Close" : "+ Add user"}
        </button>
      </div>
      {adding && (
        <AddUser
          onAdded={(email, l, emailed) => {
            if (l) setLink({ email, link: l, emailed });
            else toast(`Added ${email}`);
            router.refresh();
          }}
        />
      )}
      {link && <LinkBox {...link} onClose={() => setLink(null)} />}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2 font-semibold">User</th>
              <th className="px-4 py-2 font-semibold">Plan</th>
              <th className="px-4 py-2 font-semibold">Admin</th>
              <th className="px-4 py-2 font-semibold">Joined</th>
              <th className="px-4 py-2 text-right font-semibold">Brands</th>
              <th className="px-4 py-2 text-right font-semibold">Scans</th>
              <th className="px-4 py-2 text-right font-semibold">Answers</th>
              <th className="px-4 py-2 text-right font-semibold">Free audits</th>
              <th className="px-4 py-2 font-semibold">Last active</th>
              <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => {
              const busy = busyId === r.id;
              const locked = r.owner || r.id === meId;
              return (
                <tr key={r.id} className={`hover:bg-slate-50/70 ${busy ? "opacity-60" : ""}`}>
                  <td className="max-w-[15rem] px-4 py-2.5">
                    <p className="truncate font-medium text-slate-900">
                      {r.email}
                      {r.id === meId && <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>}
                    </p>
                    <p className="truncate text-xs text-slate-500">{r.name}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <select
                      value={r.plan}
                      disabled={busy || r.status === "paying"}
                      title={r.status === "paying" ? "Pays through Razorpay, so change it there" : "Change plan (no payment needed)"}
                      onChange={(e) => patch(r, { plan: e.target.value }, `${r.email} is now on ${e.target.value}`)}
                      className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-sm capitalize disabled:bg-slate-50"
                      aria-label={`Plan for ${r.email}`}
                    >
                      {PLANS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS_TONE[r.status]}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <label className="flex items-center gap-1.5 text-xs text-slate-600" title={r.owner ? "Owner, always an admin" : r.id === meId ? "You can't remove your own access" : ""}>
                      <input
                        type="checkbox"
                        checked={r.admin}
                        disabled={busy || locked}
                        onChange={(e) => patch(r, { admin: e.target.checked }, e.target.checked ? `${r.email} is now an admin` : `${r.email} is no longer an admin`)}
                        className="h-4 w-4 accent-brand-600"
                        aria-label={`Admin access for ${r.email}`}
                      />
                      {r.owner ? "owner" : r.admin ? "yes" : ""}
                    </label>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(r.joined)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.brands}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">{r.scanRuns}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.answers}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.freeAudits}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(r.lastActive)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <button type="button" disabled={busy} onClick={() => patch(r, { newLink: true }, "")} className="text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50" title="Create a 7-day link to set a new password">
                      Password link
                    </button>
                    {!locked && (
                      <button type="button" disabled={busy} onClick={() => remove(r)} className="ml-3 text-xs font-semibold text-rose-600 hover:underline disabled:opacity-50">
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-slate-400">No users match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
