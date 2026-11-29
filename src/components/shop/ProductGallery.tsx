import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { imageSrc, mediaUrl } from "@/lib/shop/images";
import type { MediaRef } from "@/lib/shop/types";

const ProductModel = lazy(() => import("@/components/shop/ProductModel"));

/** Product media viewer: swipeable main stage, thumbnails, videos, and an optional 3D tab. */
export function ProductGallery({ media, name, style3d }: { media: MediaRef[]; name: string; style3d?: string }) {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const slides: (MediaRef | { kind: "3d" })[] = [...media, ...(style3d ? [{ kind: "3d" as const }] : [])];
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  // Keep the swipe track and the selected thumbnail in sync.
  const go = (n: number) => {
    const next = (n + slides.length) % slides.length;
    setI(next);
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * next, behavior: "smooth" });
  };
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== i) setI(n);
  };

  if (!slides.length) return <div className="surface aspect-square" />;

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(i + 1);
        if (e.key === "ArrowLeft") go(i - 1);
      }}
    >
      <div className="surface relative aspect-square overflow-hidden">
        <div ref={track} onScroll={onScroll} className="no-scrollbar flex size-full snap-x snap-mandatory overflow-x-auto" tabIndex={0} aria-roledescription="carousel" aria-label={name}>
          {slides.map((m, n) => (
            <div key={n} className="relative size-full shrink-0 snap-center" aria-label={t("shop.media", { n: n + 1, total: slides.length })} role="group">
              {m.kind === "3d" ? (
                mounted && i === n ? (
                  <Suspense fallback={<div className="grid size-full place-items-center text-xs text-neutral-500">{t("common.loading")}</div>}>
                    <ProductModel style={style3d!} />
                  </Suspense>
                ) : (
                  <div className="grid size-full place-items-center text-xs text-neutral-500">3D</div>
                )
              ) : m.kind === "video" ? (
                <video
                  src={mediaUrl(m.src)}
                  poster={m.poster ? imageSrc(m.poster) : undefined}
                  className="size-full object-cover"
                  controls
                  playsInline
                  muted
                  loop
                  preload="metadata"
                  aria-label={m.alt || name}
                />
              ) : (
                <img src={imageSrc(m.src)} alt={m.alt || name} loading={n === 0 ? "eager" : "lazy"} className="size-full object-cover" draggable={false} />
              )}
            </div>
          ))}
        </div>
        {slides.length > 1 ? (
          <>
            <button type="button" onClick={() => go(i - 1)} aria-label="Previous" className="studio-glass absolute top-1/2 left-3 hidden size-10 -translate-y-1/2 place-items-center rounded-full md:grid">
              ‹
            </button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next" className="studio-glass absolute top-1/2 right-3 hidden size-10 -translate-y-1/2 place-items-center rounded-full md:grid">
              ›
            </button>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 md:hidden">
              {slides.map((_, n) => (
                <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-accent" : "w-1.5 bg-white/50"}`} />
              ))}
            </div>
          </>
        ) : null}
      </div>
      {slides.length > 1 ? (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {slides.map((m, n) => (
            <button
              key={n}
              type="button"
              onClick={() => go(n)}
              aria-label={m.kind === "3d" ? t("shop.preview3d") : t("shop.media", { n: n + 1, total: slides.length })}
              aria-current={n === i}
              className={`relative size-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors sm:size-20 ${n === i ? "border-accent" : "border-transparent opacity-70 hover:opacity-100"}`}
            >
              {m.kind === "3d" ? (
                <span className="grid size-full place-items-center bg-[var(--stage)] text-[10px] font-bold tracking-widest text-accent">3D</span>
              ) : m.kind === "video" ? (
                <>
                  {m.poster ? <img src={imageSrc(m.poster)} alt="" className="size-full object-cover" /> : <video src={mediaUrl(m.src)} muted preload="metadata" className="size-full object-cover" />}
                  <span className="absolute inset-0 grid place-items-center bg-black/30 text-white">▶</span>
                </>
              ) : (
                <img src={imageSrc(m.src)} alt="" loading="lazy" className="size-full object-cover" />
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
