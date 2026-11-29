// Shared data model for the WAYS store, bookings and admin.
// Everything here is safe to import on the client: no secrets, no I/O.

export type Lang = "en" | "es" | "ht";

export type Localized = Partial<Record<Exclude<Lang, "en">, string>>;

export type PriceType = "fixed" | "from" | "quote" | "free";

export type Service = {
  id: string;
  name: string;
  description: string;
  nameI18n?: Localized;
  descriptionI18n?: Localized;
  priceType: PriceType;
  price: number; // dollars; ignored for quote/free
  durationMin: number;
  mode: "in-person" | "virtual" | "both";
  bookable: boolean;
  active: boolean;
  sort: number;
};

export type ProductKind = "fixed" | "made_to_order";

/** A picture or video. src is "asset:<key>" (built-in photo), "/api/media/<file>" (uploaded here) or an https URL. */
export type MediaRef = { src: string; kind: "image" | "video"; alt?: string; poster?: string };

/** An uploaded file in the media library. */
export type MediaItem = MediaRef & {
  id: string;
  name: string;
  type: string; // MIME
  size: number; // bytes
  width?: number;
  height?: number;
  folder: string; // free-form grouping, e.g. "products", "home", "gallery"
  createdAt: string;
};

/** A purchasable option of a product, e.g. "14K Yellow" or "3-pack". */
export type Variant = {
  id: string;
  name: string;
  price: number | null; // null = product price
  stock: number | null; // null = unlimited / made to order
  sku: string;
  active: boolean;
};

export type Spec = { label: string; value: string };

