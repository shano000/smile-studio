import { useMemo, useState } from "react";
import { STYLE_3D_OPTIONS } from "@/components/shop/ProductModel.options";
import { adminDeleteProduct, adminSaveProduct, adminSaveSettings } from "@/lib/shop/api";
import { imageSrc } from "@/lib/shop/images";
import { money, priceRange, productCover, totalStock, type Category, type MediaRef, type Product, type Spec, type Variant } from "@/lib/shop/types";
import { MediaPicker, Thumb } from "./media";
import { Empty, Hint, L, Panel, Toggle, num, useRefresh, type Data } from "./shared";

/* ---------------- templates ---------------- */

const base = (): Product => ({
  id: "",
  name: "",
  description: "",
  nameI18n: {},
  descriptionI18n: {},
  details: "",
  detailsI18n: {},
  highlights: [],
  specs: [],
  category: "grillz",
  tags: [],
  kind: "fixed",
  price: 0,
  compareAtPrice: null,
  sku: "",
  image: "",
  media: [],
  variants: [],
  optionLabel: "",
  style3d: "",
  stock: null,
  lowStockAt: 3,
  featured: false,
  active: false, // new listings start as drafts
  sort: 99,
  seoTitle: "",
  seoDescription: "",
});

const v = (name: string, price: number | null = null, stock: number | null = null): Variant => ({ id: "", name, price, stock, sku: "", active: true });

const TEMPLATES: { key: string; label: string; note: string; make: () => Product }[] = [
  {
    key: "grillz",
    label: "Grillz (made to order)",
    note: "Deposit at checkout, metal options",
    make: () => ({
      ...base(),
      category: "grillz",
      kind: "made_to_order",
      optionLabel: "Metal",
      variants: [v("Sterling Silver"), v("10K Gold"), v("14K Gold"), v("14K Rose Gold")],
      highlights: ["Made to your impression", "Solid metal — never plated"],
      specs: [
        { label: "Turnaround", value: "2–3 weeks after impression" },
        { label: "Fit", value: "Custom molded" },
      ],
    }),
  },
  {
    key: "kit",
    label: "Kit",
    note: "Fixed price, stock tracked",
    make: () => ({
      ...base(),
      category: "kits",
      kind: "fixed",
      stock: 10,
      highlights: ["Everything you need in one box"],
      specs: [{ label: "What's included", value: "" }],
    }),
  },
  {
    key: "care",
    label: "Care product (toothpaste, cleaner…)",
    note: "Fixed price, sizes / packs",
    make: () => ({
      ...base(),
      category: "care",
      kind: "fixed",
      optionLabel: "Size",
      variants: [v("Single", null, 20), v("3-pack", null, 10)],
      specs: [
        { label: "Size", value: "" },
        { label: "Ingredients", value: "" },
        { label: "How to use", value: "" },
      ],
    }),
  },
  { key: "blank", label: "Blank", note: "Start from scratch", make: base },
];

/* ---------------- list ---------------- */

