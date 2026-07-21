import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import bottomSet from "@/assets/style-bottom-set.jpg";
import singleFang from "@/assets/style-single-fang.jpg";
import customBridge from "@/assets/style-custom-bridge.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import hero from "@/assets/hero-grillz.jpg";
import materials from "@/assets/materials-lineup.jpg";

export const Route = createFileRoute("/styles")({
  head: () => ({
    meta: [
      { title: "Styles — WAYS Custom Grillz" },
      {
        name: "description",
        content: "Explore the WAYS collection — tops, bottoms, fangs, bridges, iced-out and open-face sets.",
      },
      { property: "og:title", content: "Styles — WAYS Custom Grillz" },
      {
        property: "og:description",
        content: "Every style is customizable. Every set is one of one.",
      },
    ],
  }),
  component: StylesPage,
});

const STYLES = [
  { img: bottomSet, name: "Full Bottom Set", teeth: "6–8 teeth", price: "$1,200+", meta: "14K Yellow · High Polish" },
  { img: singleFang, name: "Iced Single Fang", teeth: "1 tooth", price: "$650+", meta: "VS Diamonds · 10K" },
  { img: customBridge, name: "Open-Face Bridge", teeth: "6 teeth", price: "$2,400+", meta: "Two-Tone Custom" },
  { img: editorial, name: "Signature 8-Piece", teeth: "8 teeth", price: "$1,900+", meta: "18K Solid Cut" },
  { img: hero, name: "Iced 6-Piece Top", teeth: "6 teeth", price: "$3,200+", meta: "14K · Pavé Set" },
  { img: materials, name: "Chrome Bottoms", teeth: "6 teeth", price: "$800+", meta: ".925 Silver" },
];

function StylesPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="The Collection"
        title="Every style, made yours."
        intro="Start from a signature style, then take it anywhere. Each piece is cast and hand-finished around your impressions — nothing here is off-the-shelf."
      />
      <section className="px-6 py-16">
        <div className="mx-auto grid max-w-[1600px] gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {STYLES.map((s) => (
            <Link
              key={s.name}
              to="/customize"
              className="group block"
            >
              <div className="mb-4 aspect-[4/5] overflow-hidden bg-secondary ring-1 ring-border">
                <img
                  src={s.img}
                  alt={s.name}
                  loading="lazy"
                  width={800}
                  height={1000}
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em]">{s.name}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-widest text-neutral-500">
                    {s.teeth} · {s.meta}
                  </p>
                </div>
                <span className="font-serif italic text-accent">{s.price}</span>
              </div>
            </Link>
          ))}
        </div>
        <div className="mx-auto mt-16 flex max-w-[1600px] flex-col items-center gap-6 border-t border-border pt-16 text-center">
          <p className="font-serif text-3xl italic md:text-4xl">
            Don't see it? We'll build it.
          </p>
          <Link
            to="/customize"
            className="bg-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
          >
            Start a custom design
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
