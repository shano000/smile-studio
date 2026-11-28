// Server-only record storage for the WAYS store.
//
// Adapters, picked at startup:
//   1. Supabase (Postgres) — when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
//      Works on any host, including Lovable / Cloudflare. Table: supabase/migrations/0001_ways_store.sql
//   2. Local JSON file — default on a normal Node server / during development.
//      Path: WAYS_DATA_FILE or ./.data/ways-store.json
//   3. Memory — only when neither works. Marked not-ready so the site refuses new bookings
//      and orders instead of silently losing them.

export type Collection =
  | "config"
  | "services"
  | "products"
  | "bookings"
  | "orders"
  | "tickets"
  | "media"
  | "customers"
  | "activity";

export interface Store {
  kind: "supabase" | "file" | "memory";
  ready: boolean;
  get<T>(col: Collection, id: string): Promise<T | null>;
  list<T>(col: Collection): Promise<T[]>;
  put<T>(col: Collection, id: string, value: T): Promise<void>;
  del(col: Collection, id: string): Promise<void>;
}

export function env(name: string): string | undefined {
  const v = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name];
  return v && v.trim() ? v.trim() : undefined;
}

type Doc = Record<string, Record<string, unknown>>;

function memoryStore(ready: boolean): Store {
  const data: Doc = {};
  return {
    kind: "memory",
    ready,
    async get(col, id) {
      return (data[col]?.[id] as never) ?? null;
    },
    async list(col) {
      return Object.values(data[col] ?? {}) as never;
    },
    async put(col, id, value) {
      (data[col] ??= {})[id] = structuredClone(value) as unknown as Record<string, unknown>;
    },
    async del(col, id) {
      delete data[col]?.[id];
    },
  };
}

async function fileStore(): Promise<Store> {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const file = env("WAYS_DATA_FILE") ?? path.join(process.cwd(), ".data", "ways-store.json");
  await fs.mkdir(path.dirname(file), { recursive: true });

  let doc: Doc = {};
  try {
    doc = JSON.parse(await fs.readFile(file, "utf8")) as Doc;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }

  // Serialise writes and replace the file atomically so a crash never leaves half a file.
  let queue: Promise<void> = Promise.resolve();
  const flush = () => {
    queue = queue.then(async () => {
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(doc, null, 2), { mode: 0o600 });
      await fs.rename(tmp, file);
    });
    return queue;
  };
  await flush(); // proves the location is writable before we report ready

  return {
    kind: "file",
    ready: true,
    async get(col, id) {
      return (structuredClone(doc[col]?.[id]) as never) ?? null;
    },
    async list(col) {
      return structuredClone(Object.values(doc[col] ?? {})) as never;
    },
    async put(col, id, value) {
      (doc[col] ??= {})[id] = structuredClone(value) as unknown as Record<string, unknown>;
      await flush();
    },
    async del(col, id) {
      if (doc[col]) delete doc[col][id];
      await flush();
    },
  };
}

function supabaseStore(url: string, key: string): Store {
  const base = `${url.replace(/\/$/, "")}/rest/v1/ways_records`;
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  const q = (s: string) => encodeURIComponent(s);
  async function call(input: string, init?: RequestInit) {
    const res = await fetch(input, { ...init, headers: { ...headers, ...(init?.headers ?? {}) } });
    if (!res.ok) throw new Error(`Storage error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
  }
  return {
    kind: "supabase",
    ready: true,
    async get(col, id) {
      const res = await call(`${base}?collection=eq.${q(col)}&id=eq.${q(id)}&select=data`);
      const rows = (await res.json()) as { data: unknown }[];
      return (rows[0]?.data as never) ?? null;
    },
    async list(col) {
      const res = await call(`${base}?collection=eq.${q(col)}&select=data&order=updated_at.desc&limit=5000`);
      return ((await res.json()) as { data: unknown }[]).map((r) => r.data) as never;
    },
    async put(col, id, value) {
      await call(base, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ collection: col, id, data: value, updated_at: new Date().toISOString() }),
      });
    },
    async del(col, id) {
      await call(`${base}?collection=eq.${q(col)}&id=eq.${q(id)}`, { method: "DELETE" });
    },
  };
}

let storePromise: Promise<Store> | undefined;

export function getStore(): Promise<Store> {
  storePromise ??= (async () => {
    const forced = env("WAYS_STORAGE");
    if (forced === "memory") return memoryStore(true); // tests only
    const url = env("SUPABASE_URL");
    const key = env("SUPABASE_SERVICE_ROLE_KEY");
    if (url && key) return supabaseStore(url, key);
    try {
      return await fileStore();
    } catch (e) {
      console.error("[ways] No persistent storage available; submissions are disabled.", e);
      return memoryStore(false);
    }
  })();
  return storePromise;
}

export function newId(bytes = 16) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
export function newRef(prefix: string) {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return `${prefix}-${Array.from(a, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("")}`;
}
