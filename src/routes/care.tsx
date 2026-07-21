import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import editorial from "@/assets/editorial-smile.jpg";

export const Route = createFileRoute("/care")({
  head: () => ({
    meta: [
      { title: "Care — Protect the Smile Beneath the Shine | WAYS" },
      {
        name: "description",
        content: "How WAYS protects your teeth: dental-grade materials, professional impressions, and daily care guidance.",
      },
      { property: "og:title", content: "Protect the Smile Beneath the Shine — WAYS" },
      {
        property: "og:description",
        content: "Luxury for your smile. Care for what's underneath.",
      },
    ],
  }),
  component: CarePage,
});

function CarePage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="Oral care"
        title="Protect the smile beneath the shine."
        intro="Luxury for your smile. Care for what's underneath. WAYS is built on the belief that great grillz should never come at the cost of great teeth."
      />
      <section className="grid gap-0 md:grid-cols-2">
        <img
          src={editorial}
          alt="Portrait wearing WAYS grillz"
          loading="lazy"
          width={1400}
          height={1600}
          className="h-full w-full object-cover"
        />
        <div className="space-y-10 px-6 py-20 md:px-16">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Daily wear
            </p>
            <h2 className="mt-4 font-display text-4xl uppercase tracking-tight">
              Clean before wear.
            </h2>
            <p className="mt-4 text-neutral-400">
              Brush your teeth and rinse your grillz before every wear. Never wear grillz
              while sleeping or eating heavy meals — snacking and hydration are fine.
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Cleaning
            </p>
            <h2 className="mt-4 font-display text-4xl uppercase tracking-tight">
              Warm water. Soft brush.
            </h2>
            <p className="mt-4 text-neutral-400">
              Use a soft-bristle brush and warm water. Skip harsh cleaners on stone-set
              or two-tone pieces. A yearly professional polish keeps the shine.
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Impressions
            </p>
            <h2 className="mt-4 font-display text-4xl uppercase tracking-tight">
              Professional first.
            </h2>
            <p className="mt-4 text-neutral-400">
              We recommend professional dental impressions where available. A licensed
              dental professional can also spot cavities, gum recession, or fit issues
              before we cast your set.
            </p>
          </div>
        </div>
      </section>
      <section className="border-t border-border bg-secondary px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
            Disclaimer
          </p>
          <p className="mt-6 text-sm leading-relaxed text-neutral-400">
            WAYS provides custom dental jewelry and educational resources. Dental
            examinations, diagnoses, cleanings, impressions, and clinical services must
            be provided by appropriately licensed dental professionals where required.
            Customers with sensitivities or oral-health concerns should consult a
            qualified dental professional before wearing new dental jewelry.
          </p>
        </div>
      </section>
    </PageShell>
  );
}
