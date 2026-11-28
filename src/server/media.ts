// Media uploads (product photos, videos, page images) — server only.
//
// Where the files live follows the record storage:
//   Supabase  → Storage bucket "ways-media" (public read). Created by supabase/migrations/0002_ways_media.sql
//   File      → <data folder>/media, served by /api/media/<file>
//   Memory    → uploads refused (nothing would survive a restart)
//
// Only raster images and common video formats are accepted. The type is checked from the file's
// first bytes, not trusted from the browser. SVG is refused on purpose (it can carry scripts).

import type { MediaItem } from "@/lib/shop/types";
import { env, getStore, newId } from "./storage";
import { PublicError } from "./errors";

export const BUCKET = "ways-media";
export const MAX_IMAGE = 15 * 1024 * 1024;
export const MAX_VIDEO = 50 * 1024 * 1024;

const TYPES: Record<string, { ext: string; kind: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/png": { ext: "png", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/gif": { ext: "gif", kind: "image" },
  "image/avif": { ext: "avif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
  "video/quicktime": { ext: "mov", kind: "video" },
};

export const EXT_TYPES: Record<string, string> = Object.fromEntries(Object.entries(TYPES).map(([t, v]) => [v.ext, t]));
export const FILE_NAME = /^[a-f0-9]{24}\.(jpg|png|webp|gif|avif|mp4|webm|mov)$/;

/** Work out the real type from the first bytes. Returns null for anything we don't accept. */
export function sniff(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "qt  ") return "video/quicktime";
    return "video/mp4"; // isom, mp41, mp42, M4V, iso5…
  }
  return null;
}

function supabase() {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return url && key ? { url: url.replace(/\/$/, ""), key } : null;
}

async function localDir() {
  const path = await import("node:path");
  const file = env("WAYS_DATA_FILE") ?? path.join(process.cwd(), ".data", "ways-store.json");
  return path.join(path.dirname(file), "media");
}

export async function mediaReady() {
  const store = await getStore();
  return store.ready && store.kind !== "memory";
}

export async function saveUpload(
  file: File,
  meta: { alt: string; folder: string; width?: number; height?: number },
): Promise<MediaItem> {
  const store = await getStore();
  if (!store.ready || store.kind === "memory") throw new PublicError("storage_unavailable");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes.subarray(0, 16));
  if (!type) throw new PublicError("unsupported_type");
  const info = TYPES[type];
  if (bytes.byteLength > (info.kind === "video" ? MAX_VIDEO : MAX_IMAGE)) throw new PublicError("too_large");

  const id = newId(12);
  const name = `${id}.${info.ext}`;
  let src: string;

  const sb = store.kind === "supabase" ? supabase() : null;
  if (sb) {
    const res = await fetch(`${sb.url}/storage/v1/object/${BUCKET}/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${sb.key}`, apikey: sb.key, "Content-Type": type, "Cache-Control": "31536000", "x-upsert": "false" },
      body: bytes,
    });
    if (!res.ok) throw new Error(`Upload failed ${res.status}: ${(await res.text()).slice(0, 200)}`);
    src = `${sb.url}/storage/v1/object/public/${BUCKET}/${name}`;
  } else {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = await localDir();
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), bytes, { mode: 0o644 });
    src = `/api/media/${name}`;
  }

  const item: MediaItem = {
    id,
    src,
    kind: info.kind,
    alt: meta.alt.slice(0, 300),
    name: (file.name || name).slice(0, 200),
    type,
    size: bytes.byteLength,
    width: meta.width,
    height: meta.height,
    folder: meta.folder.slice(0, 60) || "general",
    createdAt: new Date().toISOString(),
  };
  await store.put("media", id, item);
  return item;
}

/** Remove the stored file (if we host it) and its library record. */
export async function deleteMedia(id: string) {
  const store = await getStore();
  const item = await store.get<MediaItem>("media", id);
  if (!item) return null;
  const name = item.src.split("/").pop() ?? "";
  if (FILE_NAME.test(name)) {
    const sb = store.kind === "supabase" ? supabase() : null;
    if (sb && item.src.startsWith(sb.url)) {
      await fetch(`${sb.url}/storage/v1/object/${BUCKET}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${sb.key}`, apikey: sb.key, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [name] }),
      });
    } else if (item.src.startsWith("/api/media/")) {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      await fs.rm(path.join(await localDir(), name), { force: true });
    }
  }
  await store.del("media", id);
  return item;
}

/** Read a locally stored file (file adapter only), optionally a byte range for video seeking. */
export async function readLocal(name: string, range?: { start: number; end?: number }) {
  if (!FILE_NAME.test(name)) return null;
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const full = path.join(await localDir(), name);
  let fh;
  try {
    fh = await fs.open(full, "r");
  } catch {
    return null;
  }
  try {
    const { size } = await fh.stat();
    const start = range ? Math.min(range.start, size) : 0;
    const end = range ? Math.min(range.end ?? size - 1, size - 1) : size - 1;
    const len = Math.max(0, end - start + 1);
    const buf = new Uint8Array(len);
    await fh.read(buf, 0, len, start);
    return { body: buf, size, start, end, type: EXT_TYPES[name.split(".").pop()!] ?? "application/octet-stream" };
  } finally {
    await fh.close();
  }
}
