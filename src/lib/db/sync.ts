import { COLLECTIONS, store } from "@/lib/db/client";
import { closeMongo, fingerprint, loadFromMongo, mongoConfig, saveToMongo, type Saved } from "@/lib/db/mongo";

/**
 * Keeps the local JSON file and MongoDB in step:
 *  - at boot, an empty server restores from MongoDB (Render's free plan starts every deploy empty);
 *  - after writes, the records that changed are saved (debounced, one save at a time);
 *  - on shutdown, any pending save is flushed.
 * If the boot restore fails, saving stays off so an empty server can never overwrite MongoDB.
 */

const DEBOUNCE_MS = 1_500;
const MAX_WAIT_MS = 10_000;

type Status = { mode: "local" | "mongodb"; ready: boolean; error?: string; lastSavedAt?: string; lastRestoredAt?: string };
type State = {
  status: Status;
  started: boolean;
  hooked: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  firstDirtyAt: number;
  dirty: boolean;
  saving: Promise<void> | null;
  saved: Saved;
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
  saved: new Map(),
});

export function storageStatus(): Status {
  return { ...state.status };
}

function schedule() {
  if (!state.status.ready || state.status.mode !== "mongodb") return;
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
  if (!state.dirty || state.status.mode !== "mongodb" || !state.status.ready) return;
  state.dirty = false;
  state.firstDirtyAt = 0;
  state.saving = (async () => {
    try {
      const res = await saveToMongo(store.snapshot(), state.saved);
      state.saved = res.saved;
      state.status.lastSavedAt = new Date().toISOString();
      delete state.status.error;
    } catch (e) {
      state.status.error = (e as Error).message;
      console.error("[mongodb] save failed, retrying in 15s:", (e as Error).message);
      state.dirty = true;
      state.timer = setTimeout(() => void flush(), 15_000);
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
    cfg = mongoConfig();
  } catch (e) {
    state.status = { mode: "mongodb", ready: false, error: (e as Error).message };
    console.error("[mongodb]", (e as Error).message);
    return;
  }
  if (!cfg) {
    console.info("[storage] local JSON file only (set MONGODB_URI to keep data in MongoDB)");
    return;
  }
  state.status = { mode: "mongodb", ready: false };
  store.onWrite(schedule);

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      if (store.isEmpty()) {
        const snap = await loadFromMongo(COLLECTIONS);
        if (snap) {
          store.replace(snap);
          state.saved = fingerprint(store.snapshot());
          state.status.lastRestoredAt = new Date().toISOString();
          const n = Object.values(snap.collections).reduce((a, r) => a + r.length, 0);
          console.info(`[mongodb] restored ${n} records from database "${cfg.dbName}"`);
        } else console.info(`[mongodb] database "${cfg.dbName}" is empty, starting fresh`);
        state.status.ready = true;
      } else {
        // This server already has data (e.g. a persistent disk): it is the source of truth.
        state.status.ready = true;
        state.dirty = true;
        await flush();
        console.info(`[mongodb] uploaded existing local data to "${cfg.dbName}"`);
      }
      delete state.status.error;
      return;
    } catch (e) {
      state.status.error = (e as Error).message;
      console.error(`[mongodb] restore attempt ${attempt} failed:`, (e as Error).message);
      await new Promise((r) => setTimeout(r, attempt * 2_000));
    }
  }
  console.error("[mongodb] could not restore; saving to MongoDB is OFF until the next restart");
}

export function flushOnShutdown() {
  if (state.hooked) return;
  state.hooked = true;
  const stop = (signal: string) => {
    console.info(`[storage] ${signal}: saving before exit`);
    Promise.race([flush(), new Promise((r) => setTimeout(r, 15_000))])
      .then(() => closeMongo())
      .finally(() => process.exit(0));
  };
  process.once("SIGTERM", () => stop("SIGTERM"));
  process.once("SIGINT", () => stop("SIGINT"));
}
