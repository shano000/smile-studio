import { useState } from "react";
import { BANNER_PAGES } from "@/components/site/PageShell";
import { adminSaveContent } from "@/lib/shop/api";
import { en } from "@/lib/i18n/en";
import { emptyLText, type ContentBlock, type GalleryItem, type HomeSection, type SiteContent } from "@/lib/shop/types";
import { MediaField, MediaPicker, Thumb } from "./media";
import { L, LTextField, Panel, SaveBar, Toggle, useRefresh, type Data } from "./shared";

const BUILT_IN: Record<string, { label: string; note: string }> = {
  hero: { label: "Hero", note: "Big headline, background photo or video" },
  featured: { label: "Best sellers", note: "Products marked “Feature on home page”" },
  studio: { label: "3D studio", note: "Live grill designer" },
  services: { label: "Services & pricing", note: "From the Services tab" },
  marquee: { label: "Scrolling banner", note: "Uses the trust points" },
  process: { label: "How it works", note: "Four steps" },
  story: { label: "Our story", note: "About headline + image" },
  visit: { label: "Visit & FAQ", note: "Hours, address, top questions" },
  cta: { label: "Closing call to action", note: "Final headline" },
};

const NEW_BLOCKS: { type: ContentBlock["type"]; label: string; note: string }[] = [
  { type: "mediaText", label: "Image + text", note: "Split layout with a button" },
  { type: "text", label: "Text", note: "Heading and paragraphs" },
  { type: "media", label: "Photo or video", note: "Full-width or framed" },
  { type: "gallery", label: "Photo grid", note: "Up to 24 images" },
  { type: "products", label: "Product row", note: "From a category" },
  { type: "banner", label: "Promo banner", note: "Gold strip with a link" },
];

function newBlock(type: ContentBlock["type"]): ContentBlock {
  const id = `b-${Math.random().toString(36).slice(2, 9)}`;
  const t = emptyLText;
  switch (type) {
    case "text":
      return { id, type, eyebrow: t(), title: t(), body: t(), align: "left" };
    case "media":
      return { id, type, media: null, caption: t(), wide: false };
    case "mediaText":
      return { id, type, media: null, eyebrow: t(), title: t(), body: t(), cta: { label: t(), href: "/shop" }, flip: false };
    case "gallery":
      return { id, type, title: t(), items: [] };
    case "products":
      return { id, type, title: t(), category: "", limit: 4 };
    case "banner":
      return { id, type, text: t(), href: "/shop" };
  }
}

