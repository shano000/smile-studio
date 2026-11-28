import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { useI18n } from "@/lib/i18n";
import { useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { localized, money, type Product } from "@/lib/shop/types";

const CATEGORIES = ["grillz", "kits", "care", "other"] as const;

export const Route = createFileRoute("/shop/")({
  validateSearch: z.object({ category: z.enum(CATEGORIES).optional() }),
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
  const { t } = useI18n();
  const { products } = useCatalog();
  const { category } = Route.useSearch();
  const present = CATEGORIES.filter((c) => products.some((p) => p.category === c));
  const list = category ? products.filter((p) => p.category === category) : products;

  return (
    <PageShell>
      <PageHero eyebrow={t("shop.eyebrow")} title={t("shop.title")} intro={t("shop.intro")} />
      <section className="px-6 py-12">
        <div className="mx-auto max-w-[1400px]">
          {present.length > 1 ? (
            <nav className="mb-10 flex flex-wrap gap-2" aria-label="Categories">
              <Link to="/shop" search={{}} className={`chip ${!category ? "border-accent bg-accent/10 text-accent" : "hover:border-accent"}`}>
                {t("shop.all")}
              </Link>
              {present.map((c) => (
                <Link key={c} to="/shop" search={{ category: c }} className={`chip ${category === c ? "border-accent bg-accent/10 text-accent" : "hover:border-accent"}`}>
                  {t(`shop.cat.${c}`)}
                </Link>
              ))}
            </nav>
          ) : null}
          {list.length === 0 ? (
            <p className="py-20 text-center text-neutral-500">{t("shop.empty")}</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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

export function ProductCard({ product: p }: { product: Product }) {
  const { t, lang } = useI18n();
  const add = useCart((s) => s.add);
  const soldOut = p.stock !== null && p.stock <= 0;
  return (
    <article className="surface group flex flex-col overflow-hidden">
      <Link to="/shop/$productId" params={{ productId: p.id }} className="relative block aspect-[4/5] overflow-hidden">
        <img src={imageSrc(p.image)} alt={p.name} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        {p.kind === "made_to_order" ? (
          <span className="chip absolute top-4 left-4 border-white/15 bg-black/60 text-[10px] backdrop-blur">{t("common.madeToOrder")}</span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <Link to="/shop/$productId" params={{ productId: p.id }} className="font-semibold hover:text-accent">
            {localized(lang, p.name, p.nameI18n)}
          </Link>
          <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{localized(lang, p.description, p.descriptionI18n)}</p>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-sm">
            {p.kind === "made_to_order" ? <span className="text-neutral-500">{t("common.from")} </span> : null}
            <span className="font-display text-2xl text-accent">{money(p.price)}</span>
          </p>
          <button type="button" disabled={soldOut} onClick={() => add(p.id)} className="btn-gold !px-4 !py-2.5">
            {soldOut ? t("common.soldOut") : t("shop.add")}
          </button>
        </div>
      </div>
    </article>
  );
}
