import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StatusPill, statusTone } from "@/components/shop/ui";
import { ContentEditor } from "@/components/admin/content";
import { Overview } from "@/components/admin/dashboard";
import { MediaLibrary } from "@/components/admin/media";
import { ActivityLog, Customers, Inventory } from "@/components/admin/operations";
import { Products } from "@/components/admin/products";
import { Hint, L, Panel, SaveBar, Toggle, mailto, num, statusLabel, useAdminData, useRefresh, type Data } from "@/components/admin/shared";
import { DAY_NAMES, formatDate, formatTime } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import {
  adminBooking,
  adminDeleteService,
  adminLoad,
  adminLogin,
  adminLogout,
  adminOrder,
  adminSavePricing,
  adminSaveService,
  adminSaveSettings,
  adminStatus,
  adminTicket,
} from "@/lib/shop/api";
import {
  BOOKING_STATUSES,
  ORDER_STATUSES,
  money,
  type Booking,
  type BusinessSettings,
  type Order,
  type Pricing,
  type Service,
  type Ticket,
} from "@/lib/shop/types";

export const Route = createFileRoute("/admin")({
  loader: () => adminStatus(),
  head: () => ({ meta: [{ title: "Owner dashboard — WAYS" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminPage,
});

const NAV = [
  { group: "", tabs: ["Overview"] },
  { group: "Sell", tabs: ["Orders", "Customers", "Bookings", "Inbox"] },
  { group: "Catalog", tabs: ["Products", "Inventory", "Pricing", "Services"] },
  { group: "Website", tabs: ["Content", "Media", "Business"] },
  { group: "Records", tabs: ["Activity"] },
] as const;
const TABS = NAV.flatMap((g) => g.tabs);
type Tab = (typeof TABS)[number];

const ICONS: Record<Tab, string> = {
  Overview: "◎",
  Orders: "◈",
  Customers: "☺",
  Bookings: "◷",
  Inbox: "✉",
  Products: "▣",
  Inventory: "▤",
  Pricing: "$",
  Services: "✦",
  Content: "✎",
  Media: "▧",
  Business: "⚙",
  Activity: "≡",
};

function AdminPage() {
  const status = Route.useLoaderData();
  if (!status.configured) return <SetupNeeded />;
  if (!status.signedIn) return <Login />;
  return <Dashboard />;
}

/* ---------------- sign in ---------------- */

function Shell({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">{children}</div>;
}

function SetupNeeded() {
  return (
    <Shell>
      <div className="surface mx-auto mt-24 max-w-lg p-8">
        <p className="eyebrow">Owner dashboard</p>
        <h1 className="mt-3 font-display text-4xl">Set an owner password first</h1>
        <p className="mt-4 text-sm leading-relaxed text-neutral-400">
          Add an environment variable named <code className="text-accent">WAYS_ADMIN_PASSWORD</code> on the server (at least 12 characters), then
          restart. See <code>STORE-SETUP.md</code> in the project.
        </p>
      </div>
    </Shell>
  );
}

function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Shell>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const res = await adminLogin({ data: { email, password: pw } });
          setBusy(false);
          if (res.ok) await router.invalidate();
          else setErr(res.error === "locked" ? "Too many attempts. Try again in 10 minutes." : "Email or password is incorrect.");
        }}
        className="surface mx-auto mt-24 max-w-sm space-y-5 p-8"
      >
        <div>
          <p className="eyebrow">Owner dashboard</p>
          <h1 className="mt-3 font-display text-4xl">Sign in</h1>
        </div>
        <input type="email" autoComplete="username" aria-label="Admin email" required className="field" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" aria-label="Owner password" autoComplete="current-password" required className="field" placeholder="Owner password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err ? <p className="text-sm text-red-300">{err}</p> : null}
        <button className="btn-gold w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <Link to="/" className="block text-center text-xs text-neutral-500 hover:text-foreground">
          ← Back to the site
        </Link>
      </form>
    </Shell>
  );
}

/* ---------------- dashboard ---------------- */

