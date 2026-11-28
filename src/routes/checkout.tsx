import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/site/PageShell";
import { ErrorNote, Field, Honeypot } from "@/components/shop/ui";
import { useI18n } from "@/lib/i18n";
import { checkoutCart } from "@/lib/shop/api";
import { cartTotals, useCart, useCatalog } from "@/lib/shop/cart";
import { imageSrc } from "@/lib/shop/images";
import { localized, money, productCover } from "@/lib/shop/types";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout — WAYS" }, { name: "robots", content: "noindex" }] }),
  component: CheckoutPage,
});

export const emptyContact = { name: "", email: "", phone: "", address: "", instagram: "", notes: "" };

function CheckoutPage() {
  const { t, lang } = useI18n();
  const { products, settings, onlinePayments, storageReady } = useCatalog();
  const { lines, clear } = useCart();
  const navigate = useNavigate();
  const totals = cartTotals(lines, products, settings.payments.depositPercent);
  const [contact, setContact] = useState(emptyContact);
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(storageReady ? null : "storage_unavailable");
  const up = (k: keyof typeof contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setContact((c) => ({ ...c, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await checkoutCart({
        data: { items: totals.rows.map((r) => ({ productId: r.product.id, variantId: r.variant?.id, qty: r.line.qty })), contact, lang, website: hp || undefined },
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      clear();
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
      else await navigate({ to: "/order/$orderId", params: { orderId: res.orderId }, search: { placed: 1 } });
    } catch {
      setError("invalid");
    } finally {
      setBusy(false);
    }
  }

  if (totals.rows.length === 0) {
    return (
      <PageShell>
        <div className="px-6 py-40 text-center">
          <p className="text-neutral-400">{t("cart.empty")}</p>
          <Link to="/shop" className="btn-gold mt-8">
            {t("home.ctaShop")}
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <section className="px-6 py-14">
        <div className="mx-auto max-w-[1200px]">
          <h1 className="font-display text-6xl tracking-tight">{t("checkout.title")}</h1>
          <form onSubmit={submit} className="relative mt-10 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
            <Honeypot value={hp} onChange={setHp} />
            <div className="surface p-6 md:p-8">
              <p className="eyebrow">{t("checkout.details")}</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label={t("common.name")}>
                  <input required autoComplete="name" className="field" value={contact.name} onChange={up("name")} />
                </Field>
                <Field label={t("common.email")}>
                  <input required type="email" autoComplete="email" className="field" value={contact.email} onChange={up("email")} />
                </Field>
                <Field label={t("common.phone")}>
                  <input autoComplete="tel" className="field" value={contact.phone} onChange={up("phone")} />
                </Field>
                <Field label={t("common.instagram")} hint={t("common.optional")}>
                  <input className="field" placeholder="@" value={contact.instagram} onChange={up("instagram")} />
                </Field>
                <Field label={t("common.address")} full>
                  <input autoComplete="street-address" className="field" value={contact.address} onChange={up("address")} />
                </Field>
                <Field label={t("common.notes")} hint={t("common.optional")} full>
                  <textarea rows={3} className="field" value={contact.notes} onChange={up("notes")} />
                </Field>
              </div>
            </div>

            <aside className="surface h-fit p-6 md:p-8 lg:sticky lg:top-24">
              <p className="eyebrow">{t("checkout.summary")}</p>
              <ul className="mt-5 space-y-4">
                {totals.rows.map(({ key, line, product, variant, unitPrice }) => (
                  <li key={key} className="flex items-center gap-3">
                    <img src={imageSrc(productCover(product))} alt="" className="size-14 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{localized(lang, product.name, product.nameI18n)}</p>
                      <p className="text-xs text-neutral-500">
                        {variant ? `${variant.name} · ` : ""}× {line.qty}
                        {product.kind === "made_to_order" ? ` · ${settings.payments.depositPercent}% ${t("common.deposit")}` : ""}
                      </p>
                    </div>
                    <span className="text-sm tabular-nums">{money(unitPrice * line.qty)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 space-y-2 border-t border-border pt-5 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-400">{t("common.total")}</span>
                  <span className="tabular-nums">{money(totals.subtotal)}</span>
                </div>
                {totals.later > 0 ? (
                  <div className="flex justify-between text-neutral-500">
                    <span>{t("common.balanceLater")}</span>
                    <span className="tabular-nums">{money(totals.later)}</span>
                  </div>
                ) : null}
                <div className="flex items-baseline justify-between pt-2">
                  <span className="text-xs uppercase tracking-[0.18em]">{t("common.dueToday")}</span>
                  <span className="font-display text-4xl text-accent">{money(totals.dueNow)}</span>
                </div>
              </div>
              <div className="mt-6 space-y-3">
                <ErrorNote code={error} />
                <button type="submit" disabled={busy || !storageReady} className="btn-gold w-full">
                  {busy ? t("checkout.processing") : onlinePayments ? t("checkout.payCard", { amount: money(totals.dueNow) }) : t("checkout.placeOrder")}
                </button>
                <p className="text-xs leading-relaxed text-neutral-500">
                  {onlinePayments ? t("checkout.cardNote") : `${t("checkout.manualNote")} ${settings.payments.manualInstructions}`}
                </p>
                <p className="text-[11px] text-neutral-600">
                  {t("checkout.agree")}{" "}
                  <Link to="/support" className="underline hover:text-foreground">
                    {t("support.policies")}
                  </Link>
                </p>
              </div>
            </aside>
          </form>
        </div>
      </section>
    </PageShell>
  );
}
