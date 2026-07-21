import { createFileRoute, Link } from "@tanstack/react-router";
import heroImg from "@/assets/hero-grillz.jpg";
import bottomSet from "@/assets/style-bottom-set.jpg";
import singleFang from "@/assets/style-single-fang.jpg";
import customBridge from "@/assets/style-custom-bridge.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import materials from "@/assets/materials-lineup.jpg";
import craftsmanship from "@/assets/craftsmanship.jpg";
import { SiteHeader } from "@/components/site/Header";
import { SiteFooter } from "@/components/site/Footer";
import { Marquee } from "@/components/site/Marquee";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        property: "og:image",
        content: "https://project--3243ab73-44f6-491c-9163-a8cf9c518556.lovable.app/og-cover.jpg",
      },
    ],
  }),
  component: HomePage,
});

const STYLES = [
  { img: bottomSet, name: "Full Bottom Set", price: "$1,200+", meta: "14K Yellow" },
  { img: singleFang, name: "Iced Single Fang", price: "$650+", meta: "VS Diamonds" },
  { img: customBridge, name: "Open-Face Bridge", price: "$2,400+", meta: "Two-Tone Custom" },
  { img: editorial, name: "Signature 8-Piece", price: "$1,900+", meta: "18K Solid Cut" },
];

const MATERIALS = [
  { name: "18K Yellow", tag: "Pure Luxury" },
  { name: ".925 Silver", tag: "Raw Chrome" },
  { name: "VS Diamonds", tag: "Optical Grade" },
  { name: "10K Rose", tag: "Daily Wear" },
];

const STEPS = [
  { n: "01", title: "Consultation", body: "Virtual or in-person design session to map your aesthetic." },
  { n: "02", title: "Impression Kit", body: "Medical-grade mold kit shipped to your door — or book a pro." },
  { n: "03", title: "3D Modeling", body: "Digital rendering of your grillz for perfect structural fit." },
  { n: "04", title: "Cast & Polish", body: "Molten gold cast and hand-polished to mirror finish." },
  { n: "05", title: "Gem Setting", body: "Precision micro-setting of stones by master jewelers." },
  { n: "06", title: "The Reveal", body: "Vault-grade packaging. Unbox the smile of a lifetime." },
];

