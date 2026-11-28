// Business logic for the WAYS store — server only.
// Every price charged is recomputed here from stored pricing; the browser's numbers are never trusted.

import { getRequestIP } from "@tanstack/react-start/server";
import { DEFAULT_PRICING, DEFAULT_PRODUCTS, DEFAULT_SERVICES, DEFAULT_SETTINGS } from "@/lib/shop/defaults";
import {
  estimateCustom,
  type Booking,
  type BookingStatus,
  type BusinessSettings,
  type Catalog,
  type CustomDesign,
  type Lang,
  type Order,
  type OrderStatus,
  type Pricing,
  type Product,
  type Service,
  type Ticket,
  type TicketStatus,
} from "@/lib/shop/types";
import { getStore, newId, newRef } from "./storage";
import { bookingWindow } from "@/lib/shop/dates";
import { stripeConfigured } from "./payments";

export class PublicError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const now = () => new Date().toISOString();

/* ---------------- config + seeding ---------------- */

function mergeSettings(saved: Partial<BusinessSettings> | null): BusinessSettings {
  const d = DEFAULT_SETTINGS;
  if (!saved) return structuredClone(d);
  return {
    ...d,
    ...saved,
    about: { ...d.about, ...saved.about },
    contact: { ...d.contact, ...saved.contact },
    booking: { ...d.booking, ...saved.booking },
    payments: { ...d.payments, ...saved.payments },
    policies: { ...d.policies, ...saved.policies },
    support: { ...d.support, ...saved.support },
    hours: saved.hours?.length === 7 ? saved.hours : d.hours,
  };
}

async function ensureSeeded() {
  const store = await getStore();
  const meta = await store.get<{ seeded: boolean }>("config", "meta");
  if (meta?.seeded) return store;
  await store.put("config", "settings", DEFAULT_SETTINGS);
  await store.put("config", "pricing", DEFAULT_PRICING);
  for (const s of DEFAULT_SERVICES) await store.put("services", s.id, s);
  for (const p of DEFAULT_PRODUCTS) await store.put("products", p.id, p);
  await store.put("config", "meta", { seeded: true, at: now() });
  return store;
}

export async function getSettings() {
  const store = await ensureSeeded();
  return mergeSettings(await store.get<BusinessSettings>("config", "settings"));
}

export async function getPricing(): Promise<Pricing> {
  const store = await ensureSeeded();
  const saved = await store.get<Pricing>("config", "pricing");
  return {
    materials: { ...DEFAULT_PRICING.materials, ...saved?.materials },
    finishes: { ...DEFAULT_PRICING.finishes, ...saved?.finishes },
    impressionKitFee: saved?.impressionKitFee ?? DEFAULT_PRICING.impressionKitFee,
  };
}

const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;

export async function getCatalog(includeInactive = false): Promise<Catalog> {
  const store = await ensureSeeded();
  const [settings, pricing, services, products] = await Promise.all([
    getSettings(),
    getPricing(),
    store.list<Service>("services"),
    store.list<Product>("products"),
  ]);
  return {
    settings,
    pricing,
    services: services.filter((s) => includeInactive || s.active).sort(bySort),
    products: products.filter((p) => includeInactive || p.active).sort(bySort),
    onlinePayments: stripeConfigured() && settings.payments.acceptOnline,
    storageReady: store.ready,
  };
}

/* ---------------- abuse brake for public forms ---------------- */

const hits = new Map<string, number[]>();
function throttle(bucket: string, limit = 12, windowMs = 60 * 60_000) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const key = `${bucket}:${ip}`;
  const t = Date.now();
  const list = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
  if (list.length >= limit) throw new PublicError("too_many_requests");
  list.push(t);
  hits.set(key, list);
}

async function writableStore() {
  const store = await ensureSeeded();
  if (!store.ready) throw new PublicError("storage_unavailable");
  return store;
}

/* ---------------- bookings ---------------- */

function openSlots(settings: BusinessSettings, date: string) {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  const h = settings.hours.find((x) => x.day === dow);
  if (!h || h.closed) return [];
  return settings.booking.slotTimes.filter((t) => t >= h.open && t < h.close).sort();
}

export async function getAvailability(date: string) {
  const settings = await getSettings();
  const { min, max } = bookingWindow(settings);
  if (date < min || date > max) return { date, slots: [] as string[], taken: [] as string[], min, max };
  const store = await ensureSeeded();
  const taken = (await store.list<Booking>("bookings"))
    .filter((b) => b.date === date && (b.status === "pending" || b.status === "confirmed"))
    .map((b) => b.time);
  return { date, slots: openSlots(settings, date), taken, min, max };
}

export type BookingInput = {
  serviceId: string;
  name: string;
  email: string;
  phone: string;
  mode: "in-person" | "virtual";
  date: string;
  time: string;
  notes: string;
  lang: Lang;
};

