// Business logic for the WAYS store — server only.
// Every price charged is recomputed here from stored pricing; the browser's numbers are never trusted.

import { getRequestIP } from "@tanstack/react-start/server";
import { DEFAULT_CATEGORIES, DEFAULT_CONTENT, DEFAULT_DASHBOARD, DEFAULT_PRICING, DEFAULT_PRODUCTS, DEFAULT_SERVICES, DEFAULT_SETTINGS } from "@/lib/shop/defaults";
import {
  estimateCustom,
  priceFor,
  activeVariants,
  type Activity,
  type CustomerRecord,
  type DashboardLayout,
  type MediaItem,
  type SiteContent,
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
import { PublicError } from "./errors";
import { log, recent } from "./activity";

export { PublicError };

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
    categories: saved.categories?.length ? saved.categories : DEFAULT_CATEGORIES,
  };
}

function mergeContent(saved: Partial<SiteContent> | null): SiteContent {
  const d = structuredClone(DEFAULT_CONTENT);
  if (!saved) return d;
  const home = { ...d.home, ...saved.home, hero: { ...d.home.hero, ...saved.home?.hero } };
  // Keep the owner's order, and add any built-in section introduced after they last saved.
  const sections = saved.home?.sections?.length ? [...saved.home.sections] : d.home.sections;
  for (const def of d.home.sections) if (!sections.some((x) => x.id === def.id)) sections.push(def);
  return {
    home: { ...home, sections },
    gallery: { ...d.gallery, ...saved.gallery },
    pages: { ...d.pages, ...saved.pages },
  };
}