function HomePage() {
  return (
    <div className="bg-background text-foreground">
      <SiteHeader />

      {/* Hero */}
      <section className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden pt-24">
        <img
          src={heroImg}
          alt="Macro shot of custom gold grillz in cinematic vault lighting"
          width={1920}
          height={1080}
          className="absolute inset-0 size-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/20 to-background" />

        <div className="relative z-10 px-6 pb-20">
          <div className="mx-auto max-w-[1600px]">
            <p className="mb-6 text-[10px] font-bold uppercase tracking-[0.4em] text-accent">
              WAYS — The Custom Grillz House
            </p>
            <h1 className="font-display text-[clamp(4rem,17vw,19rem)] leading-[0.82] tracking-tighter text-balance">
              WHY AREN'T
              <br />
              <span className="italic text-accent" style={{ fontFamily: "'Playfair Display', serif" }}>
                you smiling?
              </span>
            </h1>
            <div className="mt-12 flex flex-col items-start gap-6 md:flex-row md:items-end">
              <Link
                to="/customize"
                className="group inline-flex items-center gap-3 bg-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground transition-all hover:bg-foreground"
              >
                Design your grillz
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link
                to="/styles"
                className="inline-flex items-center gap-3 border border-border px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-foreground transition-colors hover:border-accent hover:text-accent"
              >
                Explore styles
              </Link>
              <p className="max-w-xs text-[11px] font-light uppercase leading-relaxed tracking-widest text-neutral-400">
                Hand-crafted custom gold, silver, and diamond grillz. Made to fit only you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Statement */}
      <section className="border-t border-border px-6 py-32">
        <div className="mx-auto max-w-[1600px]">
          <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
            Your smile is art
          </p>
          <p className="mt-8 max-w-4xl font-serif text-3xl italic leading-tight text-neutral-200 md:text-5xl">
            Your smile is already one of one. Your grillz should be too — cast, cut,
            and set around the exact shape of{" "}
            <span className="text-accent">you</span>.
          </p>
        </div>
      </section>

      {/* Styles Rail */}
      <section className="border-t border-border py-24">
        <div className="mb-12 flex items-end justify-between px-6">
          <div className="mx-auto flex w-full max-w-[1600px] items-end justify-between">
            <h2 className="font-serif text-4xl italic md:text-5xl">The Collection</h2>
            <Link
              to="/styles"
              className="font-display text-lg uppercase tracking-[0.25em] text-accent hover:text-foreground"
            >
              View all →
            </Link>
          </div>
        </div>

        <div className="no-scrollbar flex gap-4 overflow-x-auto px-6 pb-4">
          {STYLES.map((s) => (
            <Link
              key={s.name}
              to="/customize"
              className="group block min-w-[280px] shrink-0 md:min-w-[340px]"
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
                    {s.meta}
                  </p>
                </div>
                <span className="font-serif italic text-accent">{s.price}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Interactive teaser */}
      <section className="relative overflow-hidden border-t border-border">
        <div className="grid gap-0 md:grid-cols-2">
          <div className="relative aspect-square md:aspect-auto">
            <img
              src={editorial}
              alt="Editorial portrait wearing custom WAYS grillz"
              loading="lazy"
              width={1400}
              height={1600}
              className="size-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center px-6 py-24 md:px-16">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Customize
            </p>
            <h2 className="mt-6 font-display text-6xl uppercase leading-none tracking-tighter md:text-8xl">
              Made to
              <br />
              <span className="italic text-accent" style={{ fontFamily: "'Playfair Display', serif" }}>
                be seen.
              </span>
            </h2>
            <p className="mt-8 max-w-md text-neutral-400">
              Rotate a 3D preview, pick your teeth, swap metals, and see your custom set
              come together in real time. Save it, book a mold, or ship an impression kit
              to your door.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/customize"
                className="bg-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
              >
                Open the studio
              </Link>
              <Link
                to="/process"
                className="border border-border px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
              >
                See how it works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <Marquee
        items={[
          "Protect the smile beneath the shine",
          "Dental-grade materials only",
          "Hand-finished in-house",
          "Ships worldwide",
        ]}
      />

      {/* Dental/Materials Band */}
      <section className="relative overflow-hidden bg-foreground px-6 py-24 text-background">
        <div className="mx-auto max-w-[1600px]">
          <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
            Materials × Care
          </p>
          <h2 className="mt-6 font-display text-6xl uppercase leading-[0.9] tracking-tighter md:text-9xl">
            Dental care <span className="text-accent">×</span> luxury
          </h2>
          <div className="mt-16 grid gap-16 md:grid-cols-2">
            <div>
              <p className="font-serif text-2xl italic leading-tight md:text-3xl">
                "Protect the smile beneath the shine. We only use biocompatible dental
                gold and precious metals — your flex should never cost your health."
              </p>
              <Link
                to="/care"
                className="mt-8 inline-flex items-center gap-3 font-display text-lg uppercase tracking-[0.25em] text-accent hover:text-background"
              >
                Read our care standard →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {MATERIALS.map((m) => (
                <div key={m.name} className="border-l border-black/10 pl-4">
                  <p className="font-display text-2xl uppercase tracking-tight">
                    {m.name}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-neutral-500">
                    {m.tag}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Blueprint */}
      <section className="border-t border-border px-6 py-32">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-16 md:flex-row md:gap-24">
          <div className="md:w-1/3">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              The Process
            </p>
            <h2 className="sticky top-32 mt-6 font-display text-6xl uppercase leading-none tracking-tighter">
              The
              <br />
              Blueprint
            </h2>
            <img
              src={craftsmanship}
              alt="Jeweler polishing a custom grill"
              loading="lazy"
              width={800}
              height={500}
              className="mt-10 hidden aspect-[4/3] w-full object-cover md:block"
            />
          </div>
          <div className="grid gap-x-8 gap-y-12 md:w-2/3 md:grid-cols-2">
            {STEPS.map((s) => (
              <div key={s.n} className="space-y-3">
                <span className="font-serif text-4xl italic text-accent">{s.n}</span>
                <h3 className="text-lg font-bold uppercase tracking-tight">{s.title}</h3>
                <p className="text-sm leading-relaxed text-neutral-500">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Materials snapshot */}
      <section className="relative overflow-hidden border-t border-border">
        <img
          src={materials}
          alt="Row of grillz samples in different metals"
          loading="lazy"
          width={1600}
          height={900}
          className="absolute inset-0 size-full object-cover opacity-40"
        />
        <div className="relative z-10 px-6 py-32">
          <div className="mx-auto max-w-[1600px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Choose your metal
            </p>
            <h2 className="mt-6 font-display text-6xl uppercase leading-none tracking-tighter md:text-8xl">
              Silver. Gold.
              <br />
              <span className="italic text-accent" style={{ fontFamily: "'Playfair Display', serif" }}>
                Diamonds.
              </span>
            </h2>
            <Link
              to="/materials"
              className="mt-10 inline-block border border-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent hover:bg-accent hover:text-accent-foreground"
            >
              Compare materials
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-border px-6 py-40 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
          Your smile is waiting
        </p>
        <h2 className="mt-8 font-serif text-[clamp(3rem,10vw,10rem)] italic leading-[0.9]">
          Seize the light.
        </h2>
        <div className="mt-14 flex flex-wrap justify-center gap-4">
          <Link
            to="/customize"
            className="bg-accent px-10 py-5 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
          >
            Start custom order
          </Link>
          <Link
            to="/book"
            className="border border-border px-10 py-5 text-sm font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
          >
            Book a consultation
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
