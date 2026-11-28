import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { PageShell } from "@/components/site/PageShell";
import { useI18n } from "@/lib/i18n";
import { useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { localized, money } from "@/lib/shop/types";

const ProductModel = lazy(() => import("@/components/shop/ProductModel"));

export const Route = createFileRoute("/shop/$productId")({
  head: () => ({ meta: [{ title: "Shop — WAYS" }] }),
  component: ProductPage,
});

function ProductPage() {
  const { productId } = Route.useParams();
  const { t, lang } = useI18n();
  const { products, settings } = useCatalog();
  const add = useCart((s) => s.add);
  const p = products.find((x) => x.id === productId);
  const [view, setView] = useState<"photo" | "3d">("photo");
  const [qty, setQty] = useState(1);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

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

  const soldOut = p.stock !== null && p.stock <= 0;
  const name = localized(lang, p.name, p.nameI18n);

  return (
    <PageShell>
      <section className="px-6 py-12">
        <div className="mx-auto grid max-w-[1300px] gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="surface relative aspect-square overflow-hidden">
              {view === "3d" && p.style3d && mounted ? (
                <Suspense fallback={<div className="grid size-full place-items-center text-xs text-neutral-500">{t("common.loading")}</div>}>
                  <ProductModel style={p.style3d} />
                </Suspense>
              ) : (
                <img src={imageSrc(p.image)} alt={name} className="size-full object-cover" />
              )}
            </div>
            {p.style3d ? (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setView("photo")} className={`chip ${view === "photo" ? "border-accent text-accent" : ""}`}>
                  Photo
                </button>
                <button type="button" onClick={() => setView("3d")} className={`chip ${view === "3d" ? "border-accent text-accent" : ""}`}>
                  {t("shop.preview3d")}
                </button>
              </div>
            ) : null}
          </div>

          <div className="lg:pt-6">
            <Link to="/shop" className="text-xs text-neutral-500 hover:text-foreground">
              ← {t("shop.title")}
            </Link>
            <h1 className="mt-4 font-display text-6xl leading-[0.9] tracking-tight">{name}</h1>
            <p className="mt-4 text-lg">
              {p.kind === "made_to_order" ? <span className="text-neutral-500">{t("common.from")} </span> : null}
              <span className="font-display text-4xl text-accent">{money(p.price)}</span>
            </p>
            <p className="mt-6 leading-relaxed text-neutral-300">{localized(lang, p.description, p.descriptionI18n)}</p>

            <div className="surface mt-8 p-5 text-sm text-neutral-300">
              {p.kind === "made_to_order" ? t("shop.mtoNote", { pct: settings.payments.depositPercent }) : t("shop.fixedNote")}
              {p.stock !== null ? <p className="mt-2 text-xs text-neutral-500">{soldOut ? t("common.soldOut") : t("common.inStock", { n: p.stock })}</p> : null}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border border-border" aria-label={t("shop.qty")}>
                <button type="button" className="px-4 py-3" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="−">
                  −
                </button>
                <span className="w-6 text-center tabular-nums">{qty}</span>
                <button type="button" className="px-4 py-3" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="+">
                  +
                </button>
              </div>
              <button type="button" disabled={soldOut} onClick={() => add(p.id, qty)} className="btn-gold flex-1">
                {soldOut ? t("common.soldOut") : t("shop.add")}
              </button>
            </div>
            {p.category === "grillz" ? (
              <Link to="/customize" className="btn-ghost mt-3 w-full">
                {t("shop.customize")}
              </Link>
            ) : null}

            <div className="mt-10 divide-y divide-border border-y border-border text-sm">
              {(
                [
                  ["support.shipping", settings.policies.shipping],
                  ["support.returns", settings.policies.returns],
                  ["support.warranty", settings.policies.warranty],
                ] as const
              ).map(([k, v]) =>
                v ? (
                  <details key={k} className="group py-4">
                    <summary className="flex cursor-pointer list-none justify-between font-semibold">
                      {t(k)}
                      <span className="text-accent transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 leading-relaxed text-neutral-400">{v}</p>
                  </details>
                ) : null,
              )}
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
