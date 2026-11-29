import { Link } from "@tanstack/react-router";
import { Price, SaleBadge } from "@/components/shop/Price";
import { useI18n } from "@/lib/i18n";
import { useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { activeVariants, isSoldOut, localized, productCover, productMedia, type Category, type Product } from "@/lib/shop/types";

export function useCategoryLabel() {
  const { lang } = useI18n();
  const { settings } = useCatalog();
  return (key: string) => {
    const c: Category | undefined = settings.categories?.find((x) => x.key === key);
    return c ? localized(lang, c.label, c.labelI18n) : key;
  };
}

export function ProductCard({ product: p }: { product: Product }) {
  const { t, lang } = useI18n();
  const add = useCart((s) => s.add);
  const soldOut = isSoldOut(p);
  const hasOptions = activeVariants(p).length > 0;
  const second = productMedia(p).filter((m) => m.kind === "image")[1];
  const name = localized(lang, p.name, p.nameI18n);
  return (
    <article className="surface group flex flex-col overflow-hidden">
      <Link to="/shop/$productId" params={{ productId: p.id }} className="relative block aspect-[4/5] overflow-hidden">
        <img src={imageSrc(productCover(p))} alt={name} loading="lazy" className="size-full object-cover transition-all duration-700 group-hover:scale-[1.04]" />
        {second ? (
          <img src={imageSrc(second.src)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        ) : null}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <SaleBadge product={p} />
          {p.kind === "made_to_order" ? <span className="chip border-white/15 bg-black/60 text-[10px] text-white backdrop-blur">{t("common.madeToOrder")}</span> : null}
          {soldOut ? <span className="chip border-white/15 bg-black/70 text-[10px] text-white backdrop-blur">{t("common.soldOut")}</span> : null}
        </div>
      </Link>
      <div className="flex flex-1 flex-col justify-between gap-3 p-4 sm:gap-4 sm:p-5">
        <div>
          <Link to="/shop/$productId" params={{ productId: p.id }} className="line-clamp-2 font-semibold hover:text-accent">
            {name}
          </Link>
          <p className="mt-1 line-clamp-2 hidden text-sm text-neutral-500 sm:block">{localized(lang, p.description, p.descriptionI18n)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Price product={p} size="sm" />
          {hasOptions ? (
            <Link to="/shop/$productId" params={{ productId: p.id }} className="btn-gold !px-4 !py-2.5">
              {t("shop.choose", { label: p.optionLabel?.trim() || t("shop.option") })}
            </Link>
          ) : (
            <button type="button" disabled={soldOut} onClick={() => add(p.id)} className="btn-gold !px-4 !py-2.5">
              {soldOut ? t("common.soldOut") : t("shop.add")}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
