import { useMemo, useState } from "react";
import { StatusPill, statusTone } from "@/components/shop/ui";
import { adminAdjustStock, adminSaveCustomer, adminSetTracking } from "@/lib/shop/api";
import { imageSrc } from "@/lib/shop/images";
import { money, productCover, totalStock, type Activity, type Product } from "@/lib/shop/types";
import { Empty, L, Panel, Toggle, downloadCsv, fmtDateTime, fmtDay, mailto, statusLabel, useRefresh, type Data } from "./shared";

/* ================= inventory ================= */

type Row = { product: Product; variantId?: string; label: string; sku: string; stock: number | null; price: number };

function rowsFor(products: Product[]): Row[] {
  const out: Row[] = [];
  for (const p of products) {
    if (p.variants?.length) {
      for (const v of p.variants) out.push({ product: p, variantId: v.id, label: v.name, sku: v.sku || p.sku || "", stock: v.stock, price: v.price ?? p.price });
    } else out.push({ product: p, label: "", sku: p.sku ?? "", stock: p.stock, price: p.price });
  }
  return out;
}

export function Inventory({ data }: { data: Data }) {
  const [filter, setFilter] = useState<"tracked" | "low" | "out" | "all">("tracked");
  const [q, setQ] = useState("");
  const rows = useMemo(() => rowsFor(data.catalog.products), [data.catalog.products]);
  const low = (r: Row) => r.stock !== null && r.stock > 0 && r.stock <= (r.product.lowStockAt ?? 3);
  const list = rows
    .filter((r) => (filter === "tracked" ? r.stock !== null : filter === "low" ? low(r) : filter === "out" ? r.stock === 0 : true))
    .filter((r) => !q || `${r.product.name} ${r.label} ${r.sku}`.toLowerCase().includes(q.toLowerCase()));
  const tracked = rows.filter((r) => r.stock !== null);
  const units = tracked.reduce((n, r) => n + (r.stock ?? 0), 0);
  const value = tracked.reduce((n, r) => n + (r.stock ?? 0) * r.price, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini label="Units in stock" value={units} />
        <Mini label="Retail value in stock" value={money(value)} />
        <Mini label="Running low" value={rows.filter(low).length} tone={rows.some(low) ? "warn" : undefined} onClick={() => setFilter("low")} />
        <Mini label="Sold out" value={rows.filter((r) => r.stock === 0).length} tone={rows.some((r) => r.stock === 0) ? "bad" : undefined} onClick={() => setFilter("out")} />
      </div>
      <Panel
        title="Inventory"
        action={
          <button
            type="button"
            className="btn-ghost !py-2.5"
            onClick={() =>
              downloadCsv(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, [
                ["Product", "Option", "SKU", "Stock", "Price", "Live"],
                ...rows.map((r) => [r.product.name, r.label, r.sku, r.stock === null ? "unlimited" : r.stock, r.price, r.product.active ? "yes" : "no"]),
              ])
            }
          >
            Export CSV
          </button>
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <input className="field !w-auto flex-1 !rounded-full !py-2" placeholder="Search product, option or SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
          {(
            [
              ["tracked", "Tracked"],
              ["low", "Low"],
              ["out", "Sold out"],
              ["all", "Everything"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={`chip ${filter === k ? "border-accent text-accent" : ""}`}>
              {label}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <Empty>{filter === "tracked" ? "No products track stock yet. Switch a product to tracked under “Everything”." : "Nothing here."}</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((r) => (
              <StockRow key={`${r.product.id}:${r.variantId ?? ""}`} row={r} low={low(r)} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function StockRow({ row: r, low }: { row: Row; low: boolean }) {
  const refresh = useRefresh();
  const [value, setValue] = useState(String(r.stock ?? ""));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function apply(mode: "set" | "add", n: number) {
    setBusy(true);
    await adminAdjustStock({ data: { productId: r.product.id, variantId: r.variantId, mode, value: n, reason: reason.trim() } });
    setReason("");
    await refresh();
    setBusy(false);
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <img src={imageSrc(productCover(r.product))} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
      <div className="min-w-[10rem] flex-1">
        <p className="font-semibold">
          {r.product.name}
          {r.label ? <span className="font-normal text-neutral-400"> — {r.label}</span> : null}
        </p>
        <p className="text-xs text-neutral-500">
          {r.sku || "no SKU"} · {money(r.price)}
          {!r.product.active ? " · draft" : ""}
        </p>
      </div>
      {r.stock === null ? (
        <>
          <span className="text-sm text-neutral-500">Unlimited / made to order</span>
          <button
            type="button"
            className="chip hover:border-accent"
            onClick={async () => {
              await adminSetTracking({ data: { productId: r.product.id, variantId: r.variantId, tracked: true } });
              await refresh();
            }}
          >
            Track stock
          </button>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`w-14 text-right font-display text-2xl tabular-nums ${r.stock === 0 ? "text-red-300" : low ? "text-accent" : ""}`}>{r.stock}</span>
          <button type="button" className="chip" disabled={busy || r.stock === 0} onClick={() => apply("add", -1)} aria-label="Remove one">
            −1
          </button>
          <button type="button" className="chip" disabled={busy} onClick={() => apply("add", 1)} aria-label="Add one">
            +1
          </button>
          <input className="field !w-20 !py-1.5" type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} aria-label="New stock count" />
          <input className="field !w-36 !py-1.5" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button type="button" className="btn-gold !px-4 !py-1.5" disabled={busy || value === "" || Number(value) === r.stock} onClick={() => apply("set", Math.max(0, Math.floor(Number(value))))}>
            Set
          </button>
        </div>
      )}
    </li>
  );
}

function Mini({ label, value, tone, onClick }: { label: string; value: React.ReactNode; tone?: "warn" | "bad"; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C type={onClick ? "button" : undefined} onClick={onClick} className={`surface min-w-0 p-4 text-left sm:p-5 ${onClick ? "hover:!border-accent" : ""}`}>
      <p className="break-words text-[10px] uppercase tracking-[0.1em] text-neutral-400 sm:text-xs sm:tracking-[0.14em]">{label}</p>
      <p className={`mt-2 truncate font-display text-3xl sm:text-4xl ${tone === "bad" ? "text-red-300" : tone === "warn" ? "text-accent" : ""}`}>{value}</p>
    </C>
  );
}

/* ================= customers ================= */

type Customer = Data["customers"][number];

export function Customers({ data }: { data: Data }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "spent" | "orders" | "name">("recent");
  const [seg, setSeg] = useState<"all" | "vip" | "buyers" | "bookers" | "repeat">("all");
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const out = data.customers
      .filter((c) => {
        if (seg === "vip") return c.record?.vip;
        if (seg === "buyers") return c.spent > 0;
        if (seg === "bookers") return c.bookings > 0;
        if (seg === "repeat") return c.orders > 1;
        return true;
      })
      .filter((c) => !q || `${c.name} ${c.email} ${c.phone} ${c.instagram} ${(c.record?.tags ?? []).join(" ")}`.toLowerCase().includes(q.toLowerCase()));
    const by = {
      recent: (a: Customer, b: Customer) => b.lastSeen.localeCompare(a.lastSeen),
      spent: (a: Customer, b: Customer) => b.spent - a.spent,
      orders: (a: Customer, b: Customer) => b.orders - a.orders,
      name: (a: Customer, b: Customer) => a.name.localeCompare(b.name),
    }[sort];
    return out.sort(by);
  }, [data.customers, q, sort, seg]);

  const current = open ? data.customers.find((c) => c.id === open) : null;
  if (current) return <CustomerDetail data={data} c={current} onBack={() => setOpen(null)} />;

  const total = data.customers.reduce((n, c) => n + c.spent, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini label="Customers" value={data.customers.length} />
        <Mini label="Paying customers" value={data.customers.filter((c) => c.spent > 0).length} />
        <Mini label="Repeat buyers" value={data.customers.filter((c) => c.orders > 1).length} />
        <Mini label="Average spend" value={money(Math.round(total / Math.max(1, data.customers.filter((c) => c.spent > 0).length)))} />
      </div>
      <Panel
        title="Customers"
        action={
          <button
            type="button"
            className="btn-ghost !py-2.5"
            onClick={() =>
              downloadCsv(`customers-${new Date().toISOString().slice(0, 10)}.csv`, [
                ["Name", "Email", "Phone", "Instagram", "Orders", "Bookings", "Collected", "First seen", "Last seen", "Tags", "VIP"],
                ...list.map((c) => [c.name, c.email, c.phone, c.instagram, c.orders, c.bookings, c.spent, c.firstSeen.slice(0, 10), c.lastSeen.slice(0, 10), (c.record?.tags ?? []).join("; "), c.record?.vip ? "yes" : ""]),
              ])
            }
          >
            Export CSV
          </button>
        }
      >
        <p className="-mt-2 mb-4 text-xs text-neutral-500">Built automatically from orders, bookings and messages (matched by email).</p>
        <div className="mb-4 flex flex-wrap gap-2">
          <input className="field !w-auto flex-1 !rounded-full !py-2" placeholder="Search name, email, phone, tag…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field !w-auto !rounded-full !py-2" value={seg} onChange={(e) => setSeg(e.target.value as typeof seg)}>
            <option value="all">Everyone</option>
            <option value="vip">VIP</option>
            <option value="buyers">Has paid</option>
            <option value="repeat">Repeat buyers</option>
            <option value="bookers">Booked appointments</option>
          </select>
          <select className="field !w-auto !rounded-full !py-2" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="recent">Most recent</option>
            <option value="spent">Top spenders</option>
            <option value="orders">Most orders</option>
            <option value="name">Name</option>
          </select>
        </div>
        {list.length === 0 ? (
          <Empty>No customers yet — they appear here after their first order, booking or message.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setOpen(c.id)} className="flex w-full items-center gap-4 py-3 text-left hover:text-accent">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/15 font-semibold text-accent">{(c.name || c.email)[0]?.toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {c.name || c.email}
                      {c.record?.vip ? <span className="ml-2 text-xs text-accent">★ VIP</span> : null}
                    </span>
                    <span className="block truncate text-xs text-neutral-500">
                      {c.email}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </span>
                  </span>
                  <span className="hidden text-right text-xs text-neutral-500 sm:block">
                    {c.orders} orders · {c.bookings} bookings
                    <br />
                    last {fmtDay(c.lastSeen)}
                  </span>
                  <span className="w-20 text-right font-display text-xl text-accent">{money(c.spent)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function CustomerDetail({ data, c, onBack }: { data: Data; c: Customer; onBack: () => void }) {
  const refresh = useRefresh();
  const [tags, setTags] = useState((c.record?.tags ?? []).join(", "));
  const [note, setNote] = useState(c.record?.note ?? "");
  const [vip, setVip] = useState(c.record?.vip ?? false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const id = c.id;
  const orders = data.orders.filter((o) => o.contact.email.trim().toLowerCase() === id);
  const bookings = data.bookings.filter((b) => b.email.trim().toLowerCase() === id);
  const tickets = data.tickets.filter((t) => t.email.trim().toLowerCase() === id);
  const activity = data.activity.filter((a) => a.email === id).slice(0, 30);

  return (
    <div className="space-y-6">
      <button type="button" className="text-sm text-neutral-400 hover:text-foreground" onClick={onBack}>
        ← All customers
      </button>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Panel title={c.name || c.email}>
            <div className="grid gap-4 sm:grid-cols-4">
              <Mini label="Collected" value={money(c.spent)} />
              <Mini label="Order value" value={money(c.ordered)} />
              <Mini label="Orders" value={c.orders} />
              <Mini label="Bookings" value={c.bookings} />
            </div>
            <dl className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Info k="Email" v={<a className="text-accent hover:underline" href={mailto(c.email, `Hi ${c.name.split(" ")[0] || ""}`, "")}>{c.email}</a>} />
              <Info k="Phone" v={c.phone ? <a className="text-accent hover:underline" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a> : "—"} />
              <Info k="Instagram" v={c.instagram ? <a className="text-accent hover:underline" href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noreferrer">@{c.instagram.replace(/^@/, "")}</a> : "—"} />
              <Info k="Address" v={c.address || "—"} />
              <Info k="Customer since" v={fmtDay(c.firstSeen)} />
              <Info k="Last activity" v={fmtDay(c.lastSeen)} />
            </dl>
          </Panel>
          <Panel title="Orders">
            {orders.length === 0 ? (
              <Empty>No orders.</Empty>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span>
                      <span className="font-semibold">{o.ref}</span> <span className="text-neutral-500">· {fmtDay(o.createdAt)}</span>
                      <span className="block text-xs text-neutral-500">{o.items.map((i) => `${i.qty}× ${i.name}${i.variantName ? ` (${i.variantName})` : ""}`).join(", ")}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums">{money(o.subtotal)}</span>
                      <StatusPill tone={statusTone(o.status)}>{statusLabel(o.status)}</StatusPill>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Bookings & messages">
            {bookings.length + tickets.length === 0 ? (
              <Empty>None.</Empty>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {bookings.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span>
                      {b.serviceName} <span className="text-neutral-500">· {b.date} {b.time}</span>
                    </span>
                    <StatusPill tone={statusTone(b.status)}>{statusLabel(b.status)}</StatusPill>
                  </li>
                ))}
                {tickets.map((t) => (
                  <li key={t.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span>
                        Message: {t.topic} <span className="text-neutral-500">· {fmtDay(t.createdAt)}</span>
                      </span>
                      <StatusPill tone={statusTone(t.status)}>{t.status}</StatusPill>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{t.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Notes">
            <div className="space-y-4">
              <Toggle checked={vip} onChange={setVip} label="VIP customer" />
              <L label="Tags (comma separated)">
                <input className="field" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="wholesale, influencer, referral" />
              </L>
              <L label="Private notes (only you see these)">
                <textarea rows={6} className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ring size, preferences, follow-ups…" />
              </L>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="btn-gold !py-2.5"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await adminSaveCustomer({ data: { email: c.email, tags: tags.split(","), note, vip } });
                    await refresh();
                    setBusy(false);
                    setMsg("Saved");
                    setTimeout(() => setMsg(""), 1500);
                  }}
                >
                  {busy ? "Saving…" : "Save notes"}
                </button>
                <span className="text-xs text-emerald-300">{msg}</span>
              </div>
            </div>
          </Panel>
          <Panel title="Timeline">
            <ActivityList items={activity} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-neutral-500">{k}</dt>
      <dd className="min-w-0 break-words">{v}</dd>
    </div>
  );
}

/* ================= activity ================= */

const KIND_GROUPS: Record<string, string[]> = {
  Orders: ["order.created", "order.paid", "order.updated"],
  Bookings: ["booking.created", "booking.cancelled", "booking.updated"],
  Messages: ["ticket.created", "ticket.updated"],
  Catalog: ["product.saved", "product.deleted", "inventory.adjusted"],
  Site: ["media.uploaded", "media.deleted", "content.saved", "settings.saved"],
  Account: ["admin.login", "customer.updated"],
};

const ICON: Record<string, string> = { order: "◈", booking: "◷", ticket: "✉", product: "▣", inventory: "▤", media: "▧", content: "✎", settings: "⚙", customer: "☺", admin: "⚿" };

export function ActivityList({ items }: { items: Activity[] }) {
  if (!items.length) return <Empty>Nothing yet.</Empty>;
  return (
    <ol className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3 text-sm">
          <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${a.actor === "customer" ? "bg-accent/15 text-accent" : "bg-white/10 text-neutral-300"}`}>{ICON[a.kind.split(".")[0]] ?? "•"}</span>
          <span className="min-w-0 flex-1">
            <span className="block break-words">{a.summary}</span>
            <span className="text-[11px] text-neutral-500">
              {fmtDateTime(a.at)} · {a.actor === "owner" ? "you" : a.actor}
              {a.amount ? ` · ${money(a.amount)}` : ""}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function ActivityLog({ data }: { data: Data }) {
  const [group, setGroup] = useState("All");
  const [actor, setActor] = useState<"all" | "customer" | "owner">("all");
  const [q, setQ] = useState("");
  const list = data.activity.filter(
    (a) =>
      (group === "All" || KIND_GROUPS[group]?.includes(a.kind)) &&
      (actor === "all" || a.actor === actor) &&
      (!q || `${a.summary} ${a.email ?? ""} ${a.ref ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  // Group by day for scanning.
  const days = new Map<string, Activity[]>();
  for (const a of list) {
    const d = a.at.slice(0, 10);
    days.set(d, [...(days.get(d) ?? []), a]);
  }
  return (
    <Panel
      title="Activity"
      action={
        <button
          type="button"
          className="btn-ghost !py-2.5"
          onClick={() => downloadCsv(`activity-${new Date().toISOString().slice(0, 10)}.csv`, [["When", "Who", "What", "Email", "Reference", "Amount"], ...list.map((a) => [a.at, a.actor, a.summary, a.email ?? "", a.ref ?? "", a.amount ?? ""])])}
        >
          Export CSV
        </button>
      }
    >
      <p className="-mt-2 mb-4 text-xs text-neutral-500">Every order, booking, message and change — by customers and by you. The latest 3,000 events are kept.</p>
      <div className="mb-5 flex flex-wrap gap-2">
        <input className="field !w-auto flex-1 !rounded-full !py-2" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field !w-auto !rounded-full !py-2" value={actor} onChange={(e) => setActor(e.target.value as typeof actor)}>
          <option value="all">Everyone</option>
          <option value="customer">Customers</option>
          <option value="owner">You</option>
        </select>
        {["All", ...Object.keys(KIND_GROUPS)].map((g) => (
          <button key={g} type="button" onClick={() => setGroup(g)} className={`chip ${group === g ? "border-accent text-accent" : ""}`}>
            {g}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty>No activity matches.</Empty>
      ) : (
        <div className="space-y-6">
          {[...days.entries()].map(([d, items]) => (
            <section key={d}>
              <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{fmtDay(`${d}T12:00:00Z`)}</h3>
              <ActivityList items={items} />
            </section>
          ))}
        </div>
      )}
    </Panel>
  );
}
