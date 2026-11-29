// Owner (admin) authentication — server only.
// One owner password from the WAYS_ADMIN_PASSWORD environment variable; never stored in code or data.
// Sessions are HMAC-signed, HttpOnly, SameSite=Strict cookies that expire after 12 hours.

import { deleteCookie, getCookie, getRequest, getRequestIP, setCookie } from "@tanstack/react-start/server";
import { env } from "./storage";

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
  const value = `${exp}.${await hmac(s, `session:${exp}`)}`;
  const secure = new URL(getRequest().url).protocol === "https:";
  setCookie(COOKIE, value, { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: TTL_SECONDS });
  return { ok: true as const };
}

export function logout() {
  deleteCookie(COOKIE, { path: "/" });
}

export async function isAdmin() {
  const s = secret();
  const raw = getCookie(COOKIE);
  if (!s || !raw) return false;
  const [expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(s, `session:${exp}`));
}

export async function requireAdmin() {
  if (!(await isAdmin())) {
    throw new Error("Not signed in");
  }
}
