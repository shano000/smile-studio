import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
import heroImg from "@/assets/hero-grillz.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import craftsmanship from "@/assets/craftsmanship.jpg";
import { ContentBlockView, MediaView } from "@/components/site/Blocks";
import { Price } from "@/components/shop/Price";
import { SiteHeader } from "@/components/site/Header";
import { SiteFooter } from "@/components/site/Footer";
import { Marquee } from "@/components/site/Marquee";
import { GrillzPreview } from "@/components/customize/GrillzPreview";
import { useServicePrice, useModeLabel } from "@/components/shop/ui";
import { DAY_NAMES, formatTime, useI18n } from "@/lib/i18n";
import { useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { activeVariants, localized, lt, productCover } from "@/lib/shop/types";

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

function HomePage() {
  const { t, lang } = useI18n();
  const { settings, services, products, content } = useCatalog();
  const h = content.home;
  const L = (v: Parameters<typeof lt>[1], fallback: string) => lt(lang, v, fallback);
  const trust = (
    ["home.trust.solid", "home.trust.fit", "home.trust.ship", "home.trust.secure"] as const
  ).map((k, i) => L(h.trust[i], t(k)));
  const add = useCart((s) => s.add);
  const servicePrice = useServicePrice();
  const modeLabel = useModeLabel();
  const featured = products.filter((p) => p.featured).slice(0, 4);
  const bookable = services.filter((s) => s.bookable).slice(0, 6);
  const c = settings.contact;

  const SECTIONS: Record<string, ReactNode> = {
    hero: (
      <>
        {/* Hero */}
        <section className="relative flex min-h-[92svh] flex-col justify-end overflow-hidden pt-28">
          {h.hero.media ? (
            <MediaView
              media={h.hero.media}
              eager
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <img
              src={heroImg}
              alt=""
              width={1920}
              height={1080}
              className="absolute inset-0 size-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-background"
            style={{ opacity: (h.hero.overlay ?? 50) / 100 }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-background/30 to-background" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_80%,rgba(212,175,55,0.18),transparent_55%)]" />
          <div className="relative z-10 px-6 pb-14">
            <div className="mx-auto max-w-[1400px]">
              <p className="eyebrow mb-6">{L(h.hero.eyebrow, t("home.eyebrow"))}</p>
              <h1 className="font-display text-[clamp(3.6rem,13vw,13rem)] leading-[0.82] tracking-tight text-balance">
                {L(h.hero.title1, t("home.title1"))}
                <br />
                <span className="font-serif italic text-accent">
                  {L(h.hero.title2, t("home.title2"))}
                </span>
              </h1>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-neutral-300">
                {L(h.hero.lede, t("home.lede"))}
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <Link to="/shop" className="btn-gold">
                  {t("home.ctaShop")} →
                </Link>
                <Link to="/customize" className="btn-ghost">
                  {t("home.ctaDesign")}
                </Link>
                <Link to="/book" className="btn-ghost">
                  {t("home.ctaBook")}
                </Link>
              </div>
            </div>
          </div>
          <div className="relative z-10 border-t border-border bg-background/60 backdrop-blur">
            <ul className="mx-auto grid max-w-[1400px] grid-cols-2 gap-y-3 px-6 py-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-300 md:grid-cols-4">
              {trust.filter(Boolean).map((k) => (
                <li key={k} className="flex items-center gap-2.5">
                  <span className="grid size-5 place-items-center rounded-full bg-accent/15 text-[10px] text-accent">
                    ✓
                  </span>
                  {k}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </>
    ),
    featured: (
      <>
        {/* Best sellers */}
        <section className="px-6 py-24">
          <div className="mx-auto max-w-[1400px]">
            <SectionTitle
              eyebrow={t("nav.shop")}
              title={L(h.featuredTitle, t("home.featured"))}
              sub={L(h.featuredSub, t("home.featuredSub"))}
              link={{ to: "/shop", label: t("common.viewAll") }}
            />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((p) => (
                <article key={p.id} className="surface group overflow-hidden">
                  <Link to="/shop/$productId" params={{ productId: p.id }} className="block">
                    <div className="aspect-[4/5] overflow-hidden">
                      <img
                        src={imageSrc(productCover(p))}
                        alt={p.name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    </div>
                  </Link>
                  <div className="flex items-end justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <Link
                        to="/shop/$productId"
                        params={{ productId: p.id }}
                        className="block truncate font-semibold hover:text-accent"
                      >
                        {localized(lang, p.name, p.nameI18n)}
                      </Link>
                      <p className="mt-1">
                        <Price product={p} size="sm" />
                      </p>
                    </div>
                    {activeVariants(p).length ? (
                      <Link
                        to="/shop/$productId"
                        params={{ productId: p.id }}
                        className="chip shrink-0 hover:border-accent hover:text-accent"
                      >
                        {t("shop.option")} →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => add(p.id)}
                        className="chip shrink-0 hover:border-accent hover:text-accent"
                        aria-label={`${t("shop.add")}: ${p.name}`}
                      >
                        + {t("nav.cart")}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </>
    ),
    studio: (
      <>
        {/* Live 3D studio */}
        <section className="border-y border-border bg-[var(--stage)]">
          <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-6 py-20 lg:grid-cols-2">
            <div className="h-[420px] overflow-hidden rounded-3xl md:h-[520px]">
              <GrillzPreview />
            </div>
            <div>
              <p className="eyebrow">{t("home.studioEyebrow")}</p>
              <h2 className="mt-5 font-display text-6xl leading-[0.9] tracking-tight md:text-7xl">
                {t("home.studioTitle")}
              </h2>
              <p className="mt-6 max-w-md text-neutral-400">{t("home.studioBody")}</p>
              <Link to="/customize" className="btn-gold mt-8">
                {t("home.studioCta")} →
              </Link>
            </div>
          </div>
        </section>
      </>
    ),
    services: (
      <>
        {/* Services & pricing */}
        <section className="px-6 py-24">
          <div className="mx-auto max-w-[1400px]">
            <SectionTitle
              eyebrow={t("nav.services")}
              title={t("home.services")}
              sub={t("home.servicesSub")}
              link={{ to: "/book", label: t("home.ctaBook") }}
            />
            <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {bookable.map((s) => (
                <li key={s.id} className="surface flex flex-col justify-between gap-6 p-6">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-lg font-semibold">
                        {localized(lang, s.name, s.nameI18n)}
                      </h3>
                      <span className="shrink-0 font-display text-2xl text-accent">
                        {servicePrice(s)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                      {localized(lang, s.description, s.descriptionI18n)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-neutral-500">
                      {t("common.minutes", { n: s.durationMin })} · {modeLabel(s.mode)}
                    </span>
                    <Link
                      to="/book"
                      search={{ service: s.id }}
                      className="chip hover:border-accent hover:text-accent"
                    >
                      {t("nav.book")} →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </>
    ),
    marquee: (
      <>
        <Marquee items={trust.filter(Boolean)} />
      </>
    ),
    process: (
      <>
        {/* How it works */}
        <section className="px-6 py-24">
          <div className="mx-auto max-w-[1400px]">
            <SectionTitle eyebrow={t("nav.process")} title={t("home.how")} />
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {([1, 2, 3, 4] as const).map((n) => (
                <li key={n} className="surface p-6">
                  <span className="font-serif text-4xl italic text-accent">0{n}</span>
                  <h3 className="mt-4 text-lg font-semibold uppercase tracking-tight">
                    {L(h.process[n - 1]?.title, t(`home.how${n}t`))}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                    {L(h.process[n - 1]?.body, t(`home.how${n}b`))}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </>
    ),
    story: (
      <>
        {/* Story */}
        <section className="border-t border-border">
          <div className="grid md:grid-cols-2">
            {h.storyMedia ? (
              <MediaView
                media={h.storyMedia}
                className="aspect-square size-full object-cover md:aspect-auto"
              />
            ) : (
              <img
                src={editorial}
                alt=""
                loading="lazy"
                className="aspect-square size-full object-cover md:aspect-auto"
              />
            )}
            <div className="flex flex-col justify-center px-6 py-20 md:px-16">
              <p className="eyebrow">{t("about.eyebrow")}</p>
              <h2 className="mt-5 font-display text-5xl leading-[0.95] tracking-tight md:text-6xl">
                {settings.about.headline}
              </h2>
              <p className="mt-6 max-w-lg font-serif text-xl italic leading-relaxed text-neutral-300">
                {settings.about.story}
              </p>
              <Link to="/about" className="btn-ghost mt-8 self-start">
                {t("nav.about")} →
              </Link>
            </div>
          </div>
        </section>
      </>
    ),
    visit: (
      <>
        {/* Visit + FAQ */}
        <section className="border-t border-border px-6 py-24">
          <div className="mx-auto grid max-w-[1400px] gap-6 lg:grid-cols-[1fr_1.3fr]">
            <div className="surface overflow-hidden">
              {h.visitMedia ? (
                <MediaView media={h.visitMedia} className="h-44 w-full object-cover" />
              ) : (
                <img
                  src={craftsmanship}
                  alt=""
                  loading="lazy"
                  className="h-44 w-full object-cover opacity-80"
                />
              )}
              <div className="space-y-6 p-7">
                <div>
                  <p className="eyebrow">{t("home.visit")}</p>
                  <p className="mt-3 text-lg">
                    {[c.address, c.city].filter(Boolean).join(", ") || t("home.byAppointment")}
                  </p>
                  {c.mapUrl ? (
                    <a
                      href={c.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-sm text-accent hover:underline"
                    >
                      {t("home.directions")} →
                    </a>
                  ) : null}
                </div>
                <div>
                  <p className="eyebrow">{t("home.hours")}</p>
                  <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-neutral-300">
                    {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                      const h = settings.hours.find((x) => x.day === d);
                      return (
                        <li key={d} className="flex justify-between gap-2">
                          <span className="text-neutral-500">{DAY_NAMES[lang][d]}</span>
                          <span>
                            {!h || h.closed
                              ? t("common.closed")
                              : `${formatTime(h.open)}–${formatTime(h.close)}`}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.instagram ? (
                    <a
                      className="chip hover:border-accent hover:text-accent"
                      href={`https://instagram.com/${c.instagram}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      @{c.instagram}
                    </a>
                  ) : null}
                  {c.phone ? (
                    <a
                      className="chip hover:border-accent hover:text-accent"
                      href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}
                    >
                      {c.phone}
                    </a>
                  ) : null}
                  {c.email ? (
                    <a
                      className="chip hover:border-accent hover:text-accent"
                      href={`mailto:${c.email}`}
                    >
                      {c.email}
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
            <div>
              <SectionTitle
                eyebrow={t("nav.faq")}
                title={t("home.faq")}
                link={{ to: "/support", label: t("nav.support") }}
              />
              <div className="mt-8 divide-y divide-border border-y border-border">
                {settings.support.faq.slice(0, 5).map((f) => (
                  <details key={f.q} className="group py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                      {f.q}
                      <span className="text-accent transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-neutral-400">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </>
    ),
    cta: (
      <>
        {/* Final CTA */}
        <section className="border-t border-border px-6 py-32 text-center">
          <h2 className="font-serif text-[clamp(2.8rem,8vw,7rem)] italic leading-[0.95]">
            {L(h.finalTitle, t("home.finalTitle"))}
          </h2>
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            <Link to="/customize" className="btn-gold">
              {t("home.ctaDesign")} →
            </Link>
            <Link to="/book" className="btn-ghost">
              {t("home.ctaBook")}
            </Link>
          </div>
        </section>
      </>
    ),
  };

  return (
    <div className="bg-background text-foreground">
      <SiteHeader />

      {h.sections.map((sec) => {
        if (!sec.enabled) return null;
        const node: ReactNode = sec.block ? (
          <ContentBlockView block={sec.block} />
        ) : (
          (SECTIONS[sec.id] ?? null)
        );
        return <Fragment key={sec.id}>{node}</Fragment>;
      })}

      <SiteFooter />
    </div>
  );
}

function SectionTitle({
  eyebrow,
  title,
  sub,
  link,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  link?: { to: string; label: string };
}) {
  return (
    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-4 font-display text-5xl leading-none tracking-tight md:text-6xl">
          {title}
        </h2>
        {sub ? <p className="mt-4 max-w-xl text-neutral-400">{sub}</p> : null}
      </div>
      {link ? (
        <Link to={link.to as never} className="btn-ghost shrink-0 self-start md:self-auto">
          {link.label} →
        </Link>
      ) : null}
    </div>
  );
}
