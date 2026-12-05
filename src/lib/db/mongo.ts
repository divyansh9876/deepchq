import crypto from "crypto";
import { MongoClient, type AnyBulkWriteOperation, type Document } from "mongodb";

/**
 * MongoDB as the durable copy of the database.
 *
 * Each collection maps 1:1 to a MongoDB collection, one document per record with
 * `_id` = the record's id, so the data is readable and queryable in Atlas. The app
 * still serves reads from its in-memory/JSON copy; this module only loads it at boot
 * and writes back the records that changed.
 */

type Snapshot = { collections: Record<string, unknown[]>; meta: Record<string, unknown> };
type Rec = Record<string, unknown> & { id?: unknown };

const META_COLLECTION = "_meta";
const g = globalThis as unknown as { __deepchqMongo?: Promise<MongoClient> };

export function mongoConfig(): { uri: string; dbName: string } | null {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://");
  return { uri, dbName: process.env.MONGODB_DB?.trim() || "deepchq" };
}

async function database() {
  const cfg = mongoConfig();
  if (!cfg) throw new Error("MongoDB storage is not configured");
  g.__deepchqMongo ??= new MongoClient(cfg.uri, { serverSelectionTimeoutMS: 15_000, appName: "deepchq" })
    .connect()
    .catch((e) => {
      delete g.__deepchqMongo;
      throw e;
    });
  return (await g.__deepchqMongo).db(cfg.dbName);
}

const hash = (r: unknown) => crypto.createHash("sha1").update(JSON.stringify(r)).digest("base64");

/** Fingerprints of what MongoDB holds, so a save only sends records that changed. */
export type Saved = Map<string, Map<string, string>>;

export function fingerprint(snap: Snapshot): Saved {
  const out: Saved = new Map();
  for (const [name, rows] of Object.entries(snap.collections)) {
    out.set(name, new Map((rows as Rec[]).map((r) => [String(r.id), hash(r)])));
  }
  out.set(META_COLLECTION, new Map([["meta", hash(snap.meta)]]));
  return out;
}

/** Upserts changed records and deletes removed ones. Returns the new fingerprints and the number of writes. */
export async function saveToMongo(snap: Snapshot, saved: Saved): Promise<{ saved: Saved; writes: number }> {
  const db = await database();
  const next = fingerprint(snap);
  let writes = 0;
  for (const [name, rows] of Object.entries(snap.collections)) {
    const before = saved.get(name) ?? new Map<string, string>();
    const after = next.get(name)!;
    const ops: AnyBulkWriteOperation<Document>[] = [];
    for (const r of rows as Rec[]) {
      const id = String(r.id);
      if (before.get(id) === after.get(id)) continue;
      ops.push({ replaceOne: { filter: { _id: id as unknown as Document["_id"] }, replacement: { ...r, _id: id }, upsert: true } });
    }
    for (const id of before.keys()) {
      if (!after.has(id)) ops.push({ deleteOne: { filter: { _id: id as unknown as Document["_id"] } } });
    }
    for (let i = 0; i < ops.length; i += 1000) await db.collection(name).bulkWrite(ops.slice(i, i + 1000), { ordered: false });
    writes += ops.length;
  }
  if (saved.get(META_COLLECTION)?.get("meta") !== next.get(META_COLLECTION)!.get("meta")) {
    await db.collection(META_COLLECTION).replaceOne(
      { _id: "meta" as unknown as Document["_id"] },
      { ...snap.meta, savedAt: new Date() },
      { upsert: true },
    );
    writes += 1;
  }
  return { saved: next, writes };
}

/** Reads every collection back. Returns null when this database has never been saved to. */
export async function loadFromMongo(names: readonly string[]): Promise<Snapshot | null> {
  const db = await database();
  const metaDoc = await db.collection(META_COLLECTION).findOne({ _id: "meta" as unknown as Document["_id"] });
  const collections: Record<string, unknown[]> = {};
  let total = 0;
  for (const name of names) {
    const docs = await db.collection(name).find({}).toArray();
    collections[name] = docs.map(({ _id, ...rest }) => ({ ...rest, id: rest.id ?? String(_id) }));
    total += docs.length;
  }
  if (!metaDoc && total === 0) return null;
  const meta: Record<string, unknown> = { ...(metaDoc ?? {}) };
  delete meta._id;
  delete meta.savedAt;
  return { collections, meta };
}

export async function closeMongo() {
  const p = g.__deepchqMongo;
  delete g.__deepchqMongo;
  if (p) await (await p).close().catch(() => {});
}
