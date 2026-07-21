import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import craftsmanship from "@/assets/craftsmanship.jpg";
import editorial from "@/assets/editorial-smile.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — WAYS" },
      {
        name: "description",
        content: "The smile is the statement. WAYS builds custom grillz that celebrate individuality and protect what's underneath.",
      },
      { property: "og:title", content: "About WAYS" },
      { property: "og:description", content: "The smile is the statement." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="About WAYS"
        title="The smile is the statement."
      />
      <section className="grid gap-16 px-6 py-20 md:grid-cols-[1.2fr_1fr] md:gap-24">
        <div className="space-y-8">
          <p className="font-serif text-2xl italic leading-relaxed md:text-3xl">
            WAYS was created to help people celebrate their individuality through custom
            grillz — and to encourage them to care for the natural smile beneath the
            jewelry.
          </p>
          <p className="text-neutral-400 leading-relaxed">
            As grillz continue to grow across music, fashion, Black culture, Caribbean
            culture and modern self-expression, WAYS is building a more responsible
            experience: better craftsmanship, honest education, and future collaboration
            with dental professionals.
          </p>
          <div className="grid gap-8 border-t border-border pt-8 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
                Mission
              </p>
              <p className="mt-3 text-neutral-300">
                Custom jewelry for your smile. Honest care for what's underneath.
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
                Vision
              </p>
              <p className="mt-3 text-neutral-300">
                A grillz house that partners with dentists, not one that ignores them.
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
                Craft
              </p>
              <p className="mt-3 text-neutral-300">
                Hand-cast, hand-polished, precision-set — nothing plated, nothing rushed.
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
                Culture
              </p>
              <p className="mt-3 text-neutral-300">
                Rooted in the Caribbean. Built for anyone who wants to smile louder.
              </p>
            </div>
          </div>
          <Link
            to="/customize"
            className="mt-6 inline-block bg-accent px-8 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
          >
            Design your set
          </Link>
        </div>
        <div className="space-y-6">
          <img
            src={editorial}
            alt="Portrait smiling with custom gold grillz"
            loading="lazy"
            width={1400}
            height={1600}
            className="aspect-[4/5] w-full object-cover"
          />
          <img
            src={craftsmanship}
            alt="Jeweler polishing a grill"
            loading="lazy"
            width={1600}
            height={1000}
            className="aspect-[16/10] w-full object-cover"
          />
        </div>
      </section>
    </PageShell>
  );
}
