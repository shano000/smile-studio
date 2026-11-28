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

export type Product = {
  id: string;
  name: string;
  description: string;
  nameI18n?: Localized;
  descriptionI18n?: Localized;
  category: "grillz" | "kits" | "care" | "other";
  kind: ProductKind; // fixed = pay in full; made_to_order = deposit now, balance after fitting
  price: number; // fixed price, or starting price for made_to_order
  image: string; // "asset:<key>" for built-in photos, or an https URL
  style3d?: string; // product key in the WAYS 3D library (e.g. "FullBottom")
  stock: number | null; // null = made to order / unlimited
  featured: boolean;
  active: boolean;
  sort: number;
};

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

export type OrderItem = { productId: string; name: string; unitPrice: number; qty: number; kind: ProductKind };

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

export type Catalog = {
  settings: BusinessSettings;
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
