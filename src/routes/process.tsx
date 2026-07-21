import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import craftsmanship from "@/assets/craftsmanship.jpg";

export const Route = createFileRoute("/process")({
  head: () => ({
    meta: [
      { title: "Process — WAYS Custom Grillz" },
      {
        name: "description",
        content: "From consultation to reveal — how WAYS designs, casts, and finishes every custom set.",
      },
      { property: "og:title", content: "Process — WAYS" },
      { property: "og:description", content: "Six steps from impression to reveal." },
    ],
  }),
  component: ProcessPage,
});

const STEPS = [
  { n: "01", title: "Choose Your Design", body: "Select your style, teeth, metal, finish and custom details in our studio." },
  { n: "02", title: "Complete Your Impressions", body: "Receive a WAYS mold kit at your door, or book with an approved professional." },
  { n: "03", title: "Return Your Impressions", body: "Follow the included instructions and send your impressions back for review." },
  { n: "04", title: "Handcrafted Production", body: "Our jewelers cast, shape, polish and inspect your custom piece." },
  { n: "05", title: "Receive Your Grillz", body: "Your completed set is packaged in a vault-grade case and shipped securely." },
  { n: "06", title: "Protect Your Smile", body: "You'll receive cleaning, storage, wear and oral-care guidance." },
];

function ProcessPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="How it works"
        title="The Blueprint."
        intro="Six steps. Zero shortcuts. Every set is measured, cast, and finished around you."
      />
      <section className="px-6 py-20">
        <div className="mx-auto grid max-w-[1600px] gap-16 md:grid-cols-[1fr_1.4fr]">
          <div className="md:sticky md:top-24 md:self-start">
            <img
              src={craftsmanship}
              alt="Jeweler polishing a custom grill"
              loading="lazy"
              width={1200}
              height={800}
              className="aspect-[4/3] w-full object-cover"
            />
            <p className="mt-6 font-serif text-2xl italic leading-tight">
              "The smile is the statement — we just build the frame."
            </p>
          </div>
          <ol className="space-y-14">
            {STEPS.map((s) => (
              <li key={s.n} className="border-b border-border pb-10 last:border-none">
                <div className="flex items-baseline gap-8">
                  <span className="font-serif text-5xl italic text-accent">{s.n}</span>
                  <div>
                    <h3 className="font-display text-3xl uppercase tracking-tight">{s.title}</h3>
                    <p className="mt-3 max-w-lg text-neutral-400">{s.body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="mx-auto mt-20 flex max-w-[1600px] flex-wrap justify-center gap-4 border-t border-border pt-16">
          <Link
            to="/customize"
            className="bg-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
          >
            Start your order
          </Link>
          <Link
            to="/book"
            className="border border-border px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
          >
            Book a consultation
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