export async function createBooking(input: BookingInput) {
  throttle("booking");
  const store = await writableStore();
  const settings = await getSettings();
  const service = await store.get<Service>("services", input.serviceId);
  if (!service || !service.active || !service.bookable) throw new PublicError("service_unavailable");
  if (service.mode !== "both" && service.mode !== input.mode) throw new PublicError("mode_unavailable");

  const avail = await getAvailability(input.date);
  if (!avail.slots.includes(input.time)) throw new PublicError("slot_unavailable");
  if (avail.taken.includes(input.time)) throw new PublicError("slot_taken");

  const t = now();
  const booking: Booking = {
    id: newId(),
    ref: newRef("BK"),
    serviceId: service.id,
    serviceName: service.name,
    name: input.name,
    email: input.email,
    phone: input.phone,
    mode: input.mode,
    date: input.date,
    time: input.time,
    notes: input.notes,
    status: "pending",
    ownerNote: "",
    customerMessage: "",
    lang: input.lang,
    createdAt: t,
    updatedAt: t,
  };
  await store.put("bookings", booking.id, booking);
  return { id: booking.id, ref: booking.ref };
}

export function publicBooking(b: Booking) {
  const { ownerNote: _private, ...rest } = b;
  return rest;
}

export async function getBooking(id: string) {
  const store = await ensureSeeded();
  return store.get<Booking>("bookings", id);
}

export async function cancelBookingByCustomer(id: string) {
  const store = await writableStore();
  const b = await store.get<Booking>("bookings", id);
  if (!b) throw new PublicError("not_found");
  if (b.status !== "pending" && b.status !== "confirmed") throw new PublicError("cannot_cancel");
  b.status = "cancelled";
  b.updatedAt = now();
  await store.put("bookings", b.id, b);
  return publicBooking(b);
}

/* ---------------- orders ---------------- */

export type ContactInput = Order["contact"];

async function reserveStock(store: Awaited<ReturnType<typeof getStore>>, items: { product: Product; qty: number }[]) {
  for (const { product, qty } of items) {
    if (product.stock === null) continue;
    if (product.stock < qty) throw new PublicError("out_of_stock");
  }
  for (const { product, qty } of items) {
    if (product.stock === null) continue;
    await store.put("products", product.id, { ...product, stock: product.stock - qty });
  }
}

export async function createShopOrder(cart: { productId: string; qty: number }[], contact: ContactInput, lang: Lang) {
  throttle("order");
  const store = await writableStore();
  const settings = await getSettings();
  if (!cart.length) throw new PublicError("empty_cart");

  const lines: { product: Product; qty: number }[] = [];
  for (const c of cart) {
    const product = await store.get<Product>("products", c.productId);
    if (!product || !product.active) throw new PublicError("product_unavailable");
    lines.push({ product, qty: c.qty });
  }

  const pct = settings.payments.depositPercent;
  let subtotal = 0;
  let dueNow = 0;
  for (const { product, qty } of lines) {
    const line = product.price * qty;
    subtotal += line;
    dueNow += product.kind === "made_to_order" ? Math.round((line * pct) / 100) : line;
  }

  await reserveStock(store, lines);
  const t = now();
  const order: Order = {
    id: newId(),
    ref: newRef("WAYS"),
    source: "shop",
    items: lines.map(({ product, qty }) => ({
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      qty,
      kind: product.kind,
    })),
    subtotal,
    amountDueNow: dueNow,
    balanceLater: subtotal - dueNow,
    contact,
    status: "awaiting_payment",
    payment: { provider: stripeConfigured() && settings.payments.acceptOnline ? "stripe" : "manual", paidAmount: 0 },
    tracking: "",
    ownerNote: "",
    customerMessage: "",
    lang,
    createdAt: t,
    updatedAt: t,
  };
  await store.put("orders", order.id, order);
  return order;
}

export async function createCustomOrder(design: CustomDesign, contact: ContactInput, lang: Lang) {
  throttle("order");
  const store = await writableStore();
  const settings = await getSettings();
  const pricing = await getPricing();
  const est = estimateCustom(pricing, design, settings.payments.depositPercent);
  if (!est) throw new PublicError("design_incomplete");
  const t = now();
  const order: Order = {
    id: newId(),
    ref: newRef("WAYS"),
    source: "custom",
    items: [
      {
        productId: "custom",
        name: `Custom grillz — ${pricing.materials[design.material!].name}`,
        unitPrice: est.subtotal,
        qty: 1,
        kind: "made_to_order",
      },
    ],
    custom: design,
    subtotal: est.subtotal,
    amountDueNow: est.deposit,
    balanceLater: est.remaining,
    contact,
    status: "awaiting_payment",
    payment: { provider: stripeConfigured() && settings.payments.acceptOnline ? "stripe" : "manual", paidAmount: 0 },
    tracking: "",
    ownerNote: "",
    customerMessage: "",
    lang,
    createdAt: t,
    updatedAt: t,
  };
  await store.put("orders", order.id, order);
  return order;
}

export function publicOrder(o: Order) {
  const { ownerNote: _private, ...rest } = o;
  return rest;
}

