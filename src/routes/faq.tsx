import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { useState } from "react";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — WAYS" },
      { name: "description", content: "Answers on impressions, materials, timelines, care and pricing." },
      { property: "og:title", content: "FAQ — WAYS" },
      { property: "og:description", content: "Everything you need to order with confidence." },
    ],
  }),
  component: FaqPage,
});

const FAQ = [
  {
    q: "How do impressions work?",
    a: "You can order a professional WAYS mold kit shipped to your door, book an in-person impression with an approved dental professional, or send us existing approved impressions.",
  },
  {
    q: "How long does production take?",
    a: "Once we receive approved impressions, most custom sets take 2–4 weeks. Iced-out and highly custom pieces can take 4–6 weeks.",
  },
  {
    q: "What metals do you offer?",
    a: "Silver, dental gold, 10K and 14K gold. Nothing is plated — every set is solid precious metal.",
  },
  {
    q: "Can I customize any style?",
    a: "Yes. Every style on the site is a starting point. Add cuts, diamonds, lettering, two-tone metals or any concept you'd like — book a consultation if you want us to design with you.",
  },
  {
    q: "Do you require a deposit?",
    a: "Custom orders typically require a deposit to begin. You can pay a deposit or in full at checkout; remaining balance is due before shipping.",
  },
  {
    q: "How do I care for my grillz?",
    a: "Rinse before and after wear, brush with warm water and a soft brush, and store dry in the provided case. See our Care page for more.",
  },
  {
    q: "Do you ship internationally?",
    a: "Yes — we ship worldwide with insured, tracked delivery.",
  },
  {
    q: "Are grillz safe to wear?",
    a: "When crafted from biocompatible metals and fitted from professional impressions, grillz are generally safe for occasional wear. Consult your dentist about any specific oral-health concerns.",
  },
];

function FaqPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <PageShell>
      <PageHero
        eyebrow="Frequently asked"
        title="Answers."
        intro="Impressions, timelines, care, materials — the short version."
      />
      <section className="px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <ul className="divide-y divide-border border-y border-border">
            {FAQ.map((item, i) => {
              const isOpen = open === i;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-6 py-6 text-left"
                  >
                    <span className="font-display text-xl uppercase tracking-tight md:text-2xl">
                      {item.q}
                    </span>
                    <span className="text-2xl text-accent">{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen ? (
                    <p className="pb-8 text-neutral-400">{item.a}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </PageShell>
  );
}
