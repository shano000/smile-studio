// Server functions for the WAYS store. Called from the browser like normal functions;
// the handlers run only on the server. Every input is validated with zod.

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import * as shop from "@/server/shop";
import * as auth from "@/server/auth";
import * as payments from "@/server/payments";
import type { BusinessSettings, Pricing, Product, Service } from "./types";
import { BOOKING_STATUSES, ORDER_STATUSES } from "./types";

type Fail = { ok: false; error: string };
const fail = (e: unknown): Fail => {
  if (e instanceof shop.PublicError) return { ok: false, error: e.code };
  console.error("[ways]", e);
  return { ok: false, error: "server_error" };
};

const lang = z.enum(["en", "es", "ht"]).default("en");
const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hhmm = z.string().regex(/^\d{2}:\d{2}$/);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

const contactSchema = z.object({
  name: required(120),
  email: z.string().trim().email().max(200),
  phone: text(40),
  address: text(400),
  instagram: text(60),
  notes: text(2000),
});

/* ---------------- public ---------------- */

export const fetchCatalog = createServerFn({ method: "GET" }).handler(async () => shop.getCatalog());

export const fetchAvailability = createServerFn({ method: "GET" })
  .validator(z.object({ date: ymd }))
  .handler(async ({ data }) => shop.getAvailability(data.date));

export const submitBooking = createServerFn({ method: "POST" })
  .validator(
    z.object({
      serviceId: id,
      name: required(120),
      email: z.string().trim().email().max(200),
      phone: text(40),
      mode: z.enum(["in-person", "virtual"]),
      date: ymd,
      time: hhmm,
      notes: text(2000),
      lang,
      website: z.string().max(0).optional(), // honeypot: real people leave it empty
    }),
  )
  .handler(async ({ data }) => {
    try {
      const { website: _hp, ...input } = data;
      return { ok: true as const, ...(await shop.createBooking(input)) };
    } catch (e) {
      return fail(e);
    }
  });

export const fetchBooking = createServerFn({ method: "GET" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    const b = await shop.getBooking(data.id);
    return b ? shop.publicBooking(b) : null;
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, booking: await shop.cancelBookingByCustomer(data.id) };
    } catch (e) {
      return fail(e);
    }
  });

async function startPayment(order: Awaited<ReturnType<typeof shop.createShopOrder>>) {
  if (order.payment.provider !== "stripe") return { orderId: order.id, checkoutUrl: null };
  const origin = new URL(getRequest().url).origin;
  const session = await payments.createCheckoutSession(order, origin);
  order.payment.sessionId = session.id;
  await shop.saveOrder(order);
  return { orderId: order.id, checkoutUrl: session.url };
}

