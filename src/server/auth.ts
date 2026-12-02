// Owner (admin) authentication — server only.
// One owner password from the WAYS_ADMIN_PASSWORD environment variable; never stored in code or data.
// Sessions are HMAC-signed, HttpOnly, SameSite=Strict cookies that expire after 12 hours.

import { deleteCookie, getCookie, getRequest, getRequestIP, setCookie } from "@tanstack/react-start/server";
import { env, getStore, newId } from "./storage";

const COOKIE = "ways_admin";
const TTL_SECONDS = 12 * 60 * 60;
const enc = new TextEncoder();

function secret() {
  const pw = env("WAYS_ADMIN_PASSWORD");
  if (!pw) return null;
  // Changing the password (or the optional secret) signs everyone out.
  return `${env("WAYS_SESSION_SECRET") ?? ""}::${pw}`;
}

async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function adminConfigured() {
  return Boolean(env("WAYS_ADMIN_PASSWORD"));
}

// Best-effort brute-force brake (per server instance).
const attempts = new Map<string, { n: number; until: number }>();

export async function login(password: string, email?: string) {
  const s = secret();
  if (!s) return { ok: false as const, error: "not_configured" };
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const now = Date.now();
  const a = attempts.get(ip);
  if (a && a.until > now) return { ok: false as const, error: "locked" };

  const expected = await hmac(s, "password-check");
  const given = await hmac(`${env("WAYS_SESSION_SECRET") ?? ""}::${password}`, "password-check");
  const ownerEmail = env("WAYS_ADMIN_EMAIL");
  const emailMatches = !ownerEmail || email?.trim().toLowerCase() === ownerEmail.toLowerCase();
  if (!safeEqual(expected, given) || !emailMatches) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(ip, { n, until: n >= 5 ? now + 10 * 60_000 : 0 });
    return { ok: false as const, error: "invalid" };
  }
  attempts.delete(ip);

  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  // Each sign-in gets a server-side session id so sign-out revokes copied cookies too.
  const sid = newId();
  const store = await getStore();
  const sessions = await activeSessions();
  for (const [k, e] of Object.entries(sessions)) if (e < now / 1000) delete sessions[k];
  sessions[sid] = exp;
  await store.put("config", SESSIONS_DOC, { sessions });
  const value = `${exp}.${sid}.${await hmac(s, `session:${exp}:${sid}`)}`;
  const secure = new URL(getRequest().url).protocol === "https:";
  setCookie(COOKIE, value, { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: TTL_SECONDS });
  return { ok: true as const };
}

const SESSIONS_DOC = "admin-sessions";

async function activeSessions(): Promise<Record<string, number>> {
  const store = await getStore();
  const doc = await store.get<{ sessions?: Record<string, number> }>("config", SESSIONS_DOC);
  return { ...(doc?.sessions ?? {}) };
}

export async function logout() {
  const raw = getCookie(COOKIE);
  deleteCookie(COOKIE, { path: "/" });
  const sid = raw?.split(".")[1];
  if (sid) {
    const sessions = await activeSessions();
    if (sid in sessions) {
      delete sessions[sid];
      await (await getStore()).put("config", SESSIONS_DOC, { sessions });
    }
  }
}

export async function isAdmin() {
  const s = secret();
  const raw = getCookie(COOKIE);
  if (!s || !raw) return false;
  const [expStr, sid, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!exp || !sid || !sig || exp < Date.now() / 1000) return false;
  if (!safeEqual(sig, await hmac(s, `session:${exp}:${sid}`))) return false;
  const sessions = await activeSessions();
  return (sessions[sid] ?? 0) === exp;
}

export async function requireAdmin() {
  if (!(await isAdmin())) {
    throw new Error("Not signed in");
  }
}
