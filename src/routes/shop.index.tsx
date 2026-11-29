import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { z } from "zod";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { ProductCard, useCategoryLabel } from "@/components/shop/ProductCard";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";
import { localized, priceRange, type Product } from "@/lib/shop/types";

const SORTS = ["featured", "priceAsc", "priceDesc", "newest"] as const;

export const Route = createFileRoute("/shop/")({
  validateSearch: z.object({
    category: z.string().regex(/^[a-z0-9-]{1,40}$/).optional().catch(undefined),
    q: z.string().max(80).optional().catch(undefined),
    sort: z.enum(SORTS).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Shop — WAYS Custom Grillz" },
      { name: "description", content: "Shop WAYS grillz, mold kits and care. Every set is made to your impression." },
      { property: "og:title", content: "Shop WAYS" },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { t, lang } = useI18n();
  const { products, settings } = useCatalog();
  const { category, q = "", sort = "featured" } = Route.useSearch();
  const navigate = useNavigate({ from: "/shop/" });
  const catLabel = useCategoryLabel();
  const cats = (settings.categories ?? []).filter((c) => products.some((p) => p.category === c.key));

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = products.filter((p) => !category || p.category === category);
    if (needle) {
      out = out.filter((p) =>
        [p.name, localized(lang, p.name, p.nameI18n), p.description, ...(p.tags ?? []), p.sku ?? ""].some((s) => s.toLowerCase().includes(needle)),
      );
    }
    const by = {
      featured: (a: Product, b: Product) => Number(b.featured) - Number(a.featured) || a.sort - b.sort,
      priceAsc: (a: Product, b: Product) => priceRange(a).min - priceRange(b).min,
      priceDesc: (a: Product, b: Product) => priceRange(b).min - priceRange(a).min,
      newest: (a: Product, b: Product) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
    }[sort];
    return [...out].sort(by);
  }, [products, category, q, sort, lang]);

  const setSearch = (patch: { category?: string; q?: string; sort?: (typeof SORTS)[number] }) =>
    navigate({ search: (s) => ({ ...s, ...patch }), replace: true, resetScroll: false });

  return (
    <PageShell>
      <PageHero eyebrow={t("shop.eyebrow")} title={t("shop.title")} intro={t("shop.intro")} />
      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {cats.length > 1 ? (
              <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Categories">
                <button type="button" onClick={() => setSearch({ category: undefined })} className={`chip shrink-0 ${!category ? "border-accent bg-accent/10 text-accent" : "hover:border-accent"}`}>
                  {t("shop.all")}
                </button>
                {cats.map((c) => (
                  <button key={c.key} type="button" onClick={() => setSearch({ category: c.key })} className={`chip shrink-0 ${category === c.key ? "border-accent bg-accent/10 text-accent" : "hover:border-accent"}`}>
                    {catLabel(c.key)}
                  </button>
                ))}
              </nav>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <input
                type="search"
                className="field !rounded-full !py-2.5 sm:w-64"
                placeholder={t("shop.search")}
                aria-label={t("shop.search")}
                defaultValue={q}
                onChange={(e) => setSearch({ q: e.target.value || undefined })}
              />
              <select className="field !w-auto !rounded-full !py-2.5" aria-label={t("shop.sort")} value={sort} onChange={(e) => setSearch({ sort: e.target.value as (typeof SORTS)[number] })}>
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {t(`shop.sort.${s}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {list.length === 0 ? (
            <p className="py-20 text-center text-neutral-500">{q ? t("shop.noResults") : t("shop.empty")}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {list.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}
