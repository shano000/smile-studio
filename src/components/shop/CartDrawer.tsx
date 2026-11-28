import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { cartTotals, useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { localized, money, productCover } from "@/lib/shop/types";

export function CartDrawer() {
  const { t, lang } = useI18n();
  const { products, settings } = useCatalog();
  const { lines, open, setOpen, setQty, remove } = useCart();
  const totals = cartTotals(lines, products, settings.payments.depositPercent);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label={t("common.close")}
        onClick={() => setOpen(false)}
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("cart.title")}
        className={`absolute top-0 right-0 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <p className="font-display text-3xl tracking-tight">{t("cart.title")}</p>
          <button type="button" onClick={() => setOpen(false)} className="chip hover:border-accent" tabIndex={open ? 0 : -1}>
            {t("common.close")}
          </button>
        </div>

        {totals.rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
            <p className="text-neutral-400">{t("cart.empty")}</p>
            <Link to="/shop" onClick={() => setOpen(false)} className="btn-gold" tabIndex={open ? 0 : -1}>
              {t("home.ctaShop")}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
              {totals.rows.map(({ key, line, product, variant, unitPrice }) => (
                <li key={key} className="flex gap-4 py-5">
                  <img src={imageSrc(productCover(product))} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{localized(lang, product.name, product.nameI18n)}</p>
                    {variant ? <p className="text-xs text-neutral-400">{variant.name}</p> : null}
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {product.kind === "made_to_order" ? `${t("common.from")} ${money(unitPrice)} · ${t("common.madeToOrder")}` : money(unitPrice)}
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center rounded-full border border-border">
                        <button type="button" className="px-3 py-1" aria-label="−" onClick={() => setQty(key, line.qty - 1)} tabIndex={open ? 0 : -1}>
                          −
                        </button>
                        <span className="w-6 text-center text-sm tabular-nums">{line.qty}</span>
                        <button type="button" className="px-3 py-1" aria-label="+" onClick={() => setQty(key, line.qty + 1)} tabIndex={open ? 0 : -1}>
                          +
                        </button>
                      </div>
                      <button type="button" onClick={() => remove(key)} className="text-xs text-neutral-500 underline-offset-4 hover:text-foreground hover:underline" tabIndex={open ? 0 : -1}>
                        {t("cart.remove")}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-border px-6 py-6">
              <Row label={t("common.total")} value={money(totals.subtotal)} />
              {totals.later > 0 ? <Row label={t("common.balanceLater")} value={money(totals.later)} muted /> : null}
              <Row label={t("common.dueToday")} value={money(totals.dueNow)} strong />
              <Link to="/checkout" onClick={() => setOpen(false)} className="btn-gold mt-2 w-full" tabIndex={open ? 0 : -1}>
                {t("cart.checkout")} →
              </Link>
              <button type="button" onClick={() => setOpen(false)} className="w-full py-2 text-xs text-neutral-500 hover:text-foreground" tabIndex={open ? 0 : -1}>
                {t("cart.keepShopping")}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between ${muted ? "text-neutral-500" : ""}`}>
      <span className="text-xs uppercase tracking-[0.18em]">{label}</span>
      <span className={strong ? "font-display text-3xl text-accent" : "tabular-nums"}>{value}</span>
    </div>
  );
}
