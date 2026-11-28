import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { MediaView } from "@/components/site/Blocks";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";
import { lt, type GalleryItem } from "@/lib/shop/types";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — WAYS" },
      { name: "description", content: "Editorial lookbook of custom WAYS grillz, close-ups, craftsmanship and lifestyle." },
      { property: "og:title", content: "Gallery — WAYS" },
      { property: "og:description", content: "The WAYS lookbook." },
    ],
  }),
  component: GalleryPage,
});

const SPAN: Record<GalleryItem["size"], string> = {
  normal: "",
  wide: "md:col-span-2",
  tall: "md:row-span-2",
  large: "md:col-span-2 md:row-span-2",
};

function GalleryPage() {
  const { t, lang } = useI18n();
  const { content } = useCatalog();
  const g = content.gallery;
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((n) => (n === null ? n : (n + 1) % g.items.length));
      if (e.key === "ArrowLeft") setOpen((n) => (n === null ? n : (n - 1 + g.items.length) % g.items.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, g.items.length]);

  const current = open !== null ? g.items[open] : null;

  return (
    <PageShell>
      <PageHero eyebrow={lt(lang, g.eyebrow, t("gallery.eyebrow"))} title={lt(lang, g.title, t("gallery.title"))} />
      <section className="px-4 pt-8 pb-24 sm:px-6">
        <div className="mx-auto grid max-w-[1600px] auto-rows-[180px] grid-cols-2 gap-3 md:auto-rows-[220px] md:grid-cols-4">
          {g.items.map((item, i) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setOpen(i)}
              aria-label={item.alt || item.caption || `Open ${i + 1}`}
              className={`group relative overflow-hidden rounded-2xl bg-secondary ring-1 ring-border ${SPAN[item.size] ?? ""}`}
            >
              <MediaView media={item} className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              {item.kind === "video" ? <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-black/50 text-xs text-white">▶</span> : null}
              {item.caption ? (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-left text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                  {item.caption}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </section>
      {current ? (
        <div role="dialog" aria-modal className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background/95 p-6" onClick={() => setOpen(null)}>
          <button onClick={() => setOpen(null)} aria-label={t("common.close")} className="absolute top-6 right-6 text-2xl text-foreground">
            ✕
          </button>
          <div onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] max-w-full items-center">
            <MediaView media={current} controls className="max-h-[85vh] max-w-full object-contain" />
          </div>
          {current.caption ? <p className="text-sm text-neutral-400">{current.caption}</p> : null}
        </div>
      ) : null}
    </PageShell>
  );
}
