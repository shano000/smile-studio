// Server functions for the WAYS store. Called from the browser like normal functions;
// the handlers run only on the server. Every input is validated with zod.

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import * as shop from "@/server/shop";
import * as auth from "@/server/auth";
import * as payments from "@/server/payments";
import * as media from "@/server/media";
import { log as logActivity } from "@/server/activity";
import type { BusinessSettings, DashboardLayout, Pricing, Product, Service, SiteContent } from "./types";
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
      const created = await shop.createBooking(input);
      const access = await import("@/server/access");
      await access.grantAccess("booking", created.id);
      return { ok: true as const, ...created };
    } catch (e) {
      return fail(e);
    }
  });

export const fetchBooking = createServerFn({ method: "GET" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    if (!(await canSee("booking", data.id))) return null;
    const b = await shop.getBooking(data.id);
    return b ? shop.publicBooking(b) : null;
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    try {
      if (!(await canSee("booking", data.id))) throw new shop.PublicError("not_found");
      return { ok: true as const, booking: await shop.cancelBookingByCustomer(data.id) };
    } catch (e) {
      return fail(e);
    }
  });

async function canSee(kind: "booking" | "order", recordId: string) {
  const access = await import("@/server/access");
  return (await access.hasAccess(kind, recordId)) || (await auth.isAdmin());
}

async function startPayment(order: Awaited<ReturnType<typeof shop.createShopOrder>>) {
  const access = await import("@/server/access");
  await access.grantAccess("order", order.id);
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
      items: z.array(z.object({ productId: id, variantId: id.optional(), qty: z.number().int().min(1).max(20) })).min(1).max(30),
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
    if (!(await canSee("order", data.id))) return null;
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
      if (!(await canSee("order", data.id))) throw new shop.PublicError("not_payable");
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
  .validator(z.object({ email: z.string().trim().email().max(254).optional(), password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const res = await auth.login(data.password, data.email);
    if (res.ok) await logActivity({ kind: "admin.login", actor: "owner", summary: "Owner signed in" });
    return res;
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  await auth.logout();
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

/** A picture/video location: built-in photo, a file uploaded to this site, or an https link. */
const mediaSrc = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => /^asset:[a-z0-9-]+$/.test(v) || /^\/api\/media\/[a-f0-9]{24}\.[a-z0-9]{3,4}$/.test(v) || /^https:\/\/[^\s"'<>]+$/.test(v), "Use a built-in photo, an uploaded file or an https:// link");
const mediaRef = z.object({
  src: mediaSrc,
  kind: z.enum(["image", "video"]),
  alt: text(300).optional(),
  poster: z.union([mediaSrc, z.literal("")]).optional(),
});
const slugKey = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);

const productSchema = z.object({
  id: z.union([id, z.literal("")]),
  name: required(120),
  description: text(2000),
  nameI18n: i18nSchema,
  descriptionI18n: i18nSchema,
  details: text(8000).optional(),
  detailsI18n: z.object({ es: text(8000).optional(), ht: text(8000).optional() }).optional(),
  highlights: z.array(required(200)).max(12).optional(),
  specs: z.array(z.object({ label: required(60), value: required(300) })).max(30).optional(),
  category: slugKey,
  tags: z.array(required(40)).max(20).optional(),
  kind: z.enum(["fixed", "made_to_order"]),
  price: money,
  compareAtPrice: money.nullable().optional(),
  sku: text(60).optional(),
  image: z.union([mediaSrc, z.literal("")]),
  media: z.array(mediaRef).max(24).optional(),
  variants: z
    .array(
      z.object({
        id: z.union([id, z.literal("")]),
        name: required(80),
        price: money.nullable(),
        stock: z.number().int().min(0).max(100000).nullable(),
        sku: text(60),
        active: z.boolean(),
      }),
    )
    .max(40)
    .optional(),
  optionLabel: text(40).optional(),
  style3d: text(40).optional(),
  stock: z.number().int().min(0).max(100000).nullable(),
  lowStockAt: z.number().int().min(0).max(10000).optional(),
  featured: z.boolean(),
  active: z.boolean(),
  sort: z.number().int().min(0).max(9999),
  seoTitle: text(120).optional(),
  seoDescription: text(300).optional(),
  createdAt: z.string().max(40).optional(),
  updatedAt: z.string().max(40).optional(),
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
  categories: z.array(z.object({ key: slugKey, label: required(60), labelI18n: i18nSchema })).min(1).max(30).optional(),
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

/* ---------------- inventory ---------------- */

export const adminAdjustStock = createServerFn({ method: "POST" })
  .validator(
    z.object({
      productId: id,
      variantId: id.optional(),
      mode: z.enum(["set", "add"]),
      value: z.number().int().min(-100000).max(100000),
      reason: text(200),
    }),
  )
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    try {
      return { ok: true as const, product: await shop.adminAdjustStock(data) };
    } catch (e) {
      return fail(e);
    }
  });

export const adminSetTracking = createServerFn({ method: "POST" })
  .validator(z.object({ productId: id, variantId: id.optional(), tracked: z.boolean() }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    try {
      return { ok: true as const, product: await shop.adminSetTracking(data.productId, data.variantId, data.tracked) };
    } catch (e) {
      return fail(e);
    }
  });

/* ---------------- customers ---------------- */

export const adminSaveCustomer = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().trim().email().max(200), tags: z.array(text(40)).max(20), note: text(4000), vip: z.boolean() }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    return shop.adminSaveCustomer(data);
  });

/* ---------------- media library ---------------- */

export const adminAddMediaLink = createServerFn({ method: "POST" })
  .validator(
    z.object({
      src: z.string().trim().url().startsWith("https://").max(1000),
      kind: z.enum(["image", "video"]),
      alt: text(300),
      folder: text(60),
      poster: z.union([mediaSrc, z.literal("")]).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    return shop.adminAddMediaLink(data);
  });

export const adminUpdateMedia = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), alt: text(300).optional(), folder: text(60).optional(), poster: z.union([mediaSrc, z.literal("")]).optional() }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    const { id: mediaId, ...patch } = data;
    try {
      return { ok: true as const, item: await shop.adminUpdateMedia(mediaId, patch) };
    } catch (e) {
      return fail(e);
    }
  });

