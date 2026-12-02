// Customer access to their own booking / order pages — server only.
// When a customer creates a booking or order, their browser gets an HttpOnly cookie that
// proves ownership of that one record. Reading, cancelling or re-paying requires it (or the owner session).
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { env, getStore, newId } from "./storage";

const TTL_SECONDS = 180 * 24 * 60 * 60;
const enc = new TextEncoder();
let keyPromise: Promise<string> | null = null;

async function accessKey() {
  const fixed = env("WAYS_SESSION_SECRET");
  if (fixed) return `access::${fixed}`;
  keyPromise ??= (async () => {
    const store = await getStore();
    const doc = await store.get<{ key: string }>("config", "access-key");
    if (doc?.key) return doc.key;
    const key = newId(32);
    await store.put("config", "access-key", { key });
    return key;
  })().catch((e) => {
    keyPromise = null;
    throw e;
  });
  return keyPromise;
}

async function sign(kind: "booking" | "order", id: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(await accessKey()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(`${kind}:${id}`)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

const cookieName = (kind: "booking" | "order", id: string) => `ways_${kind[0]}_${id.replace(/[^a-zA-Z0-9]/g, "")}`;

export async function grantAccess(kind: "booking" | "order", id: string) {
  const secure = new URL(getRequest().url).protocol === "https:";
  setCookie(cookieName(kind, id), await sign(kind, id), { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: TTL_SECONDS });
}

export async function hasAccess(kind: "booking" | "order", id: string) {
  const raw = getCookie(cookieName(kind, id));
  if (!raw) return false;
  const expected = await sign(kind, id);
  if (raw.length !== expected.length) return false;
  let r = 0;
  for (let i = 0; i < raw.length; i++) r |= raw.charCodeAt(i) ^ expected.charCodeAt(i);
  return r === 0;
}
