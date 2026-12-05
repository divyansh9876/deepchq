import crypto from "crypto";

/**
 * Google Sheets as the durable copy of the JSON database.
 *
 * Layout (one spreadsheet, shared with the service account as Editor):
 *   _meta        A1 savedAt | B1 ISO time; then one row per collection: name | row count; then "meta" | JSON
 *   <collection> header row, then one row per record: id | createdAt | summary | parts | json part 1 | json part 2 …
 *
 * A record's JSON is split into parts because a cell holds at most 50,000 characters.
 * Row counts live in _meta and are written in the same request as the rows, so a restore
 * never reads leftover rows from an earlier, longer save.
 */

const API = process.env.SHEETS_API_BASE ?? "https://sheets.googleapis.com/v4/spreadsheets";
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const PART = 40_000;
const FIXED_COLS = 4; // id, createdAt, summary, parts
const META_TAB = "_meta";

type Creds = { client_email: string; private_key: string };
type Snapshot = { collections: Record<string, unknown[]>; meta: Record<string, unknown> };
type TabInfo = { sheetId: number; title: string; rows: number; cols: number };

export function sheetsConfig(): { sheetId: string; creds: Creds } | null {
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim();
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!sheetId || !raw) return null;
  const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const parsed = JSON.parse(json) as Partial<Creds>;
  if (!parsed.client_email || !parsed.private_key) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key");
  return { sheetId, creds: { client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, "\n") } };
}

let token: { value: string; exp: number } | null = null;

