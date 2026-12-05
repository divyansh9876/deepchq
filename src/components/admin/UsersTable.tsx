"use client";

import { useMemo, useState } from "react";
import type { AdminUserRow } from "@/lib/admin/stats";

type SortKey = "joined" | "lastActive" | "scanRuns" | "answers" | "brands";
const STATUS_TONE: Record<AdminUserRow["status"], string> = {
  paying: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  trial: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100",
  "trial ended": "bg-amber-50 text-amber-700 ring-amber-100",
  free: "bg-slate-50 text-slate-600 ring-slate-200",
};
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });

export function UsersTable({ rows }: { rows: AdminUserRow[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | AdminUserRow["status"]>("all");
  const [sort, setSort] = useState<SortKey>("joined");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => (status === "all" || r.status === status) && (!needle || r.email.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)))
      .sort((a, b) => (sort === "joined" || sort === "lastActive" ? b[sort].localeCompare(a[sort]) : b[sort] - a[sort]));
  }, [rows, q, status, sort]);

  function csv() {
    const head = ["email", "name", "plan", "status", "joined", "brands", "prompts", "scanRuns", "answers", "freeAudits", "lastActive"];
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
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or name" className="input h-9 w-56 text-sm" aria-label="Search users" />
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input h-9 w-auto text-sm" aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="paying">Paying</option>
          <option value="trial">On trial</option>
          <option value="trial ended">Trial ended</option>
          <option value="free">Free</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input h-9 w-auto text-sm" aria-label="Sort by">
          <option value="joined">Newest first</option>
          <option value="lastActive">Recently active</option>
          <option value="scanRuns">Most scans</option>
          <option value="answers">Most answers</option>
          <option value="brands">Most brands</option>
        </select>
        <button type="button" onClick={csv} className="btn-secondary h-9 text-sm">Export CSV</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2 font-semibold">User</th>
              <th className="px-4 py-2 font-semibold">Plan</th>
              <th className="px-4 py-2 font-semibold">Joined</th>
              <th className="px-4 py-2 text-right font-semibold">Brands</th>
              <th className="px-4 py-2 text-right font-semibold">Prompts</th>
              <th className="px-4 py-2 text-right font-semibold">Scans</th>
              <th className="px-4 py-2 text-right font-semibold">Answers</th>
              <th className="px-4 py-2 text-right font-semibold">Free audits</th>
              <th className="px-4 py-2 font-semibold">Last active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70">
                <td className="max-w-[16rem] px-4 py-2.5">
                  <p className="truncate font-medium text-slate-900">{r.email}</p>
                  <p className="truncate text-xs text-slate-500">{r.name}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span className="capitalize text-slate-700">{r.plan}</span>{" "}
                  <span className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS_TONE[r.status]}`}>{r.status}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(r.joined)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.brands}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.prompts}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">{r.scanRuns}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.answers}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.freeAudits}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(r.lastActive)}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-slate-400">No users match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