export async function getContent() {
  const store = await ensureSeeded();
  return mergeContent(await store.get<SiteContent>("config", "content"));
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
  const [settings, content, pricing, services, products] = await Promise.all([
    getSettings(),
    getContent(),
    getPricing(),
    store.list<Service>("services"),
    store.list<Product>("products"),
  ]);
  return {
    settings,
    content,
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
  await log({ kind: "booking.created", actor: "customer", summary: `${booking.name} requested ${service.name} on ${booking.date} at ${booking.time}`, email: booking.email, ref: booking.ref });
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
  await log({ kind: "booking.cancelled", actor: "customer", summary: `${b.name} cancelled ${b.serviceName} (${b.date} ${b.time})`, email: b.email, ref: b.ref });
  await store.put("bookings", b.id, b);
  return publicBooking(b);
}

/* ---------------- orders ---------------- */

export type ContactInput = Order["contact"];

type Line = { product: Product; variantId?: string; qty: number };

/** Apply a stock change (negative = take) to products and their variants. Throws before writing if anything is short. */
async function changeStock(store: Awaited<ReturnType<typeof getStore>>, lines: { productId: string; variantId?: string; qty: number }[], sign: -1 | 1) {
  const touched = new Map<string, Product>();
  for (const l of lines) {
    const p = touched.get(l.productId) ?? (await store.get<Product>("products", l.productId));
    if (!p) continue;
    touched.set(p.id, p);
    if (l.variantId && p.variants?.length) {
      const v = p.variants.find((x) => x.id === l.variantId);
      if (!v || v.stock === null) continue;
      if (sign < 0 && v.stock < l.qty) throw new PublicError("out_of_stock");
      v.stock += sign * l.qty;
    } else if (p.stock !== null) {
      if (sign < 0 && p.stock < l.qty) throw new PublicError("out_of_stock");
      p.stock += sign * l.qty;
    }
  }
  for (const p of touched.values()) await store.put("products", p.id, { ...p, updatedAt: now() });
}

export async function createShopOrder(cart: { productId: string; variantId?: string; qty: number }[], contact: ContactInput, lang: Lang) {
  throttle("order");
  const store = await writableStore();
  const settings = await getSettings();
  if (!cart.length) throw new PublicError("empty_cart");

  const lines: Line[] = [];
  for (const c of cart) {
    const product = await store.get<Product>("products", c.productId);
    if (!product || !product.active) throw new PublicError("product_unavailable");
    if (activeVariants(product).length) {
      if (!c.variantId || !activeVariants(product).some((v) => v.id === c.variantId)) throw new PublicError("choose_option");
    }
    lines.push({ product, variantId: activeVariants(product).length ? c.variantId : undefined, qty: c.qty });
  }

  const pct = settings.payments.depositPercent;
  let subtotal = 0;
  let dueNow = 0;
  const items = lines.map(({ product, variantId, qty }) => {
    const { price, variant } = priceFor(product, variantId);
    const line = price * qty;
    subtotal += line;
    dueNow += product.kind === "made_to_order" ? Math.round((line * pct) / 100) : line;
    return {
      productId: product.id,
      variantId: variant?.id,
      name: product.name,
      variantName: variant?.name,
      sku: variant?.sku || product.sku || undefined,
      unitPrice: price,
      qty,
      kind: product.kind,
    };
  });

  await changeStock(store, items, -1);
  const t = now();
  const order: Order = {
    id: newId(),
    ref: newRef("WAYS"),
    source: "shop",
    items,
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
  await log({
    kind: "order.created",
    actor: "customer",
    summary: `${contact.name} placed ${order.ref} — ${items.map((i) => `${i.qty}× ${i.name}${i.variantName ? ` (${i.variantName})` : ""}`).join(", ")}`,
    email: contact.email,
    ref: order.ref,
    amount: subtotal,
  });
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
  await log({ kind: "order.created", actor: "customer", summary: `${contact.name} reserved a custom design (${order.ref})`, email: contact.email, ref: order.ref, amount: order.subtotal });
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
  await log({ kind: "order.paid", actor: sessionId ? "customer" : "owner", summary: `${order.ref} paid ${amount}`, email: order.contact.email, ref: order.ref, amount });
  return order;
}

/* ---------------- support tickets ---------------- */

export async function createTicket(input: { name: string; email: string; topic: string; orderRef: string; message: string }) {
  throttle("ticket", 8);
  const store = await writableStore();
  const t = now();
  const ticket: Ticket = { id: newId(), ref: newRef("SUP"), ...input, status: "open", ownerNote: "", createdAt: t, updatedAt: t };
  await store.put("tickets", ticket.id, ticket);
  await log({ kind: "ticket.created", actor: "customer", summary: `${ticket.name}: ${ticket.topic}`, email: ticket.email, ref: ticket.ref });
  return { ref: ticket.ref };
}

/* ---------------- owner (admin) operations ---------------- */

export async function adminDashboard() {
  const store = await ensureSeeded();
  const [bookings, orders, tickets, records, media, activity, layout] = await Promise.all([
    store.list<Booking>("bookings"),
    store.list<Order>("orders"),
    store.list<Ticket>("tickets"),
    store.list<CustomerRecord>("customers"),
    listMedia(),
    recent(),
    getDashboardLayout(),
  ]);
  const desc = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
  return {
    storage: { kind: store.kind, ready: store.ready },
    stripe: stripeConfigured(),
    bookings: bookings.sort(desc),
    orders: orders.sort(desc),
    tickets: tickets.sort(desc),
    customers: buildCustomers(orders, bookings, tickets, records),
    media,
    activity: activity as Activity[],
    layout,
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
  const before = b.status;
  Object.assign(b, patch, { updatedAt: now() });
  await store.put("bookings", b.id, b);
  await log({ kind: "booking.updated", actor: "owner", summary: `${b.ref} ${before !== b.status ? `${before} → ${b.status}` : "updated"}`, email: b.email, ref: b.ref });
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
  if (rest.status === "cancelled" && o.status !== "cancelled" && o.source === "shop") {
    await changeStock(store, o.items, 1);
  }
  const before = o.status;
  Object.assign(o, rest, { updatedAt: now() });
  await store.put("orders", o.id, o);
  await log({
    kind: "order.updated",
    actor: "owner",
    summary: `${o.ref} ${before !== o.status ? `${before} → ${o.status}` : markPaidAmount !== undefined ? `payment recorded (${markPaidAmount})` : "updated"}`,
    email: o.contact.email,
    ref: o.ref,
    amount: markPaidAmount,
  });
  return o;
}

export async function adminUpdateTicket(id: string, patch: { status?: TicketStatus; ownerNote?: string }) {
  const store = await ensureSeeded();
  const t = await store.get<Ticket>("tickets", id);
  if (!t) throw new PublicError("not_found");
  Object.assign(t, patch, { updatedAt: now() });
  await store.put("tickets", t.id, t);
  await log({ kind: "ticket.updated", actor: "owner", summary: `${t.ref} ${patch.status ?? "note updated"}`, email: t.email, ref: t.ref });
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
  const prev = p.id ? await store.get<Product>("products", p.id) : null;
  const t = now();
  const media = (p.media ?? []).filter((m) => m.src);
  const cover = media.find((m) => m.kind === "image")?.src ?? media[0]?.poster ?? p.image;
  const prd: Product = {
    ...p,
    id: p.id || `prd-${newId(5)}`,
    image: cover || "asset:hero-grillz",
    media,
    variants: (p.variants ?? []).map((v) => ({ ...v, id: v.id || `v-${newId(4)}` })),
    createdAt: prev?.createdAt ?? t,
    updatedAt: t,
  };
  await store.put("products", prd.id, prd);
  await log({ kind: "product.saved", actor: "owner", summary: `${prev ? "Updated" : "Created"} “${prd.name}”`, ref: prd.id });
  return prd;
}

export async function adminDeleteProduct(id: string) {
  const store = await ensureSeeded();
  const p = await store.get<Product>("products", id);
  await store.del("products", id);
  await log({ kind: "product.deleted", actor: "owner", summary: `Deleted “${p?.name ?? id}”`, ref: id });
}

export async function adminAdjustStock(input: { productId: string; variantId?: string; mode: "set" | "add"; value: number; reason: string }) {
  const store = await ensureSeeded();
  const p = await store.get<Product>("products", input.productId);
  if (!p) throw new PublicError("not_found");
  const target = input.variantId ? p.variants?.find((v) => v.id === input.variantId) : p;
  if (!target) throw new PublicError("not_found");
  const before = target.stock;
  const next = input.mode === "set" ? input.value : (before ?? 0) + input.value;
  target.stock = Math.max(0, Math.round(next));
  p.updatedAt = now();
  await store.put("products", p.id, p);
  const label = input.variantId ? `${p.name} (${(target as { name: string }).name})` : p.name;
  await log({
    kind: "inventory.adjusted",
    actor: "owner",
    summary: `${label}: ${before ?? "∞"} → ${target.stock}${input.reason ? ` — ${input.reason}` : ""}`,
    ref: p.id,
  });
  return p;
}

/** Switch a product (or variant) between tracked stock and unlimited / made to order. */
export async function adminSetTracking(productId: string, variantId: string | undefined, tracked: boolean) {
  const store = await ensureSeeded();
  const p = await store.get<Product>("products", productId);
  if (!p) throw new PublicError("not_found");
  const target = variantId ? p.variants?.find((v) => v.id === variantId) : p;
  if (!target) throw new PublicError("not_found");
  target.stock = tracked ? (target.stock ?? 0) : null;
  await store.put("products", p.id, { ...p, updatedAt: now() });
  return p;
}

export async function adminSavePricing(p: Pricing) {
  await (await ensureSeeded()).put("config", "pricing", p);
}

export async function adminSaveSettings(s: BusinessSettings) {
  await (await ensureSeeded()).put("config", "settings", s);
  await log({ kind: "settings.saved", actor: "owner", summary: "Business settings updated" });
}

export async function adminSaveContent(c: SiteContent) {
  await (await ensureSeeded()).put("config", "content", c);
  await log({ kind: "content.saved", actor: "owner", summary: "Page content updated" });
}

export async function getDashboardLayout(): Promise<DashboardLayout> {
  const saved = await (await ensureSeeded()).get<DashboardLayout>("config", "dashboard");
  if (!saved) return structuredClone(DEFAULT_DASHBOARD);
  const widgets = saved.widgets.filter((w) => DEFAULT_DASHBOARD.widgets.some((d) => d.id === w.id));
  for (const d of DEFAULT_DASHBOARD.widgets) if (!widgets.some((w) => w.id === d.id)) widgets.push({ ...d, enabled: false });
  return { range: saved.range ?? 30, widgets };
}

export async function adminSaveDashboard(l: DashboardLayout) {
  await (await ensureSeeded()).put("config", "dashboard", l);
}

/* ---------------- media library ---------------- */

export async function listMedia() {
  const store = await ensureSeeded();
  return (await store.list<MediaItem>("media")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function adminAddMediaLink(input: { src: string; kind: "image" | "video"; alt: string; folder: string; poster?: string }) {
  const store = await ensureSeeded();
  const t = now();
  const item: MediaItem = {
    id: newId(12),
    src: input.src,
    kind: input.kind,
    alt: input.alt,
    poster: input.poster || undefined,
    name: input.src.split("/").pop()?.split("?")[0]?.slice(0, 120) || "link",
    type: input.kind === "video" ? "video/link" : "image/link",
    size: 0,
    folder: input.folder || "general",
    createdAt: t,
  };
  await store.put("media", item.id, item);
  await log({ kind: "media.uploaded", actor: "owner", summary: `Added link ${item.name}` });
  return item;
}

export async function adminUpdateMedia(id: string, patch: { alt?: string; folder?: string; poster?: string }) {
  const store = await ensureSeeded();
  const m = await store.get<MediaItem>("media", id);
  if (!m) throw new PublicError("not_found");
  Object.assign(m, patch);
  await store.put("media", id, m);
  return m;
}

/* ---------------- customers ---------------- */

export type CustomerSummary = {
  id: string;
  email: string;
  name: string;
  phone: string;
  instagram: string;
  address: string;
  orders: number;
  bookings: number;
  tickets: number;
  spent: number; // money actually collected
  ordered: number; // value of non-cancelled orders
  firstSeen: string;
  lastSeen: string;
  record: CustomerRecord | null;
};

export const customerId = (email: string) => email.trim().toLowerCase();

export function buildCustomers(orders: Order[], bookings: Booking[], tickets: Ticket[], records: CustomerRecord[]) {
  const map = new Map<string, CustomerSummary>();
  const touch = (email: string, at: string, info: Partial<CustomerSummary>) => {
    const id = customerId(email);
    if (!id) return null;
    let c = map.get(id);
    if (!c) {
      c = { id, email: email.trim(), name: "", phone: "", instagram: "", address: "", orders: 0, bookings: 0, tickets: 0, spent: 0, ordered: 0, firstSeen: at, lastSeen: at, record: null };
      map.set(id, c);
    }
    if (at < c.firstSeen) c.firstSeen = at;
    if (at >= c.lastSeen) {
      c.lastSeen = at;
      // Most recent details win.
      for (const [k, v] of Object.entries(info)) if (v) (c as Record<string, unknown>)[k] = v;
    } else {
      for (const [k, v] of Object.entries(info)) if (v && !(c as Record<string, unknown>)[k]) (c as Record<string, unknown>)[k] = v;
    }
    return c;
  };
  for (const o of orders) {
    const c = touch(o.contact.email, o.createdAt, { name: o.contact.name, phone: o.contact.phone, instagram: o.contact.instagram, address: o.contact.address });
    if (!c) continue;
    c.orders++;
    c.spent += o.payment.paidAmount || 0;
    if (o.status !== "cancelled") c.ordered += o.subtotal;
  }
  for (const b of bookings) {
    const c = touch(b.email, b.createdAt, { name: b.name, phone: b.phone });
    if (c) c.bookings++;
  }
  for (const t of tickets) {
    const c = touch(t.email, t.createdAt, { name: t.name });
    if (c) c.tickets++;
  }
  for (const r of records) {
    const c = map.get(r.id);
    if (c) c.record = r;
  }
  return [...map.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

export async function adminSaveCustomer(input: { email: string; tags: string[]; note: string; vip: boolean }) {
  const store = await ensureSeeded();
  const id = customerId(input.email);
  const rec: CustomerRecord = { id, email: input.email.trim(), tags: [...new Set(input.tags.map((t) => t.trim()).filter(Boolean))], note: input.note, vip: input.vip, updatedAt: now() };
  await store.put("customers", id, rec);
  await log({ kind: "customer.updated", actor: "owner", summary: `Customer notes updated`, email: id });
  return rec;
}
