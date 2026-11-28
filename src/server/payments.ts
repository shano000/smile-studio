// Payment processing — server only.
//
// Card payments use Stripe Checkout (hosted payment page: card data never touches this app).
// Turn it on by setting STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET for the webhook).
// Without a key, orders are created as "awaiting payment" and the owner's manual
// payment instructions are shown; the owner marks them paid in /admin.

import { env } from "./storage";
import type { Order } from "@/lib/shop/types";

const API = "https://api.stripe.com/v1";

export function stripeConfigured() {
  return Boolean(env("STRIPE_SECRET_KEY"));
}

function form(data: Record<string, string | number>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(data)) p.append(k, String(v));
  return p;
}

async function stripe(path: string, init?: RequestInit) {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe is not configured");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
  });
  const body = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const msg = (body.error as { message?: string } | undefined)?.message ?? `HTTP ${res.status}`;
    throw new Error(`Stripe: ${msg}`);
  }
  return body;
}

export async function createCheckoutSession(order: Order, origin: string) {
  const cents = Math.round(order.amountDueNow * 100);
  const label =
    order.balanceLater > 0 ? `WAYS order ${order.ref} — deposit` : `WAYS order ${order.ref}`;
  const session = await stripe("/checkout/sessions", {
    method: "POST",
    body: form({
      mode: "payment",
      "line_items[0][quantity]": 1,
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": cents,
      "line_items[0][price_data][product_data][name]": label,
      customer_email: order.contact.email,
      client_reference_id: order.id,
      "metadata[order_id]": order.id,
      "metadata[order_ref]": order.ref,
      success_url: `${origin}/order/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/order/${order.id}?cancelled=1`,
    }),
  });
  return { id: String(session.id), url: String(session.url) };
}

/** Ask Stripe directly whether a session was paid — never trust the browser's redirect alone. */
export async function retrieveSession(sessionId: string) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) throw new Error("Bad session id");
  const s = await stripe(`/checkout/sessions/${sessionId}`);
  return {
    paid: s.payment_status === "paid",
    amount: Number(s.amount_total ?? 0) / 100,
    orderId: String((s.metadata as Record<string, string> | undefined)?.order_id ?? s.client_reference_id ?? ""),
  };
}

/** Verify a Stripe webhook signature (v1 scheme, 5-minute tolerance). */
export async function verifyWebhook(rawBody: string, header: string | null) {
  const secret = env("STRIPE_WEBHOOK_SECRET");
  if (!secret || !header) return null;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    }),
  ) as Record<string, string>;
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300 || !parts.v1) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`)));
  const hex = Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
  // Constant-time compare against every v1 signature in the header.
  const candidates = header
    .split(",")
    .filter((p) => p.trim().startsWith("v1="))
    .map((p) => p.trim().slice(3));
  const ok = candidates.some((c) => {
    if (c.length !== hex.length) return false;
    let r = 0;
    for (let i = 0; i < c.length; i++) r |= c.charCodeAt(i) ^ hex.charCodeAt(i);
    return r === 0;
  });
  return ok ? (JSON.parse(rawBody) as { type: string; data: { object: Record<string, unknown> } }) : null;
}
