import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import craftsmanship from "@/assets/craftsmanship.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — WAYS" },
      { name: "description", content: "The smile is the statement. WAYS builds custom grillz that celebrate individuality and protect what's underneath." },
      { property: "og:title", content: "About WAYS" },
      { property: "og:description", content: "The smile is the statement." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const { t } = useI18n();
  const { settings } = useCatalog();
  const a = settings.about;
  const pillars = [
    ["about.mission", a.mission],
    ["about.vision", a.vision],
    ["about.craft", a.craft],
    ["about.culture", a.culture],
  ] as const;

  return (
    <PageShell>
      <PageHero eyebrow={t("about.eyebrow")} title={a.headline} />
      <section className="px-6 py-16">
        <div className="mx-auto grid max-w-[1400px] gap-14 md:grid-cols-[1.2fr_1fr] md:gap-20">
          <div className="space-y-8">
            {a.story ? <p className="font-serif text-2xl italic leading-relaxed md:text-3xl">{a.story}</p> : null}
            {a.body ? <p className="whitespace-pre-line leading-relaxed text-neutral-400">{a.body}</p> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              {pillars.map(([k, v]) =>
                v ? (
                  <div key={k} className="surface p-6">
                    <p className="eyebrow">{t(k)}</p>
                    <p className="mt-3 text-neutral-300">{v}</p>
                  </div>
                ) : null,
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/customize" className="btn-gold">
                {t("about.cta")} →
              </Link>
              <Link to="/contact" className="btn-ghost">
                {t("nav.contact")}
              </Link>
            </div>
          </div>
          <div className="space-y-5">
            <img src={editorial} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-3xl object-cover" />
            <img src={craftsmanship} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
