import { useI18n } from "@/lib/i18n";
import { money, priceRange, type Product } from "@/lib/shop/types";

/** "from $X", ranges for products with options, and a struck-through "was" price on sale. */
export function Price({ product: p, unit, size = "md" }: { product: Product; unit?: number; size?: "sm" | "md" | "lg" }) {
  const { t } = useI18n();
  const { min, max } = priceRange(p);
  const value = unit ?? min;
  const showFrom = unit === undefined && (p.kind === "made_to_order" || max > min);
  const was = p.compareAtPrice && p.compareAtPrice > value ? p.compareAtPrice : null;
  const cls = size === "lg" ? "font-display text-4xl" : size === "sm" ? "font-display text-xl" : "font-display text-2xl";
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      {showFrom ? <span className="text-sm text-neutral-500">{t("common.from")}</span> : null}
      <span className={`${cls} text-accent`}>{money(value)}</span>
      {was ? <s className="text-sm text-neutral-500">{money(was)}</s> : null}
    </span>
  );
}

export function SaleBadge({ product: p, className = "" }: { product: Product; className?: string }) {
  const { t } = useI18n();
  const { min } = priceRange(p);
  if (!p.compareAtPrice || p.compareAtPrice <= min) return null;
  return <span className={`chip border-accent bg-accent text-[10px] text-accent-foreground ${className}`}>{t("shop.sale")}</span>;
}