export type Product = {
  id: string;
  name: string;
  description: string; // short summary shown on cards
  nameI18n?: Localized;
  descriptionI18n?: Localized;
  details?: string; // long description on the product page (blank lines = paragraphs)
  detailsI18n?: Localized;
  highlights?: string[]; // short bullet points
  specs?: Spec[]; // label / value table (material, weight, what's included…)
  category: string; // a key from settings.categories
  tags?: string[];
  kind: ProductKind; // fixed = pay in full; made_to_order = deposit now, balance after fitting
  price: number; // fixed price, or starting price for made_to_order
  compareAtPrice?: number | null; // shows a struck-through "was" price when higher than price
  sku?: string;
  image: string; // cover (kept for older records); media[0] wins when present
  media?: MediaRef[]; // gallery, first item is the cover
  variants?: Variant[]; // when present the customer must pick one
  optionLabel?: string; // e.g. "Metal", "Size", "Pack"
  style3d?: string; // product key in the WAYS 3D library (e.g. "FullBottom")
  stock: number | null; // null = made to order / unlimited (ignored when variants exist)
  lowStockAt?: number; // inventory warning threshold
  featured: boolean;
  active: boolean;
  sort: number;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type Category = { key: string; label: string; labelI18n?: Localized };

export type MaterialKey = "silver" | "dental" | "10k" | "14k" | "rose";
export type FinishKey =
  | "polish"
  | "matte"
  | "diamond-cut"
  | "two-tone"
  | "open-face"
  | "fangs"
  | "drip"
  | "honeycomb"
  | "lettering"
  | "gem-set";

export type Pricing = {
  materials: Record<MaterialKey, { name: string; base: number; pricePerTooth: number; active: boolean }>;
  finishes: Record<FinishKey, { name: string; addon: number; active: boolean }>;
  impressionKitFee: number;
};

export type DayHours = { day: number; open: string; close: string; closed: boolean }; // day 0=Sun

export type BusinessSettings = {
  name: string;
  categories?: Category[];
  tagline: string;
  announcement: string;
  about: { headline: string; story: string; body: string; mission: string; vision: string; craft: string; culture: string };
  contact: { email: string; phone: string; instagram: string; address: string; city: string; mapUrl: string };
  hours: DayHours[];
  booking: { timezone: string; slotTimes: string[]; leadDays: number; maxDaysAhead: number; confirmWithinText: string };
  payments: {
    depositPercent: number;
    currency: "usd";
    manualInstructions: string; // shown when online card payments are not connected
    acceptOnline: boolean; // owner switch; also requires STRIPE_SECRET_KEY on the server
  };
  policies: { shipping: string; returns: string; warranty: string; privacy: string };
  support: { faq: { q: string; a: string }[]; responseTimeText: string };
};

export type BookingStatus = "pending" | "confirmed" | "declined" | "cancelled" | "completed";

export type Booking = {
  id: string; // unguessable; used in the customer's status link
  ref: string; // short human reference
  serviceId: string;
  serviceName: string;
  name: string;
  email: string;
  phone: string;
  mode: "in-person" | "virtual";
  date: string; // YYYY-MM-DD (studio local)
  time: string; // HH:MM
  notes: string;
  status: BookingStatus;
  ownerNote: string; // private to the owner
  customerMessage: string; // shown on the customer's booking page
  lang: Lang;
  createdAt: string;
  updatedAt: string;
};

export type OrderStatus =
  | "awaiting_payment"
  | "deposit_paid"
  | "paid"
  | "in_production"
  | "ready"
  | "shipped"
  | "completed"
  | "cancelled";

export type OrderItem = {
  productId: string;
  variantId?: string;
  name: string;
  variantName?: string;
  sku?: string;
  unitPrice: number;
  qty: number;
  kind: ProductKind;
};

export type CustomDesign = {
  placement: string | null;
  teeth: number[];
  material: MaterialKey | null;
  finish: FinishKey | null;
  impression: string | null;
  notes: string;
};

export type Order = {
  id: string;
  ref: string;
  source: "shop" | "custom";
  items: OrderItem[];
  custom?: CustomDesign;
  subtotal: number;
  amountDueNow: number; // what the customer pays at checkout (full or deposit)
  balanceLater: number;
  contact: { name: string; email: string; phone: string; address: string; instagram: string; notes: string };
  status: OrderStatus;
  payment: { provider: "stripe" | "manual"; sessionId?: string; paidAmount: number; paidAt?: string };
  tracking: string;
  ownerNote: string; // private to the owner
  customerMessage: string; // shown on the customer's order page
  lang: Lang;
  createdAt: string;
  updatedAt: string;
};

export type TicketStatus = "open" | "answered" | "closed";

export type Ticket = {
  id: string;
  ref: string;
  name: string;
  email: string;
  topic: string;
  orderRef: string;
  message: string;
  status: TicketStatus;
  ownerNote: string;
  createdAt: string;
  updatedAt: string;
};

/* ---------------- page content (CMS) ---------------- */

/** Text the owner can override. Blank `en` = use the site's built-in, translated wording. */
export type LText = { en: string; es?: string; ht?: string };

export type HomeSectionId = "hero" | "featured" | "studio" | "services" | "marquee" | "process" | "story" | "visit" | "cta";

export type ContentBlock =
  | { id: string; type: "text"; eyebrow: LText; title: LText; body: LText; align: "left" | "center" }
  | { id: string; type: "media"; media: MediaRef | null; caption: LText; wide: boolean }
  | { id: string; type: "mediaText"; media: MediaRef | null; eyebrow: LText; title: LText; body: LText; cta: { label: LText; href: string }; flip: boolean }
  | { id: string; type: "gallery"; title: LText; items: MediaRef[] }
  | { id: string; type: "products"; title: LText; category: string; limit: number }
  | { id: string; type: "banner"; text: LText; href: string };

export type HomeSection = { id: HomeSectionId | string; enabled: boolean; block?: ContentBlock };

export type GalleryItem = MediaRef & { id: string; caption?: string; size: "normal" | "wide" | "tall" | "large" };

export type SiteContent = {
  home: {
    sections: HomeSection[]; // order and visibility; custom blocks live here too
    hero: { eyebrow: LText; title1: LText; title2: LText; lede: LText; media: MediaRef | null; overlay: number };
    featuredTitle: LText;
    featuredSub: LText;
    trust: LText[];
    process: { title: LText; body: LText }[];
    storyMedia: MediaRef | null;
    visitMedia: MediaRef | null;
    finalTitle: LText;
  };
  gallery: { title: LText; eyebrow: LText; items: GalleryItem[] };
  pages: Record<string, { heroMedia: MediaRef | null }>; // about, shop, process, materials, care, book…
};

/* ---------------- customers, activity, dashboard ---------------- */

export type CustomerRecord = {
  id: string; // normalised email
  email: string;
  tags: string[];
  note: string;
  vip: boolean;
  updatedAt: string;
};

export type ActivityKind =
  | "order.created"
  | "order.paid"
  | "order.updated"
  | "booking.created"
  | "booking.cancelled"
  | "booking.updated"
  | "ticket.created"
  | "ticket.updated"
  | "product.saved"
  | "product.deleted"
  | "inventory.adjusted"
  | "media.uploaded"
  | "media.deleted"
  | "content.saved"
  | "settings.saved"
  | "customer.updated"
  | "admin.login";

export type Activity = {
  id: string;
  at: string;
  kind: ActivityKind;
  actor: "customer" | "owner" | "system";
  summary: string;
  email?: string;
  ref?: string; // order/booking/ticket ref or product id
  amount?: number;
};

export type DashboardWidget =
  | "kpis"
  | "revenue"
  | "upcoming"
  | "recentOrders"
  | "lowStock"
  | "topProducts"
  | "activity"
  | "newCustomers"
  | "inbox"
  | "checklist";

export type DashboardLayout = { widgets: { id: DashboardWidget; enabled: boolean; wide: boolean }[]; range: 7 | 30 | 90 };

export type Catalog = {
  settings: BusinessSettings;
  content: SiteContent;
  services: Service[];
  products: Product[];
  pricing: Pricing;
  onlinePayments: boolean; // card checkout available right now
  storageReady: boolean; // false = submissions cannot be saved on this deployment
};

export const ORDER_STATUSES: OrderStatus[] = [
  "awaiting_payment",
  "deposit_paid",
  "paid",
  "in_production",
  "ready",
  "shipped",
  "completed",
  "cancelled",
];

export const BOOKING_STATUSES: BookingStatus[] = ["pending", "confirmed", "declined", "cancelled", "completed"];

export function localized(lang: Lang, base: string, map?: Localized) {
  if (lang === "en" || !map) return base;
  return map[lang]?.trim() || base;
}

export function money(n: number) {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Server and client share one estimator so the price shown is the price charged. */
export function estimateCustom(pricing: Pricing, d: CustomDesign, depositPercent: number) {
  if (!d.material) return null;
  const mat = pricing.materials[d.material];
  if (!mat || !mat.active) return null;
  const teeth = d.teeth.length || placementTeethGuess(d.placement);
  const fin = d.finish ? pricing.finishes[d.finish] : undefined;
  const finishAddon = fin && fin.active ? fin.addon : 0;
  const impressionFee = d.impression === "kit" ? pricing.impressionKitFee : 0;
  const subtotal = mat.base + mat.pricePerTooth * teeth + finishAddon + impressionFee;
  const deposit = Math.round((subtotal * depositPercent) / 100);
  return { teeth, subtotal, deposit, remaining: subtotal - deposit, impressionFee, finishAddon };
}

export function placementTeethGuess(p: string | null) {
  switch (p) {
    case "single":
      return 1;
    case "top":
    case "bottom":
      return 6;
    case "full":
      return 12;
    default:
      return 6;
  }
}

/* ---------------- product helpers (shared by server and browser) ---------------- */

export function productMedia(p: Product): MediaRef[] {
  const list = (p.media ?? []).filter((m) => m.src);
  return list.length ? list : p.image ? [{ src: p.image, kind: "image", alt: p.name }] : [];
}

export function productCover(p: Product): string {
  const m = productMedia(p);
  const img = m.find((x) => x.kind === "image") ?? m[0];
  return img ? (img.kind === "video" ? img.poster || p.image : img.src) : p.image;
}

export function activeVariants(p: Product) {
  return (p.variants ?? []).filter((v) => v.active);
}

/** Unit price and stock for a product, or one of its variants. */
export function priceFor(p: Product, variantId?: string) {
  const v = variantId ? activeVariants(p).find((x) => x.id === variantId) : undefined;
  return {
    variant: v,
    price: v && v.price !== null ? v.price : p.price,
    stock: activeVariants(p).length ? (v ? v.stock : null) : p.stock,
  };
}

export function totalStock(p: Product): number | null {
  const vs = activeVariants(p);
  if (!vs.length) return p.stock;
  if (vs.some((v) => v.stock === null)) return null;
  return vs.reduce((n, v) => n + (v.stock ?? 0), 0);
}

export function isSoldOut(p: Product) {
  const s = totalStock(p);
  return s !== null && s <= 0;
}

export function priceRange(p: Product) {
  const vs = activeVariants(p);
  if (!vs.length) return { min: p.price, max: p.price };
  const prices = vs.map((v) => (v.price === null ? p.price : v.price));
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function lt(lang: Lang, v: LText | undefined, fallback: string) {
  if (!v) return fallback;
  if (lang !== "en" && v[lang]?.trim()) return v[lang]!.trim();
  return v.en?.trim() || fallback;
}

export const emptyLText = (): LText => ({ en: "" });