export function ContentEditor({ data }: { data: Data }) {
  const refresh = useRefresh();
  const [c, setC] = useState<SiteContent>(() => structuredClone(data.catalog.content));
  const [tab, setTab] = useState<"home" | "gallery" | "banners">("home");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const dirty = JSON.stringify(c) !== JSON.stringify(data.catalog.content);
  const set = (fn: (d: SiteContent) => void) => {
    setMsg("");
    setC((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  };

  async function save() {
    setBusy(true);
    try {
      await adminSaveContent({ data: c });
      await refresh(); // dashboard data and every public page
      setMsg("Published — the site is updated.");
    } catch (e) {
      setMsg(e instanceof Error && /link|https/.test(e.message) ? "A link is invalid. Links must start with / or https://" : "Couldn't save — check the fields.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1">
          {(
            [
              ["home", "Home page"],
              ["gallery", "Gallery"],
              ["banners", "Page banners"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-xs font-semibold ${tab === k ? "bg-accent text-accent-foreground" : "text-neutral-400 hover:bg-white/5"}`}>
              {label}
            </button>
          ))}
        </div>
        <a href={tab === "gallery" ? "/gallery" : "/"} target="_blank" rel="noreferrer" className="chip hover:border-accent">
          Preview live page ↗
        </a>
      </div>

      {tab === "home" ? <HomeEditor data={data} c={c} set={set} /> : tab === "gallery" ? <GalleryEditor data={data} c={c} set={set} /> : <BannerEditor data={data} c={c} set={set} />}

      <SaveBar dirty={dirty} busy={busy} onSave={save} msg={msg} />
    </div>
  );
}

type EditorProps = { data: Data; c: SiteContent; set: (fn: (d: SiteContent) => void) => void };

/* ---------------- home ---------------- */

function HomeEditor({ data, c, set }: EditorProps) {
  const [open, setOpen] = useState<string | null>("hero");
  const [adding, setAdding] = useState(false);
  const sections = c.home.sections;
  const move = (i: number, d: -1 | 1) =>
    set((x) => {
      const s = x.home.sections;
      const j = i + d;
      if (j < 0 || j >= s.length) return;
      [s[i], s[j]] = [s[j], s[i]];
    });

  return (
    <Panel
      title="Home page sections"
      action={
        <div className="relative">
          <button type="button" className="btn-gold !py-2.5" onClick={() => setAdding((a) => !a)}>
            + Add section
          </button>
          {adding ? (
            <div className="surface absolute right-0 z-30 mt-2 w-72 p-2 shadow-2xl">
              {NEW_BLOCKS.map((b) => (
                <button
                  key={b.type}
                  type="button"
                  className="block w-full rounded-xl px-3 py-2.5 text-left hover:bg-white/5"
                  onClick={() => {
                    const block = newBlock(b.type);
                    set((x) => {
                      // New sections go just above the closing call to action.
                      const at = x.home.sections.findIndex((s) => s.id === "cta");
                      x.home.sections.splice(at < 0 ? x.home.sections.length : at, 0, { id: block.id, enabled: true, block });
                    });
                    setOpen(block.id);
                    setAdding(false);
                  }}
                >
                  <span className="block text-sm font-semibold">{b.label}</span>
                  <span className="block text-xs text-neutral-500">{b.note}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      <p className="-mt-2 mb-4 text-xs text-neutral-500">Reorder with the arrows, switch sections off, or open one to edit. Blank text fields keep the site's built-in wording (already translated).</p>
      <ol className="space-y-2">
        {sections.map((s, i) => {
          const meta = s.block ? NEW_BLOCKS.find((b) => b.type === s.block!.type) : BUILT_IN[s.id];
          const isOpen = open === s.id;
          return (
            <li key={s.id} className={`rounded-2xl border ${isOpen ? "border-accent/60" : "border-border"} ${s.enabled ? "" : "opacity-60"}`}>
              <div className="flex items-center gap-2 p-3">
                <div className="flex flex-col">
                  <button type="button" className="px-1 text-xs text-neutral-500 hover:text-foreground disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    ▲
                  </button>
                  <button type="button" className="px-1 text-xs text-neutral-500 hover:text-foreground disabled:opacity-20" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                    ▼
                  </button>
                </div>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : s.id)}>
                  <span className="block font-semibold">
                    {meta?.label ?? s.id}
                    {s.block ? <span className="ml-2 chip !py-0 text-[9px]">custom</span> : null}
                  </span>
                  <span className="block truncate text-xs text-neutral-500">{blockSummary(s) || meta?.note}</span>
                </button>
                <Toggle checked={s.enabled} onChange={(v) => set((x) => void (x.home.sections[i].enabled = v))} label="" />
                {s.block ? (
                  <button
                    type="button"
                    className="px-2 text-xs text-red-300"
                    aria-label="Delete section"
                    onClick={() => confirm("Delete this section?") && set((x) => void x.home.sections.splice(i, 1))}
                  >
                    ✕
                  </button>
                ) : null}
              </div>
              {isOpen ? (
                <div className="border-t border-border p-4">
                  {s.block ? <BlockEditor data={data} block={s.block} onChange={(b) => set((x) => void (x.home.sections[i].block = b))} /> : <BuiltInEditor id={s.id} data={data} c={c} set={set} />}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function blockSummary(s: HomeSection) {
  const b = s.block;
  if (!b) return "";
  if ("title" in b && b.title.en) return b.title.en;
  if (b.type === "banner") return b.text.en;
  return "";
}

function BuiltInEditor({ id, data, c, set }: { id: string } & EditorProps) {
  const h = c.home;
  switch (id) {
    case "hero":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <MediaField data={data} label="Background (photo or video)" folder="home" value={h.hero.media} onChange={(m) => set((x) => void (x.home.hero.media = m))} hint="Video plays muted on a loop. Keep it under ~15 MB." />
          <L label={`Darken background (${h.hero.overlay}%)`}>
            <input type="range" min={0} max={90} className="studio-range w-full" value={h.hero.overlay} onChange={(e) => set((x) => void (x.home.hero.overlay = Number(e.target.value)))} />
          </L>
          <LTextField label="Small heading" placeholder={en["home.eyebrow"]} value={h.hero.eyebrow} onChange={(v) => set((x) => void (x.home.hero.eyebrow = v))} />
          <div />
          <LTextField label="Headline line 1" placeholder={en["home.title1"]} value={h.hero.title1} onChange={(v) => set((x) => void (x.home.hero.title1 = v))} />
          <LTextField label="Headline line 2 (gold italic)" placeholder={en["home.title2"]} value={h.hero.title2} onChange={(v) => set((x) => void (x.home.hero.title2 = v))} />
          <LTextField className="sm:col-span-2" multiline label="Intro paragraph" placeholder={en["home.lede"]} value={h.hero.lede} onChange={(v) => set((x) => void (x.home.hero.lede = v))} />
          <div className="sm:col-span-2">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">Trust points (under the hero and in the scrolling banner)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["home.trust.solid", "home.trust.fit", "home.trust.ship", "home.trust.secure"] as const).map((k, i) => (
                <LTextField key={k} label={`Point ${i + 1}`} placeholder={en[k]} value={h.trust[i]} onChange={(v) => set((x) => void (x.home.trust[i] = v))} />
              ))}
            </div>
          </div>
        </div>
      );
    case "featured":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <LTextField label="Title" placeholder={en["home.featured"]} value={h.featuredTitle} onChange={(v) => set((x) => void (x.home.featuredTitle = v))} />
          <LTextField label="Subtitle" placeholder={en["home.featuredSub"]} value={h.featuredSub} onChange={(v) => set((x) => void (x.home.featuredSub = v))} />
          <p className="text-xs text-neutral-500 sm:col-span-2">Pick which products show here with “Feature on home page” in Products. Up to four appear.</p>
        </div>
      );
    case "process":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-2 rounded-xl border border-border p-3">
              <LTextField label={`Step ${n} title`} placeholder={en[`home.how${n}t` as keyof typeof en]} value={h.process[n - 1]?.title} onChange={(v) => set((x) => void (x.home.process[n - 1] = { ...x.home.process[n - 1], title: v }))} />
              <LTextField label={`Step ${n} text`} multiline rows={2} placeholder={en[`home.how${n}b` as keyof typeof en]} value={h.process[n - 1]?.body} onChange={(v) => set((x) => void (x.home.process[n - 1] = { ...x.home.process[n - 1], body: v }))} />
            </div>
          ))}
        </div>
      );
    case "story":
      return (
        <div className="space-y-3">
          <MediaField data={data} label="Story image or video" folder="home" value={h.storyMedia} onChange={(m) => set((x) => void (x.home.storyMedia = m))} />
          <p className="text-xs text-neutral-500">The headline and story text come from Business → About.</p>
        </div>
      );
    case "visit":
      return (
        <div className="space-y-3">
          <MediaField data={data} label="Studio photo" folder="home" value={h.visitMedia} onChange={(m) => set((x) => void (x.home.visitMedia = m))} />
          <p className="text-xs text-neutral-500">Hours, address and FAQ come from the Business tab.</p>
        </div>
      );
    case "cta":
      return <LTextField label="Closing headline" placeholder={en["home.finalTitle"]} value={h.finalTitle} onChange={(v) => set((x) => void (x.home.finalTitle = v))} />;
    default:
      return <p className="text-sm text-neutral-500">This section is filled automatically. You can move it or switch it off.</p>;
  }
}

function BlockEditor({ data, block: b, onChange }: { data: Data; block: ContentBlock; onChange: (b: ContentBlock) => void }) {
  const [picker, setPicker] = useState(false);
  const up = (patch: Partial<ContentBlock>) => onChange({ ...b, ...patch } as ContentBlock);
  const linkHint = "Use /shop, /book, /shop/<product> or a full https:// link";
  switch (b.type) {
    case "text":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <LTextField label="Small heading" value={b.eyebrow} onChange={(v) => up({ eyebrow: v })} />
          <LTextField label="Title" value={b.title} onChange={(v) => up({ title: v })} />
          <LTextField className="sm:col-span-2" label="Text (blank line = new paragraph)" multiline rows={5} value={b.body} onChange={(v) => up({ body: v })} />
          <Toggle checked={b.align === "center"} onChange={(v) => up({ align: v ? "center" : "left" })} label="Center the text" />
        </div>
      );
    case "media":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <MediaField data={data} label="Photo or video" folder="home" value={b.media} onChange={(m) => up({ media: m })} />
          <div className="space-y-4">
            <LTextField label="Caption (optional)" value={b.caption} onChange={(v) => up({ caption: v })} />
            <Toggle checked={b.wide} onChange={(v) => up({ wide: v })} label="Edge to edge" />
          </div>
        </div>
      );
    case "mediaText":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <MediaField data={data} label="Photo or video" folder="home" value={b.media} onChange={(m) => up({ media: m })} />
          <Toggle checked={b.flip} onChange={(v) => up({ flip: v })} label="Image on the right" />
          <LTextField label="Small heading" value={b.eyebrow} onChange={(v) => up({ eyebrow: v })} />
          <LTextField label="Title" value={b.title} onChange={(v) => up({ title: v })} />
          <LTextField className="sm:col-span-2" label="Text" multiline rows={4} value={b.body} onChange={(v) => up({ body: v })} />
          <LTextField label="Button label" value={b.cta.label} onChange={(v) => up({ cta: { ...b.cta, label: v } })} />
          <L label="Button link">
            <input className="field" value={b.cta.href} placeholder="/shop" title={linkHint} onChange={(e) => up({ cta: { ...b.cta, href: e.target.value } })} />
          </L>
        </div>
      );
    case "gallery":
      return (
        <div className="space-y-4">
          <LTextField label="Title" value={b.title} onChange={(v) => up({ title: v })} />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {b.items.map((m, i) => (
              <div key={i} className="relative">
                <Thumb media={m} className="aspect-square w-full rounded-xl" />
                <button type="button" className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/70 text-xs text-red-300" onClick={() => up({ items: b.items.filter((_, n) => n !== i) })} aria-label="Remove">
                  ✕
                </button>
              </div>
            ))}
            <button type="button" className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-border text-2xl text-neutral-500 hover:border-accent" onClick={() => setPicker(true)}>
              +
            </button>
          </div>
          {picker ? <MediaPicker data={data} multiple folder="home" onClose={() => setPicker(false)} onPick={(items) => (up({ items: [...b.items, ...items].slice(0, 24) }), setPicker(false))} /> : null}
        </div>
      );
    case "products":
      return (
        <div className="grid gap-4 sm:grid-cols-3">
          <LTextField label="Title" value={b.title} onChange={(v) => up({ title: v })} />
          <L label="Category">
            <select className="field" value={b.category} onChange={(e) => up({ category: e.target.value })}>
              <option value="">All products</option>
              {(data.catalog.settings.categories ?? []).map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </L>
          <L label="How many">
            <input type="number" min={1} max={12} className="field" value={b.limit} onChange={(e) => up({ limit: Math.min(12, Math.max(1, Number(e.target.value) || 4)) })} />
          </L>
        </div>
      );
    case "banner":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <LTextField label="Text" value={b.text} onChange={(v) => up({ text: v })} />
          <L label="Link (optional)">
            <input className="field" value={b.href} placeholder="/shop" title={linkHint} onChange={(e) => up({ href: e.target.value })} />
          </L>
        </div>
      );
  }
}

/* ---------------- gallery ---------------- */

function GalleryEditor({ data, c, set }: EditorProps) {
  const [picker, setPicker] = useState(false);
  const items = c.gallery.items;
  const up = (i: number, patch: Partial<GalleryItem>) => set((x) => void Object.assign(x.gallery.items[i], patch));
  return (
    <Panel title="Gallery page" action={<button type="button" className="btn-gold !py-2.5" onClick={() => setPicker(true)}>+ Add photos / videos</button>}>
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <LTextField label="Small heading" placeholder={en["gallery.eyebrow"]} value={c.gallery.eyebrow} onChange={(v) => set((x) => void (x.gallery.eyebrow = v))} />
        <LTextField label="Title" placeholder={en["gallery.title"]} value={c.gallery.title} onChange={(v) => set((x) => void (x.gallery.title = v))} />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((m, i) => (
          <li key={m.id} className="flex gap-3 rounded-2xl border border-border p-3">
            <Thumb media={m} className="size-24 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <input className="field !py-1.5 text-xs" placeholder="Caption (optional)" value={m.caption ?? ""} onChange={(e) => up(i, { caption: e.target.value })} />
              <select className="field !py-1.5 text-xs" value={m.size} onChange={(e) => up(i, { size: e.target.value as GalleryItem["size"] })}>
                <option value="normal">Normal tile</option>
                <option value="wide">Wide</option>
                <option value="tall">Tall</option>
                <option value="large">Large (2×2)</option>
              </select>
              <div className="flex gap-1 text-xs">
                <button type="button" className="chip !py-0.5" disabled={i === 0} onClick={() => set((x) => void x.gallery.items.splice(i - 1, 2, x.gallery.items[i], x.gallery.items[i - 1]))}>
                  ←
                </button>
                <button type="button" className="chip !py-0.5" disabled={i === items.length - 1} onClick={() => set((x) => void x.gallery.items.splice(i, 2, x.gallery.items[i + 1], x.gallery.items[i]))}>
                  →
                </button>
                <button type="button" className="chip ml-auto !py-0.5 text-red-300" onClick={() => set((x) => void x.gallery.items.splice(i, 1))}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {picker ? (
        <MediaPicker
          data={data}
          multiple
          folder="gallery"
          onClose={() => setPicker(false)}
          onPick={(picked) => {
            set((x) => {
              for (const m of picked) x.gallery.items.push({ ...m, id: `g-${Math.random().toString(36).slice(2, 9)}`, size: "normal" });
            });
            setPicker(false);
          }}
        />
      ) : null}
    </Panel>
  );
}

/* ---------------- page banners ---------------- */

const PAGE_LABELS: Record<string, string> = {
  shop: "Shop",
  about: "About",
  book: "Book",
  process: "Process",
  materials: "Materials",
  styles: "Styles",
  care: "Care",
  faq: "FAQ",
  support: "Support",
  contact: "Contact",
  gallery: "Gallery",
};

function BannerEditor({ data, c, set }: EditorProps) {
  return (
    <Panel title="Page banners">
      <p className="-mt-2 mb-5 text-xs text-neutral-500">Add a photo or looping video behind the title at the top of each page. Leave empty for the clean text header.</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {BANNER_PAGES.map((p) => (
          <div key={p} className="rounded-2xl border border-border p-4">
            <MediaField
              data={data}
              label={PAGE_LABELS[p] ?? p}
              folder="pages"
              value={c.pages[p]?.heroMedia ?? null}
              onChange={(m) => set((x) => void (x.pages[p] = { heroMedia: m }))}
            />
          </div>
        ))}
      </div>
    </Panel>
  );
}