export function Products({ data }: { data: Data }) {
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Product | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState<"all" | "live" | "draft" | "low">("all");
  const [cats, setCats] = useState(false);
  const categories = data.catalog.settings.categories ?? [];

  const list = useMemo(
    () =>
      [...data.catalog.products]
        .filter((p) => cat === "all" || p.category === cat)
        .filter((p) => {
          if (status === "live") return p.active;
          if (status === "draft") return !p.active;
          if (status === "low") {
            const s = totalStock(p);
            return s !== null && s <= (p.lowStockAt ?? 3);
          }
          return true;
        })
        .filter((p) => !q || `${p.name} ${p.sku ?? ""} ${(p.tags ?? []).join(" ")}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.sort - b.sort),
    [data.catalog.products, cat, status, q],
  );

  if (editing) return <ProductEditor key={editing.id || "new"} data={data} initial={editing} onDone={() => setEditing(null)} />;

  return (
    <div className="space-y-6">
      <Panel
        title="Products"
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost !py-2.5" onClick={() => setCats(true)}>
              Categories
            </button>
            <NewProductMenu onPick={(p) => setEditing(p)} />
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <input className="field !w-auto flex-1 !rounded-full !py-2" placeholder="Search name, SKU or tag…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field !w-auto !rounded-full !py-2" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <select className="field !w-auto !rounded-full !py-2" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="all">Any status</option>
            <option value="live">Live in shop</option>
            <option value="draft">Drafts / hidden</option>
            <option value="low">Low or out of stock</option>
          </select>
        </div>
        {list.length === 0 ? (
          <Empty>No products match.</Empty>
        ) : (
          <div className="-mx-5 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                <tr>
                  <th className="px-5 pb-2 font-semibold sm:px-2">Product</th>
                  <th className="px-2 pb-2 font-semibold">Price</th>
                  <th className="px-2 pb-2 font-semibold">Stock</th>
                  <th className="px-2 pb-2 font-semibold">Media</th>
                  <th className="px-2 pb-2 font-semibold">Status</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((p) => {
                  const { min, max } = priceRange(p);
                  const stock = totalStock(p);
                  const low = stock !== null && stock <= (p.lowStockAt ?? 3);
                  return (
                    <tr key={p.id} className="cursor-pointer hover:bg-white/[0.03]" onClick={() => setEditing(p)}>
                      <td className="px-5 py-3 sm:px-2">
                        <div className="flex items-center gap-3">
                          <img src={imageSrc(productCover(p))} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{p.name}</p>
                            <p className="text-xs text-neutral-500">
                              {categories.find((c) => c.key === p.category)?.label ?? p.category}
                              {p.variants?.length ? ` · ${p.variants.length} options` : ""}
                              {p.sku ? ` · ${p.sku}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 tabular-nums">
                        {money(min)}
                        {max > min ? `–${money(max)}` : ""}
                        {p.compareAtPrice && p.compareAtPrice > min ? <s className="ml-1 text-xs text-neutral-500">{money(p.compareAtPrice)}</s> : null}
                      </td>
                      <td className={`px-2 tabular-nums ${low ? "text-accent" : ""}`}>{stock === null ? "∞" : stock}</td>
                      <td className="px-2 text-neutral-500">{p.media?.length || (p.image ? 1 : 0)}</td>
                      <td className="px-2">
                        {p.active ? <span className="chip text-emerald-300">Live</span> : <span className="chip text-neutral-500">Draft</span>}
                        {p.featured ? <span className="chip ml-1 text-accent">★</span> : null}
                      </td>
                      <td className="px-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="text-xs text-neutral-500 hover:text-foreground"
                          title="Duplicate"
                          onClick={async () => {
                            const copy = { ...structuredClone(p), id: "", name: `${p.name} (copy)`, active: false, variants: (p.variants ?? []).map((x) => ({ ...x, id: "" })) };
                            const saved = await adminSaveProduct({ data: { ...copy, style3d: copy.style3d || undefined } });
                            await refresh();
                            setEditing(saved);
                          }}
                        >
                          Duplicate
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {cats ? <CategoriesDialog data={data} onClose={() => setCats(false)} /> : null}
    </div>
  );
}

function NewProductMenu({ onPick }: { onPick: (p: Product) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" className="btn-gold !py-2.5" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        + New listing
      </button>
      {open ? (
        <div className="surface absolute right-0 z-30 mt-2 w-72 p-2 shadow-2xl">
          <p className="px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-neutral-500">Start from</p>
          {TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              className="block w-full rounded-xl px-3 py-2.5 text-left hover:bg-white/5"
              onClick={() => {
                setOpen(false);
                onPick(t.make());
              }}
            >
              <span className="block text-sm font-semibold">{t.label}</span>
              <span className="block text-xs text-neutral-500">{t.note}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- categories ---------------- */

function CategoriesDialog({ data, onClose }: { data: Data; onClose: () => void }) {
  const refresh = useRefresh();
  const [list, setList] = useState<Category[]>(structuredClone(data.catalog.settings.categories ?? []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const used = (k: string) => data.catalog.products.filter((p) => p.category === k).length;
  const slug = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal onClick={onClose}>
      <div className="surface max-h-[90svh] w-full max-w-xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-3xl">Shop categories</h2>
        <p className="mt-1 text-sm text-neutral-500">These appear as filters in the shop. Order here is the order customers see.</p>
        <ul className="mt-5 space-y-3">
          {list.map((c, i) => (
            <li key={i} className="rounded-2xl border border-border p-3">
              <div className="flex items-center gap-2">
                <input
                  className="field flex-1"
                  value={c.label}
                  placeholder="Name, e.g. Toothpaste"
                  onChange={(e) => setList((l) => l.map((x, n) => (n === i ? { ...x, label: e.target.value, key: x.key || slug(e.target.value) } : x)))}
                />
                <button type="button" className="chip" disabled={i === 0} onClick={() => setList((l) => swap(l, i, i - 1))} aria-label="Move up">
                  ↑
                </button>
                <button
                  type="button"
                  className="chip text-red-300 disabled:opacity-30"
                  disabled={used(c.key) > 0}
                  title={used(c.key) ? `${used(c.key)} products use this — move them first` : "Remove"}
                  onClick={() => setList((l) => l.filter((_, n) => n !== i))}
                >
                  ✕
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input className="field !py-2 text-xs" placeholder="Español" value={c.labelI18n?.es ?? ""} onChange={(e) => setList((l) => l.map((x, n) => (n === i ? { ...x, labelI18n: { ...x.labelI18n, es: e.target.value } } : x)))} />
                <input className="field !py-2 text-xs" placeholder="Kreyòl" value={c.labelI18n?.ht ?? ""} onChange={(e) => setList((l) => l.map((x, n) => (n === i ? { ...x, labelI18n: { ...x.labelI18n, ht: e.target.value } } : x)))} />
              </div>
              <p className="mt-1.5 text-[11px] text-neutral-600">
                key: {c.key || "—"} · {used(c.key)} products
              </p>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-ghost mt-3 w-full !py-2.5" onClick={() => setList((l) => [...l, { key: "", label: "" }])}>
          + Add category
        </button>
        {err ? <p className="mt-3 text-sm text-red-300">{err}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost !py-2.5" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-gold !py-2.5"
            disabled={busy}
            onClick={async () => {
              const clean = list.map((c) => ({ ...c, key: c.key || slug(c.label), label: c.label.trim() })).filter((c) => c.label && c.key);
              if (new Set(clean.map((c) => c.key)).size !== clean.length) return setErr("Two categories have the same name.");
              if (!clean.length) return setErr("Keep at least one category.");
              setBusy(true);
              try {
                await adminSaveSettings({ data: { ...data.catalog.settings, categories: clean } });
                await refresh();
                onClose();
              } catch {
                setErr("Couldn't save. Names can use letters, numbers and spaces.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Save categories
          </button>
        </div>
      </div>
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number) {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}

/* ---------------- editor ---------------- */

const SECTIONS = ["Basics", "Media", "Pricing & options", "Inventory", "Details", "Translations", "Search & visibility"] as const;

function ProductEditor({ data, initial, onDone }: { data: Data; initial: Product; onDone: () => void }) {
  const refresh = useRefresh();
  const [p, setP] = useState<Product>(() => ({
    ...base(),
    ...initial,
    media: initial.media?.length ? initial.media : initial.image ? [{ src: initial.image, kind: "image", alt: initial.name }] : [],
  }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState("");
  const [picker, setPicker] = useState(false);
  const set = (patch: Partial<Product>) => {
    setSaved("");
    setP((x) => ({ ...x, ...patch }));
  };
  const dirty = JSON.stringify(p) !== JSON.stringify(initial);
  const categories = data.catalog.settings.categories ?? [];
  const media = p.media ?? [];
  const variants = p.variants ?? [];
  const usesVariants = variants.length > 0;

  const problems = [
    !p.name.trim() && "Add a name.",
    !media.length && "Add at least one photo.",
    p.kind === "fixed" && p.price <= 0 && !variants.some((x) => (x.price ?? 0) > 0) && "Set a price.",
    usesVariants && variants.some((x) => !x.name.trim()) && "Every option needs a name.",
  ].filter(Boolean) as string[];

  async function save(publish?: boolean) {
    setBusy(true);
    setErr("");
    try {
      const body = {
        ...p,
        active: publish ?? p.active,
        style3d: p.style3d || undefined,
        highlights: (p.highlights ?? []).map((h) => h.trim()).filter(Boolean),
        specs: (p.specs ?? []).filter((s) => s.label.trim() && s.value.trim()),
        tags: (p.tags ?? []).map((t) => t.trim()).filter(Boolean),
        media: media.map((m) => ({ ...m, poster: m.poster || undefined })),
      };
      const res = await adminSaveProduct({ data: body });
      await refresh();
      setP({ ...base(), ...res });
      setSaved(publish ? "Published — it's live in the shop." : "Saved.");
      if (!initial.id) onDone();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setErr(/https|built-in|uploaded/.test(msg) ? "One of the photos has an invalid link." : "Couldn't save. Check the highlighted fields (names and prices are required).");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="text-sm text-neutral-400 hover:text-foreground" onClick={() => (!dirty || confirm("Leave without saving?")) && onDone()}>
          ← All products
        </button>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto">
          {SECTIONS.map((s) => (
            <a key={s} href={`#pe-${s.replace(/\W+/g, "-")}`} className="chip shrink-0 hover:border-accent">
              {s}
            </a>
          ))}
        </nav>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <L label="Product name" className="sm:col-span-2">
                <input className="field" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. WAYS Whitening Toothpaste" />
              </L>
              <L label="Short description (cards and top of the page)" className="sm:col-span-2">
                <textarea rows={2} className="field" value={p.description} onChange={(e) => set({ description: e.target.value })} />
              </L>
              <L label="Category">
                <select className="field" value={p.category} onChange={(e) => set({ category: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </L>
              <L label="Tags (comma separated — used by shop search)">
                <input className="field" value={(p.tags ?? []).join(", ")} onChange={(e) => set({ tags: e.target.value.split(",") })} placeholder="gold, gift, bestseller" />
              </L>
            </div>
          </Section>

          <Section title="Media" note="First item is the cover. Drag to reorder, or use the arrows.">
            <MediaGrid media={media} onChange={(m) => set({ media: m })} onAdd={() => setPicker(true)} />
            {picker ? (
              <MediaPicker
                data={data}
                multiple
                folder="products"
                onClose={() => setPicker(false)}
                onPick={(items) => {
                  set({ media: [...media, ...items.filter((i) => !media.some((m) => m.src === i.src))] });
                  setPicker(false);
                }}
              />
            ) : null}
            <L label="3D preview (optional — adds a 3D tab to the gallery)" className="mt-5 max-w-sm">
              <select className="field" value={p.style3d ?? ""} onChange={(e) => set({ style3d: e.target.value })}>
                <option value="">None</option>
                {STYLE_3D_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/([a-z])([A-Z])/g, "$1 $2")}
                  </option>
                ))}
              </select>
            </L>
          </Section>

          <Section title="Pricing & options">
            <div className="grid gap-4 sm:grid-cols-3">
              <L label={usesVariants ? "Base price ($)" : "Price ($)"}>
                <input type="number" min={0} step="0.01" className="field" value={p.price} onChange={(e) => set({ price: num(e.target.value) })} />
              </L>
              <L label="Compare-at price ($, shows a sale)">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="field"
                  placeholder="—"
                  value={p.compareAtPrice ?? ""}
                  onChange={(e) => set({ compareAtPrice: e.target.value === "" ? null : num(e.target.value) })}
                />
              </L>
              <L label="How it's sold">
                <select className="field" value={p.kind} onChange={(e) => set({ kind: e.target.value as Product["kind"] })}>
                  <option value="fixed">Ships as-is (paid in full)</option>
                  <option value="made_to_order">Made to order (deposit, “from” price)</option>
                </select>
              </L>
            </div>
            {p.kind === "made_to_order" ? (
              <p className="mt-2 text-xs text-neutral-500">Customers pay a {data.catalog.settings.payments.depositPercent}% deposit at checkout (Business → Payments).</p>
            ) : null}

            <div className="mt-6 rounded-2xl border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Options</p>
                  <p className="text-xs text-neutral-500">Sizes, metals, packs… Each option can have its own price, stock and SKU.</p>
                </div>
                {usesVariants ? (
                  <L label="Option name" className="w-40">
                    <input className="field !py-2" placeholder="Size" value={p.optionLabel ?? ""} onChange={(e) => set({ optionLabel: e.target.value })} />
                  </L>
                ) : null}
              </div>
              {usesVariants ? (
                <div className="-mx-4 mt-4 overflow-x-auto px-4">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="text-left text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                      <tr>
                        <th className="pb-2">Option</th>
                        <th className="pb-2">Price ($)</th>
                        <th className="pb-2">Stock</th>
                        <th className="pb-2">SKU</th>
                        <th className="pb-2">On</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {variants.map((x, i) => {
                        const up = (patch: Partial<Variant>) => set({ variants: variants.map((y, n) => (n === i ? { ...y, ...patch } : y)) });
                        return (
                          <tr key={i}>
                            <td className="py-1 pr-2">
                              <input className="field !py-2" value={x.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. 14K Gold" />
                            </td>
                            <td className="py-1 pr-2">
                              <input type="number" min={0} step="0.01" className="field !w-24 !py-2" placeholder={String(p.price)} value={x.price ?? ""} onChange={(e) => up({ price: e.target.value === "" ? null : num(e.target.value) })} />
                            </td>
                            <td className="py-1 pr-2">
                              <input type="number" min={0} className="field !w-20 !py-2" placeholder="∞" value={x.stock ?? ""} onChange={(e) => up({ stock: e.target.value === "" ? null : Math.max(0, Math.floor(num(e.target.value))) })} />
                            </td>
                            <td className="py-1 pr-2">
                              <input className="field !w-28 !py-2" value={x.sku} onChange={(e) => up({ sku: e.target.value })} />
                            </td>
                            <td className="py-1 pr-2">
                              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={x.active} onChange={(e) => up({ active: e.target.checked })} aria-label="Available" />
                            </td>
                            <td className="py-1 whitespace-nowrap">
                              <button type="button" className="px-1 text-neutral-500 hover:text-foreground disabled:opacity-30" disabled={i === 0} onClick={() => set({ variants: swap(variants, i, i - 1) })} aria-label="Move up">
                                ↑
                              </button>
                              <button type="button" className="px-1 text-red-300" onClick={() => set({ variants: variants.filter((_, n) => n !== i) })} aria-label="Remove option">
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-2 text-[11px] text-neutral-500">Blank price = base price. Blank stock = unlimited / made to order.</p>
                </div>
              ) : null}
              <button type="button" className="btn-ghost mt-3 !py-2" onClick={() => set({ variants: [...variants, v("")], optionLabel: p.optionLabel || "Option" })}>
                + Add option
              </button>
            </div>
          </Section>

          <Section title="Inventory">
            <div className="grid gap-4 sm:grid-cols-3">
              <L label="SKU">
                <input className="field" value={p.sku ?? ""} onChange={(e) => set({ sku: e.target.value })} />
              </L>
              {usesVariants ? (
                <div className="text-sm text-neutral-400 sm:col-span-1">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">Stock</span>
                  Tracked per option above · total {totalStock(p) ?? "∞"}
                </div>
              ) : (
                <L label="Stock (blank = unlimited)">
                  <input type="number" min={0} className="field" placeholder="∞" value={p.stock ?? ""} onChange={(e) => set({ stock: e.target.value === "" ? null : Math.max(0, Math.floor(num(e.target.value))) })} />
                </L>
              )}
              <L label="Warn when stock is at or below">
                <input type="number" min={0} className="field" value={p.lowStockAt ?? 3} onChange={(e) => set({ lowStockAt: Math.max(0, Math.floor(num(e.target.value))) })} />
              </L>
            </div>
          </Section>

          <Section title="Details" note="Shown on the product page under the buy button.">
            <L label="Full description (leave a blank line between paragraphs)">
              <textarea rows={6} className="field" value={p.details ?? ""} onChange={(e) => set({ details: e.target.value })} />
            </L>
            <ListEditor label="Highlights (short bullet points)" items={p.highlights ?? []} onChange={(h) => set({ highlights: h })} placeholder="e.g. Safe for gold and silver" />
            <SpecsEditor specs={p.specs ?? []} onChange={(s) => set({ specs: s })} />
          </Section>

          <Section title="Translations" note="Optional. English is shown when a translation is blank.">
            <div className="grid gap-3 sm:grid-cols-2">
              <L label="Name — Español">
                <input className="field" value={p.nameI18n?.es ?? ""} onChange={(e) => set({ nameI18n: { ...p.nameI18n, es: e.target.value } })} />
              </L>
              <L label="Name — Kreyòl">
                <input className="field" value={p.nameI18n?.ht ?? ""} onChange={(e) => set({ nameI18n: { ...p.nameI18n, ht: e.target.value } })} />
              </L>
              <L label="Short description — Español">
                <textarea rows={2} className="field" value={p.descriptionI18n?.es ?? ""} onChange={(e) => set({ descriptionI18n: { ...p.descriptionI18n, es: e.target.value } })} />
              </L>
              <L label="Short description — Kreyòl">
                <textarea rows={2} className="field" value={p.descriptionI18n?.ht ?? ""} onChange={(e) => set({ descriptionI18n: { ...p.descriptionI18n, ht: e.target.value } })} />
              </L>
              <L label="Full description — Español">
                <textarea rows={4} className="field" value={p.detailsI18n?.es ?? ""} onChange={(e) => set({ detailsI18n: { ...p.detailsI18n, es: e.target.value } })} />
              </L>
              <L label="Full description — Kreyòl">
                <textarea rows={4} className="field" value={p.detailsI18n?.ht ?? ""} onChange={(e) => set({ detailsI18n: { ...p.detailsI18n, ht: e.target.value } })} />
              </L>
            </div>
          </Section>

          <Section title="Search & visibility">
            <div className="grid gap-4 sm:grid-cols-2">
              <L label="Search title (Google)">
                <input className="field" maxLength={120} placeholder={`${p.name || "Product"} — ${data.catalog.settings.name}`} value={p.seoTitle ?? ""} onChange={(e) => set({ seoTitle: e.target.value })} />
              </L>
              <L label="Sort order (lower shows first)">
                <input type="number" min={0} className="field" value={p.sort} onChange={(e) => set({ sort: Math.floor(num(e.target.value)) })} />
              </L>
              <L label="Search description (Google)" className="sm:col-span-2">
                <textarea rows={2} maxLength={300} className="field" placeholder={p.description} value={p.seoDescription ?? ""} onChange={(e) => set({ seoDescription: e.target.value })} />
              </L>
            </div>
            <div className="mt-4 rounded-2xl border border-border bg-white p-4 text-left">
              <p className="truncate text-[13px] text-[#1a0dab]">{p.seoTitle || `${p.name || "Product"} — ${data.catalog.settings.name}`}</p>
              <p className="text-[11px] text-[#006621]">yoursite.com › shop › {p.id || "new-product"}</p>
              <p className="line-clamp-2 text-[12px] text-[#545454]">{p.seoDescription || p.description || "Your short description appears here."}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-6">
              <Toggle checked={p.featured} onChange={(x) => set({ featured: x })} label="Feature on home page" />
            </div>
          </Section>
        </div>

        {/* sticky summary */}
        <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <div className="surface overflow-hidden">
            {media[0] ? <Thumb media={media[0]} className="aspect-[4/5] w-full" /> : <div className="grid aspect-[4/5] place-items-center text-xs text-neutral-500">No cover yet</div>}
            <div className="p-4">
              <p className="font-semibold">{p.name || "Untitled product"}</p>
              <p className="mt-1 text-sm text-accent">
                {p.kind === "made_to_order" || priceRange(p).max > priceRange(p).min ? "from " : ""}
                {money(priceRange(p).min)}
                {p.compareAtPrice && p.compareAtPrice > priceRange(p).min ? <s className="ml-2 text-neutral-500">{money(p.compareAtPrice)}</s> : null}
              </p>
            </div>
          </div>
          <div className="surface space-y-3 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Status</span>
              {p.active ? <span className="chip text-emerald-300">Live</span> : <span className="chip text-neutral-500">Draft</span>}
            </div>
            {problems.length ? (
              <ul className="space-y-1 text-xs text-accent">
                {problems.map((x) => (
                  <li key={x}>• {x}</li>
                ))}
              </ul>
            ) : null}
            {err ? <p className="text-sm text-red-300">{err}</p> : null}
            {saved ? <p className="text-sm text-emerald-300">{saved}</p> : null}
            {p.active ? (
              <>
                <button type="button" className="btn-gold w-full !py-2.5" disabled={busy || !p.name.trim()} onClick={() => save()}>
                  {busy ? "Saving…" : "Save changes"}
                </button>
                <button type="button" className="btn-ghost w-full !py-2.5" disabled={busy} onClick={() => save(false)}>
                  Unpublish (hide from shop)
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-gold w-full !py-2.5" disabled={busy || problems.length > 0} onClick={() => save(true)}>
                  {busy ? "Saving…" : "Publish to shop"}
                </button>
                <button type="button" className="btn-ghost w-full !py-2.5" disabled={busy || !p.name.trim()} onClick={() => save(false)}>
                  Save draft
                </button>
              </>
            )}
            {p.id && p.active ? (
              <a href={`/shop/${p.id}`} target="_blank" rel="noreferrer" className="block text-center text-xs text-neutral-400 hover:text-foreground">
                View in shop ↗
              </a>
            ) : null}
            {initial.id ? (
              <button
                type="button"
                className="block w-full pt-2 text-center text-xs text-red-300 hover:underline"
                onClick={async () => {
                  if (!confirm(`Delete “${initial.name}” permanently? To hide it, unpublish instead.`)) return;
                  await adminDeleteProduct({ data: { id: initial.id } });
                  await refresh();
                  onDone();
                }}
              >
                Delete product
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={`pe-${title.replace(/\W+/g, "-")}`} className="surface scroll-mt-32 p-5 sm:p-6">
      <h3 className="font-display text-2xl tracking-tight">{title}</h3>
      {note ? <p className="mt-1 text-xs text-neutral-500">{note}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function MediaGrid({ media, onChange, onAdd }: { media: MediaRef[]; onChange: (m: MediaRef[]) => void; onAdd: () => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [edit, setEdit] = useState<number | null>(null);
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {media.map((m, i) => (
          <div
            key={m.src + i}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag === null || drag === i) return;
              const next = [...media];
              const [moved] = next.splice(drag, 1);
              next.splice(i, 0, moved);
              onChange(next);
              setDrag(null);
            }}
            className={`group relative aspect-square cursor-grab overflow-hidden rounded-xl border-2 ${i === 0 ? "border-accent" : "border-border"} ${drag === i ? "opacity-40" : ""}`}
          >
            <Thumb media={m} className="size-full" />
            {i === 0 ? <span className="absolute top-1.5 left-1.5 rounded-full bg-accent px-2 py-0.5 text-[9px] font-bold uppercase text-accent-foreground">Cover</span> : null}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/70 p-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <button type="button" className="px-1.5 text-xs text-white disabled:opacity-30" disabled={i === 0} onClick={() => onChange(swap(media, i, i - 1))} aria-label="Move earlier">
                ←
              </button>
              <button type="button" className="px-1.5 text-[10px] text-white" onClick={() => setEdit(edit === i ? null : i)}>
                Alt
              </button>
              <button type="button" className="px-1.5 text-xs text-white disabled:opacity-30" disabled={i === media.length - 1} onClick={() => onChange(swap(media, i, i + 1))} aria-label="Move later">
                →
              </button>
              <button type="button" className="px-1.5 text-xs text-red-300" onClick={() => onChange(media.filter((_, n) => n !== i))} aria-label="Remove">
                ✕
              </button>
            </div>
          </div>
        ))}
        <button type="button" onClick={onAdd} className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-border text-center text-xs text-neutral-400 hover:border-accent hover:text-accent">
          <span>
            <span className="block text-2xl">+</span>
            Add photos / videos
          </span>
        </button>
      </div>
      {edit !== null && media[edit] ? (
        <L label={`Description for item ${edit + 1} (alt text)`} className="mt-3">
          <input className="field" value={media[edit].alt ?? ""} onChange={(e) => onChange(media.map((m, n) => (n === edit ? { ...m, alt: e.target.value } : m)))} />
        </L>
      ) : null}
    </div>
  );
}

function ListEditor({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <div className="mt-5">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">{label}</span>
      <div className="space-y-2">
        {items.map((h, i) => (
          <div key={i} className="flex gap-2">
            <input className="field !py-2" value={h} placeholder={placeholder} onChange={(e) => onChange(items.map((x, n) => (n === i ? e.target.value : x)))} />
            <button type="button" className="chip text-red-300" onClick={() => onChange(items.filter((_, n) => n !== i))} aria-label="Remove">
              ✕
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn-ghost mt-2 !py-2" onClick={() => onChange([...items, ""])}>
        + Add highlight
      </button>
    </div>
  );
}

function SpecsEditor({ specs, onChange }: { specs: Spec[]; onChange: (v: Spec[]) => void }) {
  return (
    <div className="mt-5">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">Specifications (label → value)</span>
      <div className="space-y-2">
        {specs.map((s, i) => (
          <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
            <input className="field !py-2" placeholder="Material" value={s.label} onChange={(e) => onChange(specs.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)))} />
            <input className="field !py-2" placeholder="14K solid gold" value={s.value} onChange={(e) => onChange(specs.map((x, n) => (n === i ? { ...x, value: e.target.value } : x)))} />
            <button type="button" className="chip text-red-300" onClick={() => onChange(specs.filter((_, n) => n !== i))} aria-label="Remove">
              ✕
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn-ghost mt-2 !py-2" onClick={() => onChange([...specs, { label: "", value: "" }])}>
        + Add specification
      </button>
    </div>
  );
}

export { Hint };