export const checkoutCart = createServerFn({ method: "POST" })
  .validator(
    z.object({
      items: z.array(z.object({ productId: id, qty: z.number().int().min(1).max(20) })).min(1).max(30),
      contact: contactSchema,
      lang,
      website: z.string().max(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const order = await shop.createShopOrder(data.items, data.contact, data.lang);
      return { ok: true as const, ...(await startPayment(order)) };
    } catch (e) {
      return fail(e);
    }
  });

const materialKey = z.enum(["silver", "dental", "10k", "14k", "rose"]);
const finishKey = z.enum(["polish", "matte", "diamond-cut", "two-tone", "open-face", "fangs", "drip", "honeycomb", "lettering", "gem-set"]);

export const checkoutCustom = createServerFn({ method: "POST" })
  .validator(
    z.object({
      design: z.object({
        placement: z.enum(["single", "top", "bottom", "full", "custom"]).nullable(),
        teeth: z.array(z.number().int().min(0).max(31)).max(32),
        material: materialKey.nullable(),
        finish: finishKey.nullable(),
        impression: z.enum(["kit", "appointment", "have"]).nullable(),
        notes: text(3000),
      }),
      contact: contactSchema,
      lang,
      website: z.string().max(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const order = await shop.createCustomOrder({ ...data.design, teeth: [...new Set(data.design.teeth)] }, data.contact, data.lang);
      return { ok: true as const, ...(await startPayment(order)) };
    } catch (e) {
      return fail(e);
    }
  });

export const fetchOrder = createServerFn({ method: "GET" })
  .validator(z.object({ id, sessionId: z.string().max(200).optional() }))
  .handler(async ({ data }) => {
    let order = await shop.getOrder(data.id);
    if (!order) return null;
    // Returning from Stripe: confirm with Stripe itself before showing "paid".
    if (data.sessionId && order.status === "awaiting_payment" && payments.stripeConfigured()) {
      try {
        const s = await payments.retrieveSession(data.sessionId);
        if (s.paid && s.orderId === order.id) order = (await shop.markOrderPaid(order.id, s.amount, data.sessionId)) ?? order;
      } catch (e) {
        console.error("[ways] payment check failed", e);
      }
    }
    return shop.publicOrder(order);
  });

export const retryPayment = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    try {
      const order = await shop.getOrder(data.id);
      if (!order || order.status !== "awaiting_payment") throw new shop.PublicError("not_payable");
      if (!payments.stripeConfigured()) throw new shop.PublicError("payments_offline");
      order.payment.provider = "stripe";
      return { ok: true as const, ...(await startPayment(order)) };
    } catch (e) {
      return fail(e);
    }
  });

export const submitTicket = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: required(120),
      email: z.string().trim().email().max(200),
      topic: required(80),
      orderRef: text(40),
      message: required(4000),
      website: z.string().max(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const { website: _hp, ...input } = data;
      return { ok: true as const, ...(await shop.createTicket(input)) };
    } catch (e) {
      return fail(e);
    }
  });

/* ---------------- owner (admin) ---------------- */

export const adminStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: auth.adminConfigured(),
  signedIn: await auth.isAdmin(),
}));

export const adminLogin = createServerFn({ method: "POST" })
  .validator(z.object({ password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => auth.login(data.password));

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  auth.logout();
  return { ok: true };
});

export const adminLoad = createServerFn({ method: "GET" }).handler(async () => {
  await auth.requireAdmin();
  const [dash, catalog] = await Promise.all([shop.adminDashboard(), shop.getCatalog(true)]);
  return { ...dash, catalog };
});

export const adminBooking = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      status: z.enum(BOOKING_STATUSES as [string, ...string[]]).optional(),
      ownerNote: text(2000).optional(),
      customerMessage: text(2000).optional(),
      date: ymd.optional(),
      time: hhmm.optional(),
    }),
  )
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    try {
      const { id: bookingId, ...patch } = data;
      return { ok: true as const, booking: await shop.adminUpdateBooking(bookingId, patch as never) };
    } catch (e) {
      return fail(e);
    }
  });

export const adminOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      status: z.enum(ORDER_STATUSES as [string, ...string[]]).optional(),
      ownerNote: text(2000).optional(),
      customerMessage: text(2000).optional(),
      tracking: text(200).optional(),
      markPaidAmount: z.number().min(0).max(1_000_000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    try {
      const { id: orderId, ...patch } = data;
      return { ok: true as const, order: await shop.adminUpdateOrder(orderId, patch as never) };
    } catch (e) {
      return fail(e);
    }
  });

export const adminTicket = createServerFn({ method: "POST" })
  .validator(z.object({ id, status: z.enum(["open", "answered", "closed"]).optional(), ownerNote: text(2000).optional() }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    try {
      const { id: ticketId, ...patch } = data;
      return { ok: true as const, ticket: await shop.adminUpdateTicket(ticketId, patch) };
    } catch (e) {
      return fail(e);
    }
  });

const i18nSchema = z.object({ es: text(500).optional(), ht: text(500).optional() }).optional();
const money = z.number().min(0).max(1_000_000);

