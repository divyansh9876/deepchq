import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { storageStatus } from "@/lib/db/sync";

export const dynamic = "force-dynamic";

export function GET() {
  const storage = storageStatus();
  try {
    db.health();
    // A failed restore keeps the new deploy unhealthy, so Render leaves the old one serving.
    if (!storage.ready) return NextResponse.json({ ok: false, storage: storage.mode, error: "storage restore failed" }, { status: 503 });
    return NextResponse.json({ ok: true, lastCronAt: db.meta.get().lastCronAt ?? null, storage: storage.mode, lastSavedAt: storage.lastSavedAt ?? null });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 503 });
  }
}
