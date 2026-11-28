import { useMemo, useState, type ReactNode } from "react";
import { StatusPill, statusTone } from "@/components/shop/ui";
import { formatDate, formatTime } from "@/lib/i18n";
import { adminSaveDashboard } from "@/lib/shop/api";
import { imageSrc } from "@/lib/shop/images";
import { money, productCover, totalStock, type DashboardLayout, type DashboardWidget } from "@/lib/shop/types";
import { ActivityList } from "./operations";
import { Empty, Toggle, fmtDay, statusLabel, useRefresh, type Data } from "./shared";

export type GoTab = (tab: string) => void;

const WIDGETS: Record<DashboardWidget, { title: string; note: string }> = {
  kpis: { title: "Key numbers", note: "Revenue, orders, average order, customers" },
  revenue: { title: "Revenue", note: "Money collected per day" },
  upcoming: { title: "Next 7 days", note: "Upcoming appointments" },
  recentOrders: { title: "Recent orders", note: "Latest orders and their status" },
  lowStock: { title: "Low stock", note: "Products running out" },
  topProducts: { title: "Top products", note: "Best sellers in the period" },
  activity: { title: "Latest activity", note: "What customers and you did" },
  newCustomers: { title: "New customers", note: "First-time customers in the period" },
  inbox: { title: "Messages", note: "Open support messages" },
  checklist: { title: "Setup checklist", note: "What's left to configure" },
};

const DAY = 864e5;