const serviceSchema = z.object({
  id: z.union([id, z.literal("")]),
  name: required(120),
  description: text(1000),
  nameI18n: i18nSchema,
  descriptionI18n: i18nSchema,
  priceType: z.enum(["fixed", "from", "quote", "free"]),
  price: money,
  durationMin: z.number().int().min(5).max(600),
  mode: z.enum(["in-person", "virtual", "both"]),
  bookable: z.boolean(),
  active: z.boolean(),
  sort: z.number().int().min(0).max(9999),
});

export const adminSaveService = createServerFn({ method: "POST" })
  .validator(serviceSchema)
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    return shop.adminSaveService(data as Service);
  });

export const adminDeleteService = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminDeleteService(data.id);
    return { ok: true };
  });

const productSchema = z.object({
  id: z.union([id, z.literal("")]),
  name: required(120),
  description: text(2000),
  nameI18n: i18nSchema,
  descriptionI18n: i18nSchema,
  category: z.enum(["grillz", "kits", "care", "other"]),
  kind: z.enum(["fixed", "made_to_order"]),
  price: money,
  image: z.string().trim().max(1000).refine((v) => v === "" || v.startsWith("asset:") || /^https:\/\//.test(v), "Image must be a built-in photo or an https:// link"),
  style3d: text(40).optional(),
  stock: z.number().int().min(0).max(100000).nullable(),
  featured: z.boolean(),
  active: z.boolean(),
  sort: z.number().int().min(0).max(9999),
});

export const adminSaveProduct = createServerFn({ method: "POST" })
  .validator(productSchema)
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    return shop.adminSaveProduct(data as Product);
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminDeleteProduct(data.id);
    return { ok: true };
  });

const matSchema = z.object({ name: required(60), base: money, pricePerTooth: money, active: z.boolean() });
const finSchema = z.object({ name: required(60), addon: money, active: z.boolean() });

export const adminSavePricing = createServerFn({ method: "POST" })
  .validator(
    z.object({
      materials: z.object({ silver: matSchema, dental: matSchema, "10k": matSchema, "14k": matSchema, rose: matSchema }),
      finishes: z.record(finishKey, finSchema),
      impressionKitFee: money,
    }),
  )
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminSavePricing(data as Pricing);
    return { ok: true };
  });

const settingsSchema = z.object({
  name: required(80),
  tagline: text(200),
  announcement: text(300),
  about: z.object({
    headline: text(200),
    story: text(2000),
    body: text(4000),
    mission: text(500),
    vision: text(500),
    craft: text(500),
    culture: text(500),
  }),
  contact: z.object({
    email: z.union([z.string().trim().email().max(200), z.literal("")]),
    phone: text(40),
    instagram: text(60).transform((v) => v.replace(/^@/, "")),
    address: text(300),
    city: text(120),
    mapUrl: z.union([z.string().trim().url().startsWith("https://").max(1000), z.literal("")]),
  }),
  hours: z.array(z.object({ day: z.number().int().min(0).max(6), open: hhmm, close: hhmm, closed: z.boolean() })).length(7),
  booking: z.object({
    timezone: required(60),
    slotTimes: z.array(hhmm).max(48),
    leadDays: z.number().int().min(0).max(60),
    maxDaysAhead: z.number().int().min(1).max(365),
    confirmWithinText: text(300),
  }),
  payments: z.object({
    depositPercent: z.number().int().min(0).max(100),
    currency: z.literal("usd"),
    manualInstructions: text(1000),
    acceptOnline: z.boolean(),
  }),
  policies: z.object({ shipping: text(3000), returns: text(3000), warranty: text(3000), privacy: text(3000) }),
  support: z.object({
    responseTimeText: text(300),
    faq: z.array(z.object({ q: required(300), a: required(2000) })).max(40),
  }),
});

export const adminSaveSettings = createServerFn({ method: "POST" })
  .validator(settingsSchema)
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminSaveSettings(data as BusinessSettings);
    return { ok: true };
  });