async function accessToken(creds: Creds) {
  if (token && token.exp - 60 > Date.now() / 1000) return token.value;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: creds.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(creds.private_key).toString("base64url");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, exp: now + body.expires_in };
  return token.value;
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const cfg = sheetsConfig();
  if (!cfg) throw new Error("Google Sheets storage is not configured");
  const res = await fetch(`${API}/${encodeURIComponent(cfg.sheetId)}${path}`, {
    method: init?.method ?? "GET",
    headers: { authorization: `Bearer ${await accessToken(cfg.creds)}`, "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Google Sheets ${init?.method ?? "GET"} ${path.split("?")[0]} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

async function tabs(): Promise<Map<string, TabInfo>> {
  const body = await call<{ sheets?: { properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[] }>(
    "?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))",
  );
  const out = new Map<string, TabInfo>();
  for (const s of body.sheets ?? []) {
    const p = s.properties;
    out.set(p.title, { sheetId: p.sheetId, title: p.title, rows: p.gridProperties?.rowCount ?? 0, cols: p.gridProperties?.columnCount ?? 0 });
  }
  return out;
}

const quote = (tab: string) => `'${tab.replace(/'/g, "''")}'`;

function colName(n: number) {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}

function summary(row: Record<string, unknown>) {
  for (const k of ["email", "name", "domain", "title", "text", "engine"]) {
    const v = row[k];
    if (typeof v === "string" && v) return v.slice(0, 200);
  }
  return "";
}

function toRow(record: unknown): string[] {
  const r = (record ?? {}) as Record<string, unknown>;
  const json = JSON.stringify(record);
  const parts: string[] = [];
  for (let i = 0; i < json.length; i += PART) parts.push(json.slice(i, i + PART));
  const created = r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt ?? "");
  return [String(r.id ?? ""), created, summary(r), String(parts.length), ...parts];
}

/** Writes the whole database to the spreadsheet. */
export async function saveToSheet(snap: Snapshot) {
  const existing = await tabs();
  const names = Object.keys(snap.collections);
  const rowsByTab = new Map(names.map((n) => [n, snap.collections[n].map(toRow)]));

  // Make sure every tab exists and is big enough (new tabs start at 1000×26).
  const structural: unknown[] = [];
  const grid = new Map<string, { rows: number; cols: number }>();
  for (const title of [META_TAB, ...names]) {
    const rows = title === META_TAB ? names.length + 3 : (rowsByTab.get(title)?.length ?? 0) + 1;
    const cols = title === META_TAB ? 2 : Math.max(FIXED_COLS + 1, ...(rowsByTab.get(title) ?? []).map((r) => r.length));
    const tab = existing.get(title);
    if (!tab) {
      const size = { rows: Math.max(rows + 100, 200), cols: Math.max(cols, 6) };
      grid.set(title, size);
      structural.push({ addSheet: { properties: { title, gridProperties: { rowCount: size.rows, columnCount: size.cols, frozenRowCount: title === META_TAB ? 0 : 1 } } } });
      continue;
    }
    const size = { rows: tab.rows, cols: tab.cols };
    if (tab.rows < rows) {
      structural.push({ appendDimension: { sheetId: tab.sheetId, dimension: "ROWS", length: rows - tab.rows + 100 } });
      size.rows = rows + 100;
    }
    if (tab.cols < cols) {
      structural.push({ appendDimension: { sheetId: tab.sheetId, dimension: "COLUMNS", length: cols - tab.cols } });
      size.cols = cols;
    }
    grid.set(title, size);
  }
  if (structural.length) await call(":batchUpdate", { method: "POST", body: { requests: structural } });

  const savedAt = new Date().toISOString();
  const data = [
    {
      range: `${quote(META_TAB)}!A1`,
      values: [["savedAt", savedAt], ...names.map((n) => [n, String(rowsByTab.get(n)!.length)]), ["meta", JSON.stringify(snap.meta)]],
    },
    ...names.map((n) => ({ range: `${quote(n)}!A1`, values: [["id", "createdAt", "summary", "parts", "data"], ...rowsByTab.get(n)!] })),
  ];
  await call("/values:batchUpdate", { method: "POST", body: { valueInputOption: "RAW", data } });

  // Tidy rows left over from a longer, earlier save. Restores ignore them anyway (row counts above).
  const ranges = names
    .filter((n) => rowsByTab.get(n)!.length + 2 <= grid.get(n)!.rows)
    .map((n) => `${quote(n)}!A${rowsByTab.get(n)!.length + 2}:${colName(grid.get(n)!.cols)}${grid.get(n)!.rows}`);
  if (ranges.length) await call("/values:batchClear", { method: "POST", body: { ranges } }).catch((e) => console.warn("[sheets] tidy failed", (e as Error).message));
  return savedAt;
}

/** Reads the database back. Returns null when the spreadsheet has never been saved to. */
export async function loadFromSheet(): Promise<(Snapshot & { savedAt: string }) | null> {
  const existing = await tabs();
  if (!existing.has(META_TAB)) return null;
  const metaRes = await call<{ values?: unknown[][] }>(`/values/${encodeURIComponent(`${quote(META_TAB)}!A1:B200`)}?valueRenderOption=UNFORMATTED_VALUE`);
  const metaRows = metaRes.values ?? [];
  if (metaRows[0]?.[0] !== "savedAt") return null;
  const savedAt = String(metaRows[0][1] ?? "");
  const counts = new Map<string, number>();
  let meta: Record<string, unknown> = {};
  for (const row of metaRows.slice(1)) {
    const key = String(row[0] ?? "");
    if (key === "meta") meta = JSON.parse(String(row[1] ?? "{}"));
    else if (key) counts.set(key, Number(row[1] ?? 0));
  }

  const names = [...counts.keys()].filter((n) => counts.get(n)! > 0 && existing.has(n));
  const collections: Record<string, unknown[]> = Object.fromEntries([...counts.keys()].map((n) => [n, []]));
  if (names.length) {
    const qs = names.map((n) => `ranges=${encodeURIComponent(`${quote(n)}!A2:${colName(existing.get(n)!.cols)}${counts.get(n)! + 1}`)}`).join("&");
    const res = await call<{ valueRanges?: { values?: unknown[][] }[] }>(`/values:batchGet?${qs}&valueRenderOption=UNFORMATTED_VALUE`);
    names.forEach((n, i) => {
      const rows = res.valueRanges?.[i]?.values ?? [];
      if (rows.length !== counts.get(n)) throw new Error(`Sheet tab "${n}" has ${rows.length} rows but _meta says ${counts.get(n)}`);
      collections[n] = rows.map((r, k) => {
        const parts = Number(r[3]);
        const json = r.slice(FIXED_COLS, FIXED_COLS + parts).map((c) => String(c ?? "")).join("");
        try {
          return JSON.parse(json);
        } catch {
          throw new Error(`Sheet tab "${n}" row ${k + 2} has unreadable data`);
        }
      });
    });
  }
  return { savedAt, collections, meta };
}