export async function getOrder(id: string) {
  const store = await ensureSeeded();
  return store.get<Order>("orders", id);
}

export async function saveOrder(order: Order) {
  const store = await ensureSeeded();
  order.updatedAt = now();
  await store.put("orders", order.id, order);
}

/** Record a verified payment. Idempotent: replays of the same session do nothing. */
export async function markOrderPaid(orderId: string, amount: number, sessionId?: string) {
  const order = await getOrder(orderId);
  if (!order) return null;
  if (sessionId && order.payment.sessionId === sessionId && order.payment.paidAt) return order;
  if (order.status !== "awaiting_payment") return order;
  order.payment = {
    ...order.payment,
    provider: sessionId ? "stripe" : order.payment.provider,
    sessionId: sessionId ?? order.payment.sessionId,
    paidAmount: amount,
    paidAt: now(),
  };
  order.status = order.balanceLater > 0 ? "deposit_paid" : "paid";
  await saveOrder(order);
  return order;
}

/* ---------------- support tickets ---------------- */

export async function createTicket(input: { name: string; email: string; topic: string; orderRef: string; message: string }) {
  throttle("ticket", 8);
  const store = await writableStore();
  const t = now();
  const ticket: Ticket = { id: newId(), ref: newRef("SUP"), ...input, status: "open", ownerNote: "", createdAt: t, updatedAt: t };
  await store.put("tickets", ticket.id, ticket);
  return { ref: ticket.ref };
}

/* ---------------- owner (admin) operations ---------------- */

export async function adminDashboard() {
  const store = await ensureSeeded();
  const [bookings, orders, tickets] = await Promise.all([
    store.list<Booking>("bookings"),
    store.list<Order>("orders"),
    store.list<Ticket>("tickets"),
  ]);
  const desc = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
  return {
    storage: { kind: store.kind, ready: store.ready },
    stripe: stripeConfigured(),
    bookings: bookings.sort(desc),
    orders: orders.sort(desc),
    tickets: tickets.sort(desc),
  };
}

export async function adminUpdateBooking(id: string, patch: { status?: BookingStatus; ownerNote?: string; customerMessage?: string; date?: string; time?: string }) {
  const store = await ensureSeeded();
  const b = await store.get<Booking>("bookings", id);
  if (!b) throw new PublicError("not_found");
  if ((patch.date && patch.date !== b.date) || (patch.time && patch.time !== b.time)) {
    const date = patch.date ?? b.date;
    const time = patch.time ?? b.time;
    const clash = (await store.list<Booking>("bookings")).some(
      (x) => x.id !== b.id && x.date === date && x.time === time && (x.status === "pending" || x.status === "confirmed"),
    );
    if (clash) throw new PublicError("slot_taken");
  }
  Object.assign(b, patch, { updatedAt: now() });
  await store.put("bookings", b.id, b);
  return b;
}

export async function adminUpdateOrder(id: string, patch: { status?: OrderStatus; ownerNote?: string; customerMessage?: string; tracking?: string; markPaidAmount?: number }) {
  const store = await ensureSeeded();
  const o = await store.get<Order>("orders", id);
  if (!o) throw new PublicError("not_found");
  const { markPaidAmount, ...rest } = patch;
  if (markPaidAmount !== undefined) {
    o.payment = { ...o.payment, paidAmount: markPaidAmount, paidAt: now() };
  }
  // Put reserved stock back when an unpaid order is cancelled.
  if (rest.status === "cancelled" && o.status !== "cancelled") {
    for (const it of o.items) {
      const p = await store.get<Product>("products", it.productId);
      if (p && p.stock !== null) await store.put("products", p.id, { ...p, stock: p.stock + it.qty });
    }
  }
  Object.assign(o, rest, { updatedAt: now() });
  await store.put("orders", o.id, o);
  return o;
}

export async function adminUpdateTicket(id: string, patch: { status?: TicketStatus; ownerNote?: string }) {
  const store = await ensureSeeded();
  const t = await store.get<Ticket>("tickets", id);
  if (!t) throw new PublicError("not_found");
  Object.assign(t, patch, { updatedAt: now() });
  await store.put("tickets", t.id, t);
  return t;
}

export async function adminSaveService(s: Service) {
  const store = await ensureSeeded();
  const svc = { ...s, id: s.id || `svc-${newId(5)}` };
  await store.put("services", svc.id, svc);
  return svc;
}

export async function adminDeleteService(id: string) {
  await (await ensureSeeded()).del("services", id);
}

export async function adminSaveProduct(p: Product) {
  const store = await ensureSeeded();
  const prd = { ...p, id: p.id || `prd-${newId(5)}` };
  await store.put("products", prd.id, prd);
  return prd;
}

export async function adminDeleteProduct(id: string) {
  await (await ensureSeeded()).del("products", id);
}

export async function adminSavePricing(p: Pricing) {
  await (await ensureSeeded()).put("config", "pricing", p);
}

export async function adminSaveSettings(s: BusinessSettings) {
  await (await ensureSeeded()).put("config", "settings", s);
}
