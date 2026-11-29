import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { PageShell } from "@/components/site/PageShell";
import { ErrorNote, StatusPill, statusTone } from "@/components/shop/ui";
import { useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { fetchOrder, retryPayment } from "@/lib/shop/api";
import { useCatalog } from "@/lib/shop/cart";
import { money } from "@/lib/shop/types";

export const Route = createFileRoute("/order/$orderId")({
  validateSearch: z.object({
    placed: z.coerce.number().optional(),
    session_id: z.string().max(200).optional(),
    cancelled: z.coerce.number().optional(),
  }),
  loaderDeps: ({ search }) => ({ sessionId: search.session_id }),
  loader: ({ params, deps }) => fetchOrder({ data: { id: params.orderId, sessionId: deps.sessionId } }),
  head: () => ({ meta: [{ title: "Your order — WAYS" }, { name: "robots", content: "noindex" }] }),
  component: OrderPage,
});

function OrderPage() {
  const order = Route.useLoaderData();
  const search = Route.useSearch();
  const { t } = useI18n();
  const { settings, onlinePayments } = useCatalog();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!order) {
    return (
      <PageShell>
        <div className="px-6 py-40 text-center text-neutral-400">{t("order.notFound")}</div>
      </PageShell>
    );
  }

  const awaiting = order.status === "awaiting_payment";
  let banner: string | null = null;
  if (search.cancelled && awaiting) banner = t("order.cancelledPay");
  else if (!awaiting && order.payment.paidAt && search.session_id) banner = t("order.paid");
  else if (search.placed) banner = t("order.thanks");

  async function pay() {
    setBusy(true);
    setError(null);
    const res = await retryPayment({ data: { id: order!.id } });
    if (res.ok && res.checkoutUrl) window.location.assign(res.checkoutUrl);
    else {
      setError(res.ok ? "payments_offline" : res.error);
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <section className="px-6 py-14">
        <div className="mx-auto max-w-3xl space-y-6">
          {banner ? <p className="rounded-2xl border border-accent/40 bg-accent/10 px-5 py-4 text-accent">{banner}</p> : null}
          <div className="surface p-7 md:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="eyebrow">{t("order.title")}</p>
                <h1 className="mt-3 font-display text-5xl tracking-tight">{order.ref}</h1>
              </div>
              <StatusPill tone={statusTone(order.status)}>{t(`status.${order.status}` as Key)}</StatusPill>
            </div>

            <ul className="mt-8 divide-y divide-border border-y border-border">
              {order.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-4 py-3 text-sm">
                  <span>
                    {it.name}
                    {it.variantName ? <span className="text-neutral-400"> — {it.variantName}</span> : null} <span className="text-neutral-500">× {it.qty}</span>
                  </span>
                  <span className="tabular-nums">{money(it.unitPrice * it.qty)}</span>
                </li>
              ))}
            </ul>
            {order.custom ? (
              <p className="mt-4 text-xs leading-relaxed text-neutral-500">
                {[order.custom.placement, order.custom.teeth.length ? t("custom.selected", { n: order.custom.teeth.length }) : null, order.custom.finish, order.custom.impression].filter(Boolean).join(" · ")}
                {order.custom.notes ? ` — ${order.custom.notes}` : ""}
              </p>
            ) : null}

            <dl className="mt-6 space-y-2 text-sm">
              <Row k={t("common.total")} v={money(order.subtotal)} />
              {order.balanceLater > 0 ? <Row k={t("common.balanceLater")} v={money(order.balanceLater)} muted /> : null}
              <Row k={t("common.dueToday")} v={money(order.amountDueNow)} />
              {order.payment.paidAmount > 0 ? <Row k={t("order.paidAmount")} v={money(order.payment.paidAmount)} /> : null}
              {order.tracking ? <Row k={t("order.tracking")} v={order.tracking} /> : null}
            </dl>

            {order.customerMessage ? (
              <div className="mt-6 rounded-2xl border border-border bg-white/[0.02] p-5">
                <p className="eyebrow">{t("order.message")}</p>
                <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{order.customerMessage}</p>
              </div>
            ) : null}

            {awaiting ? (
              <div className="mt-8 space-y-3">
                <ErrorNote code={error} />
                {onlinePayments ? (
                  <button type="button" onClick={pay} disabled={busy} className="btn-gold w-full">
                    {busy ? t("checkout.processing") : `${t("order.payNow")} — ${money(order.amountDueNow)}`}
                  </button>
                ) : (
                  <div className="rounded-2xl border border-accent/30 bg-accent/5 p-5">
                    <p className="eyebrow">{t("order.howToPay")}</p>
                    <p className="mt-2 text-sm text-neutral-300">{settings.payments.manualInstructions}</p>
                  </div>
                )}
              </div>
            ) : null}
          </div>
          <p className="text-center text-xs text-neutral-500">{t("order.saveLink")}</p>
          <div className="text-center">
            <Link to="/support" className="btn-ghost">
              {t("nav.support")}
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

function Row({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-neutral-500" : ""}`}>
      <dt className="text-neutral-400">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
