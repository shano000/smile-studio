import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/site/PageShell";
import { ErrorNote, StatusPill, statusTone } from "@/components/shop/ui";
import { formatDate, formatTime, useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { cancelBooking, fetchBooking } from "@/lib/shop/api";
import { useCatalog } from "@/lib/shop/cart";
import { localized } from "@/lib/shop/types";

export const Route = createFileRoute("/booking/$bookingId")({
  loader: ({ params }) => fetchBooking({ data: { id: params.bookingId } }),
  head: () => ({ meta: [{ title: "Your booking — WAYS" }, { name: "robots", content: "noindex" }] }),
  component: BookingPage,
});

function BookingPage() {
  const b = Route.useLoaderData();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { services, settings } = useCatalog();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!b) {
    return (
      <PageShell>
        <div className="px-6 py-40 text-center text-neutral-400">{t("book.notFound")}</div>
      </PageShell>
    );
  }
  const svc = services.find((s) => s.id === b.serviceId);
  const canCancel = b.status === "pending" || b.status === "confirmed";

  async function cancel() {
    setBusy(true);
    const res = await cancelBooking({ data: { id: b!.id } });
    if (!res.ok) setError(res.error);
    await router.invalidate();
    setBusy(false);
  }

  return (
    <PageShell>
      <section className="px-6 py-14">
        <div className="surface mx-auto max-w-2xl p-8 md:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow">{t("book.statusTitle")}</p>
              <h1 className="mt-3 font-display text-5xl tracking-tight">{b.ref}</h1>
            </div>
            <StatusPill tone={statusTone(b.status)}>{t(`status.${b.status}` as Key)}</StatusPill>
          </div>
          <dl className="mt-8 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">{t("book.service")}</dt>
              <dd className="text-right">{svc ? localized(lang, svc.name, svc.nameI18n) : b.serviceName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">{t("book.when")}</dt>
              <dd className="text-right">
                {formatDate(lang, b.date)} · {formatTime(b.time)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-400">{t("book.mode")}</dt>
              <dd className="text-right">{b.mode === "virtual" ? t("common.virtual") : t("common.inPerson")}</dd>
            </div>
            {b.mode === "in-person" && (settings.contact.address || settings.contact.city) ? (
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-400">{t("contact.visit")}</dt>
                <dd className="text-right">{[settings.contact.address, settings.contact.city].filter(Boolean).join(", ")}</dd>
              </div>
            ) : null}
          </dl>
          {b.status === "pending" ? <p className="mt-6 text-sm text-neutral-400">{settings.booking.confirmWithinText}</p> : null}
          {b.customerMessage ? (
            <div className="mt-6 rounded-2xl border border-border bg-white/[0.02] p-5">
              <p className="eyebrow">{t("order.message")}</p>
              <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{b.customerMessage}</p>
            </div>
          ) : null}
          {b.status === "cancelled" ? <p className="mt-6 text-sm text-neutral-400">{t("book.cancelled")}</p> : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <ErrorNote code={error} />
            {canCancel ? (
              <button type="button" onClick={cancel} disabled={busy} className="btn-ghost">
                {t("book.cancel")}
              </button>
            ) : (
              <Link to="/book" className="btn-gold">
                {t("home.ctaBook")}
              </Link>
            )}
          </div>
          <p className="mt-8 text-xs text-neutral-500">{t("order.saveLink")}</p>
        </div>
      </section>
    </PageShell>
  );
}