function Dashboard() {
  const router = useRouter();
  const { data, isLoading, error } = useAdminData();
  const [tab, setTab] = useState<Tab>("Overview");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as Tab;
      if ((TABS as readonly string[]).includes(h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
    window.scrollTo({ top: 0 });
  };

  if (error) {
    return (
      <Shell>
        <p className="text-center text-neutral-400">Your session ended. Reload to sign in again.</p>
      </Shell>
    );
  }

  const low = data ? data.catalog.products.filter((p) => {
        const st = p.variants?.length ? (p.variants.some((v) => v.stock === null) ? null : p.variants.reduce((n, v) => n + (v.stock ?? 0), 0)) : p.stock;
        return st !== null && st <= (p.lowStockAt ?? 3);
      }).length
    : 0;
  const counts: Partial<Record<Tab, number>> = data
    ? {
        Bookings: data.bookings.filter((b) => b.status === "pending").length,
        Orders: data.orders.filter((o) => o.status === "awaiting_payment").length,
        Inbox: data.tickets.filter((t) => t.status === "open").length,
        Inventory: low,
      }
    : {};

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="font-display text-2xl">
              {data?.catalog.settings.name ?? "WAYS"}
              <span className="text-accent">.</span>
            </Link>
            <span className="chip">Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/" target="_blank" rel="noreferrer" className="chip hidden hover:border-accent sm:inline-flex">
              View site ↗
            </a>
            <button
              type="button"
              className="chip hover:border-accent"
              onClick={async () => {
                await adminLogout();
                await router.invalidate();
              }}
            >
              Sign out
            </button>
          </div>
        </div>
        {/* phones / tablets: one scrolling row */}
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-4 pb-2 lg:hidden" aria-label="Admin sections">
          {TABS.map((t) => (
            <TabButton key={t} t={t} active={tab === t} count={counts[t]} onClick={() => go(t)} />
          ))}
        </nav>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-[61px] hidden h-[calc(100vh-61px)] w-56 shrink-0 overflow-y-auto border-r border-border px-3 py-6 lg:block">
          <nav aria-label="Admin sections" className="space-y-5">
            {NAV.map((g) => (
              <div key={g.group || "home"}>
                {g.group ? <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">{g.group}</p> : null}
                <ul className="space-y-0.5">
                  {g.tabs.map((t) => (
                    <li key={t}>
                      <button
                        type="button"
                        onClick={() => go(t)}
                        aria-current={tab === t ? "page" : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${tab === t ? "bg-accent/15 font-semibold text-accent" : "text-neutral-400 hover:bg-white/5 hover:text-foreground"}`}
                      >
                        <span className="w-4 text-center opacity-80">{ICONS[t]}</span>
                        <span className="flex-1">{t}</span>
                        {counts[t] ? <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-foreground">{counts[t]}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {isLoading || !data ? (
            <p className="text-neutral-500">Loading…</p>
          ) : (
            <>
              {tab === "Overview" && <Overview data={data} go={(t) => go(t as Tab)} />}
              {tab === "Orders" && <Orders data={data} />}
              {tab === "Customers" && <Customers data={data} />}
              {tab === "Bookings" && <Bookings data={data} />}
              {tab === "Inbox" && <Inbox data={data} />}
              {tab === "Products" && <Products data={data} />}
              {tab === "Inventory" && <Inventory data={data} />}
              {tab === "Pricing" && <PricingEditor data={data} />}
              {tab === "Services" && <Services data={data} />}
              {tab === "Content" && <ContentEditor data={data} />}
              {tab === "Media" && <MediaLibrary data={data} />}
              {tab === "Business" && <BusinessEditor data={data} />}
              {tab === "Activity" && <ActivityLog data={data} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function TabButton({ t, active, count, onClick }: { t: Tab; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold tracking-wide transition-colors ${active ? "bg-accent text-accent-foreground" : "text-neutral-400 hover:bg-white/5 hover:text-foreground"}`}
    >
      {t}
      {count ? <span className="ml-1.5 rounded-full bg-black/30 px-1.5">{count}</span> : null}
    </button>
  );
}

/* ---------------- bookings ---------------- */

function Bookings({ data }: { data: Data }) {
  const [filter, setFilter] = useState<string>("pending");
  const list = data.bookings
    .filter((b) => filter === "all" || b.status === filter)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <Panel
      title="Bookings"
      action={
        <div className="flex flex-wrap gap-1">
          {["pending", "confirmed", "completed", "declined", "cancelled", "all"].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`chip ${filter === f ? "border-accent text-accent" : ""}`}>
              {f}
            </button>
          ))}
        </div>
      }
    >
      {list.length === 0 ? <p className="text-sm text-neutral-500">Nothing here.</p> : null}
      <div className="space-y-3">
        {list.map((b) => (
          <BookingCard key={b.id} b={b} />
        ))}
      </div>
    </Panel>
  );
}

function BookingCard({ b }: { b: Booking }) {
  const refresh = useRefresh();
  const [open, setOpen] = useState(b.status === "pending");
  const [msg, setMsg] = useState(b.customerMessage);
  const [note, setNote] = useState(b.ownerNote);
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState(b.time);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const link = typeof window !== "undefined" ? `${window.location.origin}/booking/${b.id}` : "";

  async function update(patch: Partial<Pick<Booking, "status" | "customerMessage" | "ownerNote" | "date" | "time">>) {
    setBusy(true);
    setErr("");
    const res = await adminBooking({ data: { id: b.id, ...patch } });
    if (!res.ok) setErr(res.error === "slot_taken" ? "That time is already booked." : "Couldn't save.");
    await refresh();
    setBusy(false);
  }

  const emailBody = `Hi ${b.name},\n\nYour ${b.serviceName} on ${formatDate("en", date)} at ${formatTime(time)} is ${b.status === "pending" ? "confirmed" : b.status}.\n${msg ? `\n${msg}\n` : ""}\nView or cancel your booking: ${link}\n\n— WAYS`;

  return (
    <article className="rounded-2xl border border-border bg-white/[0.015]">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left">
        <div>
          <p className="font-semibold">
            {formatDate("en", b.date)} · {formatTime(b.time)} <span className="text-neutral-500">· {b.mode}</span>
          </p>
          <p className="text-sm text-neutral-400">
            {b.serviceName} — {b.name} <span className="text-neutral-600">({b.ref})</span>
          </p>
        </div>
        <StatusPill tone={statusTone(b.status)}>{statusLabel(b.status)}</StatusPill>
      </button>
      {open ? (
        <div className="grid gap-5 border-t border-border p-4 lg:grid-cols-2">
          <div className="space-y-2 text-sm">
            <p>
              <a className="text-accent hover:underline" href={`mailto:${b.email}`}>
                {b.email}
              </a>
              {b.phone ? (
                <>
                  {" · "}
                  <a className="hover:underline" href={`tel:${b.phone}`}>
                    {b.phone}
                  </a>
                </>
              ) : null}
            </p>
            {b.notes ? <p className="whitespace-pre-line rounded-xl bg-white/[0.03] p-3 text-neutral-300">{b.notes}</p> : null}
            <p className="text-xs text-neutral-500">
              Requested {new Date(b.createdAt).toLocaleString()} · language: {b.lang}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <L label="Date">
                <input type="date" className="field [color-scheme:dark]" value={date} onChange={(e) => setDate(e.target.value)} />
              </L>
              <L label="Time">
                <input type="time" className="field [color-scheme:dark]" value={time} onChange={(e) => setTime(e.target.value)} />
              </L>
            </div>
            {date !== b.date || time !== b.time ? (
              <button type="button" className="chip hover:border-accent" disabled={busy} onClick={() => update({ date, time })}>
                Save new time
              </button>
            ) : null}
          </div>
          <div className="space-y-3">
            <L label="Message to customer (shown on their booking page)">
              <textarea rows={2} className="field" value={msg} onChange={(e) => setMsg(e.target.value)} />
            </L>
            <L label="Private note">
              <textarea rows={2} className="field" value={note} onChange={(e) => setNote(e.target.value)} />
            </L>
            {err ? <p className="text-sm text-red-300">{err}</p> : null}
            <div className="flex flex-wrap gap-2">
              {b.status === "pending" ? (
                <>
                  <button type="button" disabled={busy} className="btn-gold !py-2.5" onClick={() => update({ status: "confirmed", customerMessage: msg, ownerNote: note })}>
                    Confirm
                  </button>
                  <button type="button" disabled={busy} className="btn-ghost !py-2.5" onClick={() => update({ status: "declined", customerMessage: msg, ownerNote: note })}>
                    Decline
                  </button>
                </>
              ) : null}
              {b.status === "confirmed" ? (
                <button type="button" disabled={busy} className="btn-gold !py-2.5" onClick={() => update({ status: "completed", customerMessage: msg, ownerNote: note })}>
                  Mark completed
                </button>
              ) : null}
              <button type="button" disabled={busy} className="btn-ghost !py-2.5" onClick={() => update({ customerMessage: msg, ownerNote: note })}>
                Save notes
              </button>
              <select
                className="field !w-auto !py-2"
                value={b.status}
                onChange={(e) => update({ status: e.target.value as Booking["status"] })}
                aria-label="Set status"
              >
                {BOOKING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
              <a className="chip hover:border-accent" href={mailto(b.email, `Your WAYS booking ${b.ref}`, emailBody)}>
                Email customer ✉
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/* ---------------- orders ---------------- */

function Orders({ data }: { data: Data }) {
  const [filter, setFilter] = useState<string>("open");
  const open = (o: Order) => !["completed", "cancelled"].includes(o.status);
  const list = data.orders.filter((o) => (filter === "open" ? open(o) : filter === "all" ? true : o.status === filter));
  return (
    <Panel
      title="Orders"
      action={
        <select className="field !w-auto !py-2" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter orders">
          <option value="open">Open orders</option>
          <option value="all">All orders</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
      }
    >
      {list.length === 0 ? <p className="text-sm text-neutral-500">Nothing here.</p> : null}
      <div className="space-y-3">
        {list.map((o) => (
          <OrderCard key={o.id} o={o} />
        ))}
      </div>
    </Panel>
  );
}

function OrderCard({ o }: { o: Order }) {
  const refresh = useRefresh();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(o.status);
  const [tracking, setTracking] = useState(o.tracking);
  const [msg, setMsg] = useState(o.customerMessage);
  const [note, setNote] = useState(o.ownerNote);
  const [paid, setPaid] = useState(String(o.payment.paidAmount || o.amountDueNow));
  const [busy, setBusy] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/order/${o.id}` : "";

  async function save(extra: { markPaidAmount?: number; status?: Order["status"] } = {}) {
    setBusy(true);
    await adminOrder({ data: { id: o.id, status: extra.status ?? status, tracking, customerMessage: msg, ownerNote: note, markPaidAmount: extra.markPaidAmount } });
    await refresh();
    setBusy(false);
  }

  return (
    <article className="rounded-2xl border border-border bg-white/[0.015]">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left">
        <div>
          <p className="font-semibold">
            {o.ref} <span className="font-normal text-neutral-500">· {o.source === "custom" ? "Custom design" : "Shop"}</span>
          </p>
          <p className="text-sm text-neutral-400">
            {o.contact.name} · {money(o.subtotal)} · {new Date(o.createdAt).toLocaleDateString()}
          </p>
        </div>
        <StatusPill tone={statusTone(o.status)}>{statusLabel(o.status)}</StatusPill>
      </button>
      {open ? (
        <div className="grid gap-5 border-t border-border p-4 lg:grid-cols-2">
          <div className="space-y-3 text-sm">
            <ul className="divide-y divide-border rounded-xl border border-border">
              {o.items.map((it, i) => (
                <li key={i} className="flex justify-between px-3 py-2">
                  <span>
                    {it.name} × {it.qty}
                    {it.kind === "made_to_order" ? <span className="text-neutral-500"> · made to order</span> : null}
                  </span>
                  <span>{money(it.unitPrice * it.qty)}</span>
                </li>
              ))}
            </ul>
            {o.custom ? (
              <div className="rounded-xl bg-white/[0.03] p-3 text-neutral-300">
                <p>
                  Placement: {o.custom.placement ?? "—"} · Material: {o.custom.material ?? "—"} · Finish: {o.custom.finish ?? "—"} · Impression: {o.custom.impression ?? "—"}
                </p>
                <p className="mt-1">Teeth: {o.custom.teeth.length ? o.custom.teeth.map((t) => t + 1).join(", ") : "(by placement)"}</p>
                {o.custom.notes ? <p className="mt-1 whitespace-pre-line">Notes: {o.custom.notes}</p> : null}
              </div>
            ) : null}
            <p>
              Due at checkout {money(o.amountDueNow)} · balance later {money(o.balanceLater)} · paid{" "}
              <span className={o.payment.paidAmount ? "text-emerald-300" : ""}>{money(o.payment.paidAmount)}</span> via {o.payment.provider}
              {o.payment.paidAt ? ` on ${new Date(o.payment.paidAt).toLocaleDateString()}` : ""}
            </p>
            <div className="rounded-xl border border-border p-3">
              <p className="font-semibold">{o.contact.name}</p>
              <p>
                <a className="text-accent hover:underline" href={`mailto:${o.contact.email}`}>
                  {o.contact.email}
                </a>
                {o.contact.phone ? ` · ${o.contact.phone}` : ""}
                {o.contact.instagram ? ` · ${o.contact.instagram}` : ""}
              </p>
              {o.contact.address ? <p className="text-neutral-400">{o.contact.address}</p> : null}
              {o.contact.notes ? <p className="mt-1 text-neutral-400">“{o.contact.notes}”</p> : null}
            </div>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <L label="Status">
                <select className="field" value={status} onChange={(e) => setStatus(e.target.value as Order["status"])}>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
              </L>
              <L label="Tracking number">
                <input className="field" value={tracking} onChange={(e) => setTracking(e.target.value)} />
              </L>
            </div>
            <L label="Message to customer (shown on their order page)">
              <textarea rows={2} className="field" value={msg} onChange={(e) => setMsg(e.target.value)} />
            </L>
            <L label="Private note">
              <textarea rows={2} className="field" value={note} onChange={(e) => setNote(e.target.value)} />
            </L>
            <div className="flex flex-wrap items-end gap-2">
              <button type="button" className="btn-gold !py-2.5" disabled={busy} onClick={() => save()}>
                Save
              </button>
              {o.status === "awaiting_payment" ? (
                <div className="flex items-end gap-2">
                  <L label="Amount received">
                    <input type="number" min={0} step="0.01" className="field !w-32" value={paid} onChange={(e) => setPaid(e.target.value)} />
                  </L>
                  <button
                    type="button"
                    className="btn-ghost !py-2.5"
                    disabled={busy}
                    onClick={() => save({ markPaidAmount: num(paid), status: o.balanceLater > 0 ? "deposit_paid" : "paid" })}
                  >
                    Mark paid
                  </button>
                </div>
              ) : null}
              <a
                className="chip hover:border-accent"
                href={mailto(o.contact.email, `Your WAYS order ${o.ref}`, `Hi ${o.contact.name},\n\n${msg || "Here's an update on your order."}\n\nCheck your order any time: ${link}\n\n— WAYS`)}
              >
                Email customer ✉
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function TranslationFields({
  name,
  desc,
  onName,
  onDesc,
}: {
  name: { es?: string; ht?: string };
  desc: { es?: string; ht?: string };
  onName: (v: { es?: string; ht?: string }) => void;
  onDesc: (v: { es?: string; ht?: string }) => void;
}) {
  return (
    <details className="rounded-xl border border-border p-4 sm:col-span-2">
      <summary className="cursor-pointer text-sm font-semibold">Translations (optional — English is used when blank)</summary>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <L label="Name — Español">
          <input className="field" value={name.es ?? ""} onChange={(e) => onName({ ...name, es: e.target.value })} />
        </L>
        <L label="Name — Kreyòl">
          <input className="field" value={name.ht ?? ""} onChange={(e) => onName({ ...name, ht: e.target.value })} />
        </L>
        <L label="Description — Español">
          <textarea rows={2} className="field" value={desc.es ?? ""} onChange={(e) => onDesc({ ...desc, es: e.target.value })} />
        </L>
        <L label="Description — Kreyòl">
          <textarea rows={2} className="field" value={desc.ht ?? ""} onChange={(e) => onDesc({ ...desc, ht: e.target.value })} />
        </L>
      </div>
    </details>
  );
}

/* ---------------- services ---------------- */

const blankService = (): Service => ({
  id: "",
  name: "",
  description: "",
  nameI18n: {},
  descriptionI18n: {},
  priceType: "fixed",
  price: 0,
  durationMin: 30,
  mode: "in-person",
  bookable: true,
  active: true,
  sort: 99,
});

function Services({ data }: { data: Data }) {
  const [editing, setEditing] = useState<Service | null>(null);
  const list = [...data.catalog.services].sort((a, b) => a.sort - b.sort);
  const priceLabel = (s: Service) => (s.priceType === "free" ? "Free" : s.priceType === "quote" ? "Price on request" : `${s.priceType === "from" ? "from " : ""}${money(s.price)}`);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <Panel title="Services" action={<button type="button" className="btn-gold !py-2.5" onClick={() => setEditing(blankService())}>+ Add service</button>}>
        <ul className="divide-y divide-border">
          {list.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setEditing(s)} className={`flex w-full items-center justify-between gap-4 py-3 text-left ${editing?.id === s.id ? "text-accent" : ""}`}>
                <span>
                  <span className="block font-semibold">{s.name}</span>
                  <span className="text-xs text-neutral-500">
                    {priceLabel(s)} · {s.durationMin} min · {s.mode}
                  </span>
                </span>
                {!s.active ? <span className="chip text-neutral-500">hidden</span> : !s.bookable ? <span className="chip">not bookable</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      {editing ? <ServiceForm key={editing.id || "new"} initial={editing} onDone={() => setEditing(null)} /> : <Hint text="Pick a service to edit, or add a new one." />}
    </div>
  );
}

function ServiceForm({ initial, onDone }: { initial: Service; onDone: () => void }) {
  const refresh = useRefresh();
  const [s, setS] = useState<Service>(initial);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Service>) => setS((x) => ({ ...x, ...patch }));
  return (
    <Panel title={initial.id ? "Edit service" : "New service"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <L label="Name" className="sm:col-span-2">
          <input className="field" value={s.name} onChange={(e) => set({ name: e.target.value })} />
        </L>
        <L label="Description" className="sm:col-span-2">
          <textarea rows={2} className="field" value={s.description} onChange={(e) => set({ description: e.target.value })} />
        </L>
        <L label="Pricing">
          <select className="field" value={s.priceType} onChange={(e) => set({ priceType: e.target.value as Service["priceType"] })}>
            <option value="fixed">Fixed price</option>
            <option value="from">Starting at (“from”)</option>
            <option value="quote">Price on request</option>
            <option value="free">Free</option>
          </select>
        </L>
        <L label="Price ($)">
          <input type="number" min={0} step="0.01" className="field" disabled={s.priceType === "quote" || s.priceType === "free"} value={s.price} onChange={(e) => set({ price: num(e.target.value) })} />
        </L>
        <L label="Length (minutes)">
          <input type="number" min={5} step={5} className="field" value={s.durationMin} onChange={(e) => set({ durationMin: Math.max(5, Math.floor(num(e.target.value))) })} />
        </L>
        <L label="Where">
          <select className="field" value={s.mode} onChange={(e) => set({ mode: e.target.value as Service["mode"] })}>
            <option value="in-person">In person</option>
            <option value="virtual">Virtual</option>
            <option value="both">Either</option>
          </select>
        </L>
        <L label="Sort order">
          <input type="number" min={0} className="field" value={s.sort} onChange={(e) => set({ sort: Math.floor(num(e.target.value)) })} />
        </L>
        <TranslationFields name={s.nameI18n ?? {}} desc={s.descriptionI18n ?? {}} onName={(v) => set({ nameI18n: v })} onDesc={(v) => set({ descriptionI18n: v })} />
        <div className="flex flex-wrap gap-6 sm:col-span-2">
          <Toggle checked={s.active} onChange={(v) => set({ active: v })} label="Show on site" />
          <Toggle checked={s.bookable} onChange={(v) => set({ bookable: v })} label="Bookable online" />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-gold !py-2.5"
            disabled={busy || !s.name.trim()}
            onClick={async () => {
              setBusy(true);
              await adminSaveService({ data: s });
              await refresh();
              setBusy(false);
              onDone();
            }}
          >
            {busy ? "Saving…" : "Save service"}
          </button>
          <button type="button" className="btn-ghost !py-2.5" onClick={onDone}>
            Cancel
          </button>
        </div>
        {initial.id ? (
          <button
            type="button"
            className="text-xs text-red-300 hover:underline"
            onClick={async () => {
              if (!confirm(`Delete “${initial.name}”? Existing bookings keep their details.`)) return;
              await adminDeleteService({ data: { id: initial.id } });
              await refresh();
              onDone();
            }}
          >
            Delete service
          </button>
        ) : null}
      </div>
    </Panel>
  );
}

/* ---------------- pricing ---------------- */

function PricingEditor({ data }: { data: Data }) {
  const refresh = useRefresh();
  const [p, setP] = useState<Pricing>(data.catalog.pricing);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const dirty = JSON.stringify(p) !== JSON.stringify(data.catalog.pricing);
  const example = useMemo(() => {
    const m = p.materials["14k"];
    return m.base + m.pricePerTooth * 6;
  }, [p]);

  return (
    <div className="space-y-6">
      <Panel title="Custom studio pricing">
        <p className="mb-4 text-sm text-neutral-400">
          Custom price = metal base + (price per tooth × teeth) + finish add-on + mold kit (if chosen). Example: 6 teeth in 14K = {money(example)} before finish.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-[11px] uppercase tracking-[0.14em] text-neutral-500">
              <tr>
                <th className="py-2">Metal</th>
                <th>Base ($)</th>
                <th>Per tooth ($)</th>
                <th>Offered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(Object.keys(p.materials) as (keyof Pricing["materials"])[]).map((k) => (
                <tr key={k}>
                  <td className="py-2 pr-3">
                    <input className="field" value={p.materials[k].name} onChange={(e) => setP({ ...p, materials: { ...p.materials, [k]: { ...p.materials[k], name: e.target.value } } })} />
                  </td>
                  <td className="pr-3">
                    <input type="number" min={0} className="field" value={p.materials[k].base} onChange={(e) => setP({ ...p, materials: { ...p.materials, [k]: { ...p.materials[k], base: num(e.target.value) } } })} />
                  </td>
                  <td className="pr-3">
                    <input type="number" min={0} className="field" value={p.materials[k].pricePerTooth} onChange={(e) => setP({ ...p, materials: { ...p.materials, [k]: { ...p.materials[k], pricePerTooth: num(e.target.value) } } })} />
                  </td>
                  <td>
                    <Toggle checked={p.materials[k].active} onChange={(v) => setP({ ...p, materials: { ...p.materials, [k]: { ...p.materials[k], active: v } } })} label="" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Finishes & add-ons">
        <div className="grid gap-3 md:grid-cols-2">
          {(Object.keys(p.finishes) as (keyof Pricing["finishes"])[]).map((k) => (
            <div key={k} className="flex items-center gap-3 rounded-xl border border-border p-3">
              <input className="field flex-1" value={p.finishes[k].name} onChange={(e) => setP({ ...p, finishes: { ...p.finishes, [k]: { ...p.finishes[k], name: e.target.value } } })} />
              <input type="number" min={0} className="field !w-28" aria-label="Add-on price" value={p.finishes[k].addon} onChange={(e) => setP({ ...p, finishes: { ...p.finishes, [k]: { ...p.finishes[k], addon: num(e.target.value) } } })} />
              <Toggle checked={p.finishes[k].active} onChange={(v) => setP({ ...p, finishes: { ...p.finishes, [k]: { ...p.finishes[k], active: v } } })} label="" />
            </div>
          ))}
        </div>
        <div className="mt-5 max-w-xs">
          <L label="Mold kit fee in the custom studio ($)">
            <input type="number" min={0} className="field" value={p.impressionKitFee} onChange={(e) => setP({ ...p, impressionKitFee: num(e.target.value) })} />
          </L>
        </div>
      </Panel>
      <SaveBar
        dirty={dirty}
        busy={busy}
        msg={msg}
        onSave={async () => {
          setBusy(true);
          setMsg("");
          try {
            await adminSavePricing({ data: p });
            await refresh();
            setMsg("Saved — the site now shows these prices.");
          } catch {
            setMsg("Couldn't save. Check that every field has a value.");
          }
          setBusy(false);
        }}
      />
    </div>
  );
}

/* ---------------- business settings ---------------- */

function BusinessEditor({ data }: { data: Data }) {
  const refresh = useRefresh();
  const [s, setS] = useState<BusinessSettings>(data.catalog.settings);
  const [slots, setSlots] = useState(data.catalog.settings.booking.slotTimes.join(", "));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const next = { ...s, booking: { ...s.booking, slotTimes: slots.split(/[,\s]+/).filter((x) => /^\d{2}:\d{2}$/.test(x)) } };
  const dirty = JSON.stringify(next) !== JSON.stringify(data.catalog.settings);
  const sub = <K extends keyof BusinessSettings>(k: K, patch: Partial<BusinessSettings[K]>) => setS((x) => ({ ...x, [k]: { ...(x[k] as object), ...patch } }));

  return (
    <div className="space-y-6">
      <Panel title="Brand">
        <div className="grid gap-4 md:grid-cols-2">
          <L label="Business name">
            <input className="field" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
          </L>
          <L label="Tagline">
            <input className="field" value={s.tagline} onChange={(e) => setS({ ...s, tagline: e.target.value })} />
          </L>
          <L label="Announcement bar (leave blank to hide)" className="md:col-span-2">
            <input className="field" placeholder="e.g. Holiday orders close Dec 10 — book your mold now" value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} />
          </L>
        </div>
      </Panel>

      <Panel title="About us">
        <div className="grid gap-4 md:grid-cols-2">
          <L label="Headline" className="md:col-span-2">
            <input className="field" value={s.about.headline} onChange={(e) => sub("about", { headline: e.target.value })} />
          </L>
          <L label="Story (large quote)" className="md:col-span-2">
            <textarea rows={3} className="field" value={s.about.story} onChange={(e) => sub("about", { story: e.target.value })} />
          </L>
          <L label="More about us" className="md:col-span-2">
            <textarea rows={4} className="field" value={s.about.body} onChange={(e) => sub("about", { body: e.target.value })} />
          </L>
          {(["mission", "vision", "craft", "culture"] as const).map((k) => (
            <L key={k} label={k[0].toUpperCase() + k.slice(1)}>
              <textarea rows={2} className="field" value={s.about[k]} onChange={(e) => sub("about", { [k]: e.target.value })} />
            </L>
          ))}
        </div>
      </Panel>

      <Panel title="Contact & location">
        <div className="grid gap-4 md:grid-cols-2">
          <L label="Email">
            <input type="email" className="field" value={s.contact.email} onChange={(e) => sub("contact", { email: e.target.value })} />
          </L>
          <L label="Phone">
            <input className="field" value={s.contact.phone} onChange={(e) => sub("contact", { phone: e.target.value })} />
          </L>
          <L label="Instagram handle">
            <input className="field" value={s.contact.instagram} onChange={(e) => sub("contact", { instagram: e.target.value })} />
          </L>
          <L label="City / area">
            <input className="field" value={s.contact.city} onChange={(e) => sub("contact", { city: e.target.value })} />
          </L>
          <L label="Street address (leave blank for appointment-only)">
            <input className="field" value={s.contact.address} onChange={(e) => sub("contact", { address: e.target.value })} />
          </L>
          <L label="Map link (https://…)">
            <input className="field" value={s.contact.mapUrl} onChange={(e) => sub("contact", { mapUrl: e.target.value })} />
          </L>
        </div>
      </Panel>

      <Panel title="Hours & booking">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {s.hours
            .slice()
            .sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7))
            .map((h) => (
              <div key={h.day} className="rounded-xl border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{DAY_NAMES.en[h.day]}</span>
                  <Toggle checked={!h.closed} onChange={(v) => setS({ ...s, hours: s.hours.map((x) => (x.day === h.day ? { ...x, closed: !v } : x)) })} label={h.closed ? "Closed" : "Open"} />
                </div>
                {!h.closed ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input type="time" className="field !px-2 !py-1.5 [color-scheme:dark]" value={h.open} onChange={(e) => setS({ ...s, hours: s.hours.map((x) => (x.day === h.day ? { ...x, open: e.target.value } : x)) })} />
                    <span className="text-neutral-500">–</span>
                    <input type="time" className="field !px-2 !py-1.5 [color-scheme:dark]" value={h.close} onChange={(e) => setS({ ...s, hours: s.hours.map((x) => (x.day === h.day ? { ...x, close: e.target.value } : x)) })} />
                  </div>
                ) : null}
              </div>
            ))}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <L label="Appointment start times (24h, comma-separated)" className="md:col-span-2">
            <input className="field" value={slots} onChange={(e) => setSlots(e.target.value)} />
          </L>
          <L label="Earliest booking (days from today)">
            <input type="number" min={0} className="field" value={s.booking.leadDays} onChange={(e) => sub("booking", { leadDays: Math.floor(num(e.target.value)) })} />
          </L>
          <L label="Latest booking (days ahead)">
            <input type="number" min={1} className="field" value={s.booking.maxDaysAhead} onChange={(e) => sub("booking", { maxDaysAhead: Math.max(1, Math.floor(num(e.target.value))) })} />
          </L>
          <L label="Time zone">
            <input className="field" value={s.booking.timezone} onChange={(e) => sub("booking", { timezone: e.target.value })} />
          </L>
          <L label="Confirmation promise">
            <input className="field" value={s.booking.confirmWithinText} onChange={(e) => sub("booking", { confirmWithinText: e.target.value })} />
          </L>
        </div>
      </Panel>

      <Panel title="Payments">
        <div className="grid gap-4 md:grid-cols-2">
          <L label="Deposit for made-to-order & custom pieces (%)">
            <input type="number" min={0} max={100} className="field" value={s.payments.depositPercent} onChange={(e) => sub("payments", { depositPercent: Math.min(100, Math.max(0, Math.floor(num(e.target.value)))) })} />
          </L>
          <div className="flex items-end pb-2">
            <Toggle checked={s.payments.acceptOnline} onChange={(v) => sub("payments", { acceptOnline: v })} label={data.stripe ? "Take card payments online (Stripe)" : "Take card payments online (needs Stripe key)"} />
          </div>
          <L label="Payment instructions when card payment is off" className="md:col-span-2">
            <textarea rows={2} className="field" value={s.payments.manualInstructions} onChange={(e) => sub("payments", { manualInstructions: e.target.value })} />
          </L>
        </div>
      </Panel>

      <Panel title="Policies">
        <div className="grid gap-4 md:grid-cols-2">
          {(["shipping", "returns", "warranty", "privacy"] as const).map((k) => (
            <L key={k} label={k[0].toUpperCase() + k.slice(1)}>
              <textarea rows={3} className="field" value={s.policies[k]} onChange={(e) => sub("policies", { [k]: e.target.value })} />
            </L>
          ))}
        </div>
      </Panel>

      <Panel title="Support & FAQ" action={<button type="button" className="chip hover:border-accent" onClick={() => sub("support", { faq: [...s.support.faq, { q: "", a: "" }] })}>+ Add question</button>}>
        <L label="Response-time promise">
          <input className="field" value={s.support.responseTimeText} onChange={(e) => sub("support", { responseTimeText: e.target.value })} />
        </L>
        <div className="mt-4 space-y-3">
          {s.support.faq.map((f, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-border p-3 md:grid-cols-[1fr_1.5fr_auto]">
              <input className="field" placeholder="Question" value={f.q} onChange={(e) => sub("support", { faq: s.support.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
              <textarea rows={2} className="field" placeholder="Answer" value={f.a} onChange={(e) => sub("support", { faq: s.support.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
              <button type="button" className="text-xs text-red-300 hover:underline" onClick={() => sub("support", { faq: s.support.faq.filter((_, j) => j !== i) })}>
                Remove
              </button>
            </div>
          ))}
        </div>
      </Panel>

      <SaveBar
        dirty={dirty}
        busy={busy}
        msg={msg}
        onSave={async () => {
          setBusy(true);
          setMsg("");
          try {
            await adminSaveSettings({ data: { ...next, support: { ...next.support, faq: next.support.faq.filter((f) => f.q.trim() && f.a.trim()) } } });
            await refresh();
            setMsg("Saved — live on the site.");
          } catch {
            setMsg("Couldn't save. Check emails and links are valid (links must start with https://).");
          }
          setBusy(false);
        }}
      />
    </div>
  );
}

/* ---------------- inbox ---------------- */

function Inbox({ data }: { data: Data }) {
  const [filter, setFilter] = useState<Ticket["status"] | "all">("open");
  const list = data.tickets.filter((t) => filter === "all" || t.status === filter);
  return (
    <Panel
      title="Inbox"
      action={
        <div className="flex gap-1">
          {(["open", "answered", "closed", "all"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`chip ${filter === f ? "border-accent text-accent" : ""}`}>
              {f}
            </button>
          ))}
        </div>
      }
    >
      {list.length === 0 ? <p className="text-sm text-neutral-500">No messages.</p> : null}
      <div className="space-y-3">
        {list.map((t) => (
          <TicketCard key={t.id} t={t} />
        ))}
      </div>
    </Panel>
  );
}

function TicketCard({ t }: { t: Ticket }) {
  const refresh = useRefresh();
  const [note, setNote] = useState(t.ownerNote);
  const set = async (patch: { status?: Ticket["status"]; ownerNote?: string }) => {
    await adminTicket({ data: { id: t.id, ...patch } });
    await refresh();
  };
  return (
    <article className="rounded-2xl border border-border bg-white/[0.015] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            {t.topic} <span className="font-normal text-neutral-500">· {t.ref}</span>
          </p>
          <p className="text-sm text-neutral-400">
            {t.name} ·{" "}
            <a href={`mailto:${t.email}`} className="text-accent hover:underline">
              {t.email}
            </a>
            {t.orderRef ? ` · re ${t.orderRef}` : ""} · {new Date(t.createdAt).toLocaleString()}
          </p>
        </div>
        <StatusPill tone={statusTone(t.status)}>{t.status}</StatusPill>
      </div>
      <p className="mt-3 whitespace-pre-line rounded-xl bg-white/[0.03] p-3 text-sm text-neutral-200">{t.message}</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <L label="Private note" className="min-w-60 flex-1">
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== t.ownerNote && set({ ownerNote: note })} />
        </L>
        <a
          className="btn-gold !py-2.5"
          href={mailto(t.email, `Re: ${t.topic} (${t.ref})`, `Hi ${t.name},\n\n\n\n— WAYS\n\n> ${t.message.split("\n").join("\n> ")}`)}
          onClick={() => t.status === "open" && void set({ status: "answered" })}
        >
          Reply by email ✉
        </a>
        {t.status !== "closed" ? (
          <button type="button" className="btn-ghost !py-2.5" onClick={() => set({ status: "closed" })}>
            Close
          </button>
        ) : (
          <button type="button" className="btn-ghost !py-2.5" onClick={() => set({ status: "open" })}>
            Reopen
          </button>
        )}
      </div>
    </article>
  );
}
