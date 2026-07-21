import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import hero from "@/assets/hero-grillz.jpg";
import bottomSet from "@/assets/style-bottom-set.jpg";
import singleFang from "@/assets/style-single-fang.jpg";
import customBridge from "@/assets/style-custom-bridge.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import craftsmanship from "@/assets/craftsmanship.jpg";
import materials from "@/assets/materials-lineup.jpg";
import { useState } from "react";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — WAYS" },
      {
        name: "description",
        content: "Editorial lookbook of custom WAYS grillz, close-ups, craftsmanship and lifestyle.",
      },
      { property: "og:title", content: "Gallery — WAYS" },
      { property: "og:description", content: "The WAYS lookbook." },
    ],
  }),
  component: GalleryPage,
});

const GALLERY = [
  { src: hero, alt: "Macro gold grillz", span: "md:col-span-2 md:row-span-2" },
  { src: editorial, alt: "Editorial portrait with grillz", span: "md:row-span-2" },
  { src: bottomSet, alt: "Bottom set gold grillz" },
  { src: singleFang, alt: "Diamond single fang" },
  { src: customBridge, alt: "Custom bridge two-tone" },
  { src: craftsmanship, alt: "Craftsmanship in the studio" },
  { src: materials, alt: "Materials lineup", span: "md:col-span-2" },
];

function GalleryPage() {
  const [lightbox, setLightbox] = useState<string | null>(null);
  return (
    <PageShell>
      <PageHero eyebrow="Lookbook" title="Made to be seen." />
      <section className="px-6 pb-24">
        <div className="mx-auto grid max-w-[1600px] auto-rows-[220px] grid-cols-2 gap-3 md:grid-cols-4">
          {GALLERY.map((g, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setLightbox(g.src)}
              className={`group relative overflow-hidden bg-secondary ring-1 ring-border ${g.span ?? ""}`}
            >
              <img
                src={g.src}
                alt={g.alt}
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
            </button>
          ))}
        </div>
      </section>
      {lightbox ? (
        <div
          role="dialog"
          aria-modal
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-6"
          onClick={() => setLightbox(null)}
        >
          <button
            onClick={() => setLightbox(null)}
            aria-label="Close"
            className="absolute right-6 top-6 text-2xl text-foreground"
          >
            ✕
          </button>
          <img
            src={lightbox}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : null}
    </PageShell>
  );
}