export function Overview({ data, go }: { data: Data; go: GoTab }) {
  const refresh = useRefresh();
  const [layout, setLayout] = useState<DashboardLayout>(data.layout);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const range = layout.range;
  const m = useMetrics(data, range);

  const persist = async (l: DashboardLayout) => {
    setLayout(l);
    setBusy(true);
    try {
      await adminSaveDashboard({ data: l });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const move = (i: number, d: -1 | 1) => {
    const w = [...layout.widgets];
    const j = i + d;
    if (j < 0 || j >= w.length) return;
    [w[i], w[j]] = [w[j], w[i]];
    setLayout({ ...layout, widgets: w });
  };

  const render: Record<DashboardWidget, () => ReactNode> = {
    kpis: () => (
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Kpi label="Collected" value={money(m.revenue)} delta={m.revenueDelta} />
        <Kpi label="Orders" value={m.orders} delta={m.ordersDelta} onClick={() => go("Orders")} />
        <Kpi label="Average order" value={money(Math.round(m.aov))} />
        <Kpi label="New customers" value={m.newCustomers.length} onClick={() => go("Customers")} />
        <Kpi label="Bookings to confirm" value={data.bookings.filter((b) => b.status === "pending").length} onClick={() => go("Bookings")} attention />
        <Kpi label="Awaiting payment" value={data.orders.filter((o) => o.status === "awaiting_payment").length} onClick={() => go("Orders")} attention />
        <Kpi label="Open messages" value={data.tickets.filter((t) => t.status === "open").length} onClick={() => go("Inbox")} attention />
        <Kpi label="Low / sold out" value={m.low.length} onClick={() => go("Inventory")} attention />
      </div>
    ),
    revenue: () => <RevenueChart days={m.days} />,
    upcoming: () =>
      m.upcoming.length === 0 ? (
        <Empty>No appointments in the next week.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {m.upcoming.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">
                  {formatDate("en", b.date)} · {formatTime(b.time)}
                </p>
                <p className="truncate text-neutral-400">
                  {b.serviceName} — {b.name}
                </p>
              </div>
              <StatusPill tone={statusTone(b.status)}>{statusLabel(b.status)}</StatusPill>
            </li>
          ))}
        </ul>
      ),
    recentOrders: () =>
      data.orders.length === 0 ? (
        <Empty>No orders yet.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {data.orders.slice(0, 6).map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {o.ref} <span className="font-normal text-neutral-500">· {o.contact.name}</span>
                </p>
                <p className="truncate text-xs text-neutral-500">{o.items.map((i) => i.name).join(", ")}</p>
              </div>
              <div className="text-right">
                <p className="tabular-nums">{money(o.subtotal)}</p>
                <StatusPill tone={statusTone(o.status)}>{statusLabel(o.status)}</StatusPill>
              </div>
            </li>
          ))}
        </ul>
      ),
    lowStock: () =>
      m.low.length === 0 ? (
        <Empty>Everything is well stocked.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {m.low.slice(0, 8).map(({ p, stock }) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
              <img src={imageSrc(productCover(p))} alt="" className="size-9 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className={`font-display text-xl ${stock === 0 ? "text-red-300" : "text-accent"}`}>{stock === 0 ? "Sold out" : stock}</span>
            </li>
          ))}
        </ul>
      ),
    topProducts: () =>
      m.top.length === 0 ? (
        <Empty>No sales in this period yet.</Empty>
      ) : (
        <ol className="space-y-2.5">
          {m.top.map((t, i) => (
            <li key={t.name} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate">
                  <span className="mr-2 text-neutral-500">{i + 1}</span>
                  {t.name}
                </span>
                <span className="shrink-0 tabular-nums text-neutral-400">
                  {t.units} sold · {money(t.value)}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(t.value / m.top[0].value) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      ),
    activity: () => <ActivityList items={data.activity.slice(0, 8)} />,
    newCustomers: () =>
      m.newCustomers.length === 0 ? (
        <Empty>No new customers in this period.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {m.newCustomers.slice(0, 8).map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0 truncate">
                {c.name || c.email}
                <span className="block truncate text-xs text-neutral-500">{c.email}</span>
              </span>
              <span className="shrink-0 text-xs text-neutral-500">{fmtDay(c.firstSeen)}</span>
            </li>
          ))}
        </ul>
      ),
    inbox: () => {
      const open = data.tickets.filter((t) => t.status === "open");
      return open.length === 0 ? (
        <Empty>Inbox zero.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {open.slice(0, 6).map((t) => (
            <li key={t.id} className="py-2.5 text-sm">
              <p className="font-semibold">
                {t.name} <span className="font-normal text-neutral-500">· {t.topic}</span>
              </p>
              <p className="line-clamp-1 text-xs text-neutral-500">{t.message}</p>
            </li>
          ))}
        </ul>
      );
    },
    checklist: () => {
      const s = data.catalog.settings;
      const items = [
        { ok: data.storage.ready && data.storage.kind !== "memory", label: `Saving data (${data.storage.kind})`, fix: "Connect a database — see STORE-SETUP.md" },
        { ok: data.stripe, label: "Card payments (Stripe)", fix: "Add STRIPE_SECRET_KEY to take payments online" },
        { ok: Boolean(s.contact.email && s.contact.phone), label: "Business email & phone", fix: "Business → Contact", tab: "Business" },
        { ok: Boolean(s.contact.address), label: "Studio address", fix: "Business → Contact", tab: "Business" },
        { ok: data.media.length > 0, label: "Your own photos uploaded", fix: "Media → upload", tab: "Media" },
        { ok: data.catalog.products.some((p) => p.active && (p.media?.length ?? 0) > 1), label: "A product with a full photo gallery", fix: "Products → add photos", tab: "Products" },
      ];
      return (
        <ul className="space-y-3 text-sm">
          {items.map((c) => (
            <li key={c.label} className="flex items-start gap-3">
              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] ${c.ok ? "bg-emerald-400/20 text-emerald-300" : "bg-accent/15 text-accent"}`}>{c.ok ? "✓" : "!"}</span>
              <span>
                {c.label}
                {!c.ok ? (
                  c.tab ? (
                    <button type="button" onClick={() => go(c.tab!)} className="block text-xs text-accent hover:underline">
                      {c.fix}
                    </button>
                  ) : (
                    <span className="block text-xs text-neutral-500">{c.fix}</span>
                  )
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      );
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">{greeting()}</h1>
          <p className="text-sm text-neutral-500">Here's how the business is doing.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border p-1">
            {([7, 30, 90] as const).map((r) => (
              <button key={r} type="button" disabled={busy} onClick={() => persist({ ...layout, range: r })} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${range === r ? "bg-accent text-accent-foreground" : "text-neutral-400"}`}>
                {r} days
              </button>
            ))}
          </div>
          {editing ? (
            <button type="button" className="btn-gold !py-2" disabled={busy} onClick={async () => (await persist(layout), setEditing(false))}>
              Done
            </button>
          ) : (
            <button type="button" className="btn-ghost !py-2" onClick={() => setEditing(true)}>
              Customize
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <section className="surface p-5">
          <p className="mb-4 text-sm text-neutral-400">Choose what you see, in what order, and which cards span the full width.</p>
          <ul className="space-y-2">
            {layout.widgets.map((w, i) => (
              <li key={w.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
                <div className="flex flex-col">
                  <button type="button" className="px-1 text-xs text-neutral-500 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    ▲
                  </button>
                  <button type="button" className="px-1 text-xs text-neutral-500 disabled:opacity-20" disabled={i === layout.widgets.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                    ▼
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{WIDGETS[w.id].title}</p>
                  <p className="text-xs text-neutral-500">{WIDGETS[w.id].note}</p>
                </div>
                <Toggle checked={w.wide} onChange={(v) => setLayout({ ...layout, widgets: layout.widgets.map((x) => (x.id === w.id ? { ...x, wide: v } : x)) })} label="Full width" />
                <Toggle checked={w.enabled} onChange={(v) => setLayout({ ...layout, widgets: layout.widgets.map((x) => (x.id === w.id ? { ...x, enabled: v } : x)) })} label="Show" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        {layout.widgets
          .filter((w) => w.enabled)
          .map((w) =>
            w.id === "kpis" ? (
              <div key={w.id} className={w.wide ? "lg:col-span-2" : ""}>
                {render.kpis()}
              </div>
            ) : (
              <section key={w.id} className={`surface p-5 sm:p-6 ${w.wide ? "lg:col-span-2" : ""}`}>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-2xl tracking-tight">{WIDGETS[w.id].title}</h2>
                  {["revenue", "topProducts", "newCustomers"].includes(w.id) ? <span className="text-xs text-neutral-500">last {range} days</span> : null}
                </div>
                {render[w.id]()}
              </section>
            ),
          )}
      </div>
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Kpi({ label, value, delta, onClick, attention }: { label: string; value: ReactNode; delta?: number | null; onClick?: () => void; attention?: boolean }) {
  const C = onClick ? "button" : "div";
  const zero = value === 0;
  return (
    <C type={onClick ? "button" : undefined} onClick={onClick} className={`surface min-w-0 p-3.5 text-left sm:p-5 ${onClick ? "transition-colors hover:!border-accent" : ""}`}>
      <p className="break-words text-[10px] uppercase tracking-[0.1em] text-neutral-400 sm:text-[11px] sm:tracking-[0.14em]">{label}</p>
      <p className={`mt-2 truncate font-display text-3xl sm:text-4xl ${attention && !zero ? "text-accent" : ""}`}>{value}</p>
      {delta !== undefined && delta !== null ? (
        <p className={`mt-1 text-xs ${delta >= 0 ? "text-emerald-300" : "text-red-300"}`}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(Math.round(delta * 100))}% vs previous period
        </p>
      ) : null}
    </C>
  );
}

function RevenueChart({ days }: { days: { day: string; amount: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.amount));
  const total = days.reduce((n, d) => n + d.amount, 0);
  const h = hover !== null ? days[hover] : null;
  const ticks = [max, max / 2, 0];
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="font-display text-3xl text-accent">{money(h ? h.amount : total)}</p>
        <p className="text-xs text-neutral-500">{h ? `${fmtDay(`${h.day}T12:00:00Z`)} · ${h.orders} orders` : "total in period"}</p>
      </div>
      <div className="flex gap-2">
        <div className="flex h-44 flex-col justify-between text-right text-[10px] tabular-nums text-neutral-600">
          {ticks.map((t, i) => (
            <span key={i}>{money(Math.round(t))}</span>
          ))}
        </div>
        <div className="relative flex h-44 flex-1 items-end gap-[2px] border-b border-l border-border pl-1" onMouseLeave={() => setHover(null)}>
          {days.map((d, i) => (
            <button
              key={d.day}
              type="button"
              aria-label={`${d.day}: ${money(d.amount)}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              className="group relative h-full flex-1"
            >
              <span
                className={`absolute inset-x-0 bottom-0 rounded-t-sm transition-colors ${hover === i ? "bg-accent" : d.amount ? "bg-accent/60" : "bg-white/5"}`}
                style={{ height: `${Math.max(d.amount ? 3 : 1, (d.amount / max) * 100)}%` }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-12 text-[10px] text-neutral-600">
        <span>{fmtDay(`${days[0]?.day}T12:00:00Z`)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function useMetrics(data: Data, range: number) {
  return useMemo(() => {
    const now = Date.now();
    const start = now - range * DAY;
    const prevStart = start - range * DAY;
    const inRange = (iso: string | undefined, a: number, b: number) => {
      if (!iso) return false;
      const t = Date.parse(iso);
      return t >= a && t < b;
    };
    const paid = data.orders.filter((o) => o.payment.paidAt && o.payment.paidAmount > 0);
    const revenue = paid.filter((o) => inRange(o.payment.paidAt, start, now + DAY)).reduce((n, o) => n + o.payment.paidAmount, 0);
    const prevRevenue = paid.filter((o) => inRange(o.payment.paidAt, prevStart, start)).reduce((n, o) => n + o.payment.paidAmount, 0);
    const live = data.orders.filter((o) => o.status !== "cancelled");
    const ordersNow = live.filter((o) => inRange(o.createdAt, start, now + DAY));
    const ordersPrev = live.filter((o) => inRange(o.createdAt, prevStart, start));
    const delta = (a: number, b: number) => (b > 0 ? (a - b) / b : null);

    const days: { day: string; amount: number; orders: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(now - i * DAY).toISOString().slice(0, 10);
      days.push({ day: d, amount: 0, orders: 0 });
    }
    const byDay = new Map(days.map((d) => [d.day, d]));
    for (const o of paid) {
      const d = byDay.get(o.payment.paidAt!.slice(0, 10));
      if (d) d.amount += o.payment.paidAmount;
    }
    for (const o of ordersNow) {
      const d = byDay.get(o.createdAt.slice(0, 10));
      if (d) d.orders++;
    }

    const sold = new Map<string, { name: string; units: number; value: number }>();
    for (const o of ordersNow) {
      for (const it of o.items) {
        const key = it.name;
        const s = sold.get(key) ?? { name: it.name, units: 0, value: 0 };
        s.units += it.qty;
        s.value += it.unitPrice * it.qty;
        sold.set(key, s);
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const week = new Date(now + 7 * DAY).toISOString().slice(0, 10);

    return {
      revenue,
      revenueDelta: delta(revenue, prevRevenue),
      orders: ordersNow.length,
      ordersDelta: delta(ordersNow.length, ordersPrev.length),
      aov: ordersNow.length ? ordersNow.reduce((n, o) => n + o.subtotal, 0) / ordersNow.length : 0,
      days,
      top: [...sold.values()].sort((a, b) => b.value - a.value).slice(0, 6),
      newCustomers: data.customers.filter((c) => inRange(c.firstSeen, start, now + DAY)),
      low: data.catalog.products
        .map((p) => ({ p, stock: totalStock(p) }))
        .filter((x): x is { p: (typeof data.catalog.products)[number]; stock: number } => x.stock !== null && x.stock <= (x.p.lowStockAt ?? 3))
        .sort((a, b) => a.stock - b.stock),
      upcoming: data.bookings
        .filter((b) => (b.status === "confirmed" || b.status === "pending") && b.date >= today && b.date <= week)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    };
  }, [data, range]);
}