export const adminDeleteMedia = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    const item = await media.deleteMedia(data.id);
    if (item) await logActivity({ kind: "media.deleted", actor: "owner", summary: `Deleted ${item.name}` });
    return { ok: true };
  });

/* ---------------- page content + dashboard ---------------- */

const ltext = (max: number) => z.object({ en: text(max), es: text(max).optional(), ht: text(max).optional() });
const optMedia = mediaRef.nullable();
const blockId = z.string().regex(/^[a-z0-9-]{1,40}$/);
const href = z.union([z.literal(""), z.string().trim().max(500).regex(/^(\/[^\s]*|https:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:[+\d\s()-]+)$/)]);

const blockSchema = z.discriminatedUnion("type", [
  z.object({ id: blockId, type: z.literal("text"), eyebrow: ltext(120), title: ltext(200), body: ltext(4000), align: z.enum(["left", "center"]) }),
  z.object({ id: blockId, type: z.literal("media"), media: optMedia, caption: ltext(300), wide: z.boolean() }),
  z.object({
    id: blockId,
    type: z.literal("mediaText"),
    media: optMedia,
    eyebrow: ltext(120),
    title: ltext(200),
    body: ltext(4000),
    cta: z.object({ label: ltext(60), href }),
    flip: z.boolean(),
  }),
  z.object({ id: blockId, type: z.literal("gallery"), title: ltext(200), items: z.array(mediaRef).max(24) }),
  z.object({ id: blockId, type: z.literal("products"), title: ltext(200), category: z.union([slugKey, z.literal("")]), limit: z.number().int().min(1).max(12) }),
  z.object({ id: blockId, type: z.literal("banner"), text: ltext(300), href }),
]);

const contentSchema = z.object({
  home: z.object({
    sections: z.array(z.object({ id: blockId, enabled: z.boolean(), block: blockSchema.optional() })).max(40),
    hero: z.object({ eyebrow: ltext(120), title1: ltext(80), title2: ltext(80), lede: ltext(600), media: optMedia, overlay: z.number().int().min(0).max(100) }),
    featuredTitle: ltext(120),
    featuredSub: ltext(300),
    trust: z.array(ltext(80)).max(8),
    process: z.array(z.object({ title: ltext(80), body: ltext(400) })).max(8),
    storyMedia: optMedia,
    visitMedia: optMedia,
    finalTitle: ltext(200),
  }),
  gallery: z.object({
    title: ltext(120),
    eyebrow: ltext(60),
    items: z.array(mediaRef.extend({ id: blockId, caption: text(300).optional(), size: z.enum(["normal", "wide", "tall", "large"]) })).max(120),
  }),
  pages: z.record(slugKey, z.object({ heroMedia: optMedia })),
});

export const adminSaveContent = createServerFn({ method: "POST" })
  .validator(contentSchema)
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminSaveContent(data as SiteContent);
    return { ok: true };
  });

const widgetId = z.enum(["kpis", "revenue", "upcoming", "recentOrders", "lowStock", "topProducts", "activity", "newCustomers", "inbox", "checklist"]);

export const adminSaveDashboard = createServerFn({ method: "POST" })
  .validator(z.object({ range: z.union([z.literal(7), z.literal(30), z.literal(90)]), widgets: z.array(z.object({ id: widgetId, enabled: z.boolean(), wide: z.boolean() })).max(20) }))
  .handler(async ({ data }) => {
    await auth.requireAdmin();
    await shop.adminSaveDashboard(data as DashboardLayout);
    return { ok: true };
  });
