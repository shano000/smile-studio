import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/site/PageShell";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { Price, SaleBadge } from "@/components/shop/Price";
import { useI18n } from "@/lib/i18n";
import { useCart, useCatalog } from "@/lib/shop/cart";
import { activeVariants, localized, money, priceFor, productMedia, type Catalog } from "@/lib/shop/types";
import { ProductCard } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/shop/$productId")({
  head: ({ params, matches }) => {
    const catalog = (matches[0]?.loaderData as { catalog?: Catalog } | undefined)?.catalog;
    const p = catalog?.products.find((x) => x.id === params.productId);
    if (!p) return { meta: [{ title: "Shop — WAYS" }] };
    const title = p.seoTitle || `${p.name} — ${catalog!.settings.name}`;
    const desc = p.seoDescription || p.description;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
      ],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const { productId } = Route.useParams();
  const { t, lang } = useI18n();
  const { products, settings } = useCatalog();
  const add = useCart((s) => s.add);
  const p = products.find((x) => x.id === productId);
  const variants = p ? activeVariants(p) : [];
  const [variantId, setVariantId] = useState<string | undefined>(() => variants.find((v) => v.stock === null || v.stock > 0)?.id ?? variants[0]?.id);
  const [qty, setQty] = useState(1);

  const related = useMemo(() => (p ? products.filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4) : []), [p, products]);

  if (!p) {
    return (
      <PageShell>
        <div className="px-6 py-40 text-center">
          <p className="text-neutral-400">{t("shop.notFound")}</p>
          <Link to="/shop" className="btn-gold mt-8">
            {t("cart.keepShopping")}
          </Link>
        </div>
      </PageShell>
    );
  }

  const { price, stock } = priceFor(p, variantId);
  const soldOut = stock !== null && stock <= 0;
  const name = localized(lang, p.name, p.nameI18n);
  const details = localized(lang, p.details ?? "", p.detailsI18n);
  const label = p.optionLabel?.trim() || t("shop.option");
  const lowAt = p.lowStockAt ?? 3;
  const save = p.compareAtPrice && p.compareAtPrice > price ? p.compareAtPrice - price : 0;

  return (
    <PageShell>
      <section className="px-4 py-10 sm:px-6 sm:py-12">
        <div className="mx-auto grid max-w-[1300px] gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductGallery media={productMedia(p)} name={name} style3d={p.style3d} />
          </div>

          <div className="lg:pt-2">
            <Link to="/shop" search={{ category: p.category } as never} className="text-xs text-neutral-500 hover:text-foreground">
              ← {t("shop.title")}
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <SaleBadge product={p} />
              {p.kind === "made_to_order" ? <span className="chip text-[10px]">{t("common.madeToOrder")}</span> : null}
            </div>
            <h1 className="mt-3 font-display text-5xl leading-[0.9] tracking-tight sm:text-6xl">{name}</h1>
            <p className="mt-4 text-lg">
              <Price product={p} unit={variants.length ? price : undefined} size="lg" />
              {save > 0 ? <span className="ml-3 text-sm text-accent">{t("shop.save", { amount: money(save) })}</span> : null}
            </p>
            <p className="mt-6 leading-relaxed text-neutral-300">{localized(lang, p.description, p.descriptionI18n)}</p>

            {p.highlights?.length ? (
              <ul className="mt-6 space-y-2 text-sm">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-accent/15 text-[9px] text-accent">✓</span>
                    {h}
                  </li>
                ))}
              </ul>
            ) : null}

            {variants.length ? (
              <fieldset className="mt-8">
                <legend className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400">{t("shop.choose", { label })}</legend>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const out = v.stock !== null && v.stock <= 0;
                    const on = v.id === variantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setVariantId(v.id)}
                        className={`rounded-2xl border px-4 py-2.5 text-sm transition-colors ${on ? "border-accent bg-accent/10 text-accent" : "border-border hover:border-accent"} ${out ? "opacity-50 line-through" : ""}`}
                      >
                        {v.name}
                        {v.price !== null && v.price !== p.price ? <span className="ml-1.5 text-xs text-neutral-500">{money(v.price)}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <div className="surface mt-8 p-5 text-sm text-neutral-300">
              {p.kind === "made_to_order" ? t("shop.mtoNote", { pct: settings.payments.depositPercent }) : t("shop.fixedNote")}
              {stock !== null ? (
                <p className={`mt-2 text-xs ${!soldOut && stock <= lowAt ? "text-accent" : "text-neutral-500"}`}>
                  {soldOut ? t("common.soldOut") : stock <= lowAt ? t("shop.onlyLeft", { n: stock }) : t("common.inStock", { n: stock })}
                </p>
              ) : null}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border border-border" aria-label={t("shop.qty")}>
                <button type="button" className="px-4 py-3" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="−">
                  −
                </button>
                <span className="w-6 text-center tabular-nums">{qty}</span>
                <button type="button" className="px-4 py-3" onClick={() => setQty((q) => Math.min(stock ?? 20, 20, q + 1))} aria-label="+">
                  +
                </button>
              </div>
              <button type="button" disabled={soldOut || (variants.length > 0 && !variantId)} onClick={() => add(p.id, qty, variants.length ? variantId : undefined)} className="btn-gold flex-1">
                {soldOut ? t("common.soldOut") : t("shop.add")}
              </button>
            </div>
            {p.category === "grillz" ? (
              <Link to="/customize" className="btn-ghost mt-3 w-full">
                {t("shop.customize")}
              </Link>
            ) : null}

            <div className="mt-10 divide-y divide-border border-y border-border text-sm">
              {details ? (
                <Disclosure title={t("shop.details")} open>
                  {details.split(/\n\s*\n/).map((para, n) => (
                    <p key={n} className="mt-3 whitespace-pre-line leading-relaxed text-neutral-400">
                      {para}
                    </p>
                  ))}
                </Disclosure>
              ) : null}
              {p.specs?.length ? (
                <Disclosure title={t("shop.specs")}>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                    {p.specs.map((s) => (
                      <div key={s.label} className="contents">
                        <dt className="text-neutral-500">{s.label}</dt>
                        <dd className="text-neutral-300">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                </Disclosure>
              ) : null}
              {(
                [
                  ["support.shipping", settings.policies.shipping],
                  ["support.returns", settings.policies.returns],
                  ["support.warranty", settings.policies.warranty],
                ] as const
              ).map(([k, v]) =>
                v ? (
                  <Disclosure key={k} title={t(k)}>
                    <p className="mt-3 leading-relaxed text-neutral-400">{v}</p>
                  </Disclosure>
                ) : null,
              )}
            </div>
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="border-t border-border px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-[1300px]">
            <h2 className="font-display text-4xl tracking-tight">{t("shop.related")}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => (
                <ProductCard key={r.id} product={r} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}

function Disclosure({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group py-4" open={open}>
      <summary className="flex cursor-pointer list-none justify-between font-semibold">
        {title}
        <span className="text-accent transition-transform group-open:rotate-45">+</span>
      </summary>
      {children}
    </details>
  );
}
