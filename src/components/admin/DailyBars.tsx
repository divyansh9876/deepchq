import type { DayPoint } from "@/lib/admin/stats";

const fmt = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** 30 daily bars, one series. Hover (or focus) a day for its exact count. */
export function DailyBars({ title, points, total }: { title: string; points: DayPoint[]; total: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const sum = points.reduce((a, p) => a + p.value, 0);
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-900">{sum}</span> in 30 days · {total}
        </p>
      </div>
      <div className="relative mt-4 h-32" role="img" aria-label={`${title}: ${sum} in the last 30 days`}>
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
        {sum > 0 && <span className="pointer-events-none absolute -top-2 left-0 z-[1] bg-white pr-1 text-[10px] text-slate-400">{max}</span>}
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {points.map((p) => (
            <div key={p.day} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none">
              <div
                className={`w-full rounded-t-[4px] transition-colors ${p.value ? "bg-brand-500 group-hover:bg-brand-700 group-focus:bg-brand-700" : "bg-slate-100"}`}
                style={{ height: p.value ? `${Math.max(4, (p.value / max) * 100)}%` : "2px" }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block group-focus:block">
                {fmt(p.day)}: <b>{p.value}</b>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-slate-400">
        <span>{fmt(points[0].day)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}
