import { store } from "@/lib/db/client";
import { loadFromSheet, saveToSheet, sheetsConfig } from "@/lib/db/sheets";

/**
 * Keeps the local JSON file and the Google Sheet in step:
 *  - at boot, an empty server restores from the sheet (Render's free plan starts every deploy empty);
 *  - after writes, the whole database is saved to the sheet (debounced, one save at a time);
 *  - on shutdown, any pending save is flushed.
 * If the boot restore fails, saving stays off so an empty server can never overwrite the sheet.
 */

const DEBOUNCE_MS = 3_000;
const MAX_WAIT_MS = 20_000;

type Status = { mode: "local" | "sheets"; ready: boolean; error?: string; lastSavedAt?: string; lastRestoredAt?: string };
type State = {
  status: Status;
  started: boolean;
  hooked: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  firstDirtyAt: number;
  dirty: boolean;
  saving: Promise<void> | null;
};
// Process-wide: Next loads this module separately for instrumentation and for route handlers.
const g = globalThis as unknown as { __deepchqSync?: State };
const state = (g.__deepchqSync ??= {
  status: { mode: "local", ready: true },
  started: false,
  hooked: false,
  timer: null,
  firstDirtyAt: 0,
  dirty: false,
  saving: null,
});

export function storageStatus(): Status {
  return { ...state.status };
}

function schedule() {
  if (!state.status.ready || state.status.mode !== "sheets") return;
  state.dirty = true;
  state.firstDirtyAt ||= Date.now();
  if (state.timer) clearTimeout(state.timer);
  const wait = Math.max(0, Math.min(DEBOUNCE_MS, state.firstDirtyAt + MAX_WAIT_MS - Date.now()));
  state.timer = setTimeout(() => void flush(), wait);
}

/** Saves now if anything changed since the last save. Safe to call repeatedly. */
export async function flush(): Promise<void> {
  if (state.timer) clearTimeout(state.timer);
  state.timer = null;
  while (state.saving) await state.saving;
  if (!state.dirty || state.status.mode !== "sheets" || !state.status.ready) return;
  state.dirty = false;
  state.firstDirtyAt = 0;
  state.saving = (async () => {
    try {
      state.status.lastSavedAt = await saveToSheet(store.snapshot());
      delete state.status.error;
    } catch (e) {
      state.status.error = (e as Error).message;
      console.error("[sheets] save failed, retrying in 30s:", (e as Error).message);
      state.dirty = true;
      state.timer = setTimeout(() => void flush(), 30_000);
    } finally {
      state.saving = null;
    }
  })();
  await state.saving;
}

export async function initStorage() {
  if (state.started) return;
  state.started = true;
  let cfg;
  try {
    cfg = sheetsConfig();
  } catch (e) {
    state.status = { mode: "sheets", ready: false, error: (e as Error).message };
    console.error("[sheets]", (e as Error).message);
    return;
  }
  if (!cfg) {
    console.info("[storage] local JSON file only (set GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON to back up to Google Sheets)");
    return;
  }
  state.status = { mode: "sheets", ready: false };
  store.onWrite(schedule);

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      if (store.isEmpty()) {
        const snap = await loadFromSheet();
        if (snap) {
          store.replace(snap);
          state.status.lastRestoredAt = snap.savedAt;
          const n = Object.values(snap.collections).reduce((a, r) => a + r.length, 0);
          console.info(`[sheets] restored ${n} records saved at ${snap.savedAt}`);
        } else console.info("[sheets] sheet is empty, starting fresh");
        state.status.ready = true;
      } else {
        // This server already has data (e.g. a persistent disk): it is the source of truth.
        state.status.ready = true;
        state.dirty = true;
        await flush();
      }
      delete state.status.error;
      return;
    } catch (e) {
      state.status.error = (e as Error).message;
      console.error(`[sheets] restore attempt ${attempt} failed:`, (e as Error).message);
      await new Promise((r) => setTimeout(r, attempt * 2_000));
    }
  }
  console.error("[sheets] could not restore; saving to the sheet is OFF until the next restart");
}

export function flushOnShutdown() {
  if (state.hooked) return;
  state.hooked = true;
  const stop = (signal: string) => {
    console.info(`[storage] ${signal}: saving before exit`);
    Promise.race([flush(), new Promise((r) => setTimeout(r, 15_000))]).finally(() => process.exit(0));
  };
  process.once("SIGTERM", () => stop("SIGTERM"));
  process.once("SIGINT", () => stop("SIGINT"));
}
