import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { ErrorNote, Field, Honeypot, useModeLabel, useServicePrice } from "@/components/shop/ui";
import { formatTime, useI18n } from "@/lib/i18n";
import { fetchAvailability, submitBooking } from "@/lib/shop/api";
import { useCatalog } from "@/lib/shop/cart";
import { bookingWindow } from "@/lib/shop/dates";
import { localized } from "@/lib/shop/types";

export const Route = createFileRoute("/book")({
  validateSearch: z.object({ service: z.string().max(64).optional() }),
  head: () => ({
    meta: [
      { title: "Book — WAYS" },
      { name: "description", content: "Book a consultation, impression appointment, pickup or virtual design session with WAYS." },
      { property: "og:title", content: "Book with WAYS" },
    ],
  }),
  component: BookPage,
});

function BookPage() {
  const { t, lang } = useI18n();
  const { services, settings, storageReady } = useCatalog();
  const search = Route.useSearch();
  const servicePrice = useServicePrice();
  const modeLabel = useModeLabel();
  const bookable = services.filter((s) => s.bookable);
  const window = useMemo(() => bookingWindow(settings), [settings]);

  const [serviceId, setServiceId] = useState(bookable.some((s) => s.id === search.service) ? search.service! : "");
  const service = bookable.find((s) => s.id === serviceId);
  const [mode, setMode] = useState<"in-person" | "virtual">("in-person");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", notes: "" });
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(storageReady ? null : "storage_unavailable");
  const [done, setDone] = useState<{ id: string; ref: string } | null>(null);

  const effectiveMode = service?.mode === "virtual" ? "virtual" : service?.mode === "in-person" ? "in-person" : mode;

  const avail = useQuery({
    queryKey: ["availability", date],
    queryFn: () => fetchAvailability({ data: { date } }),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    staleTime: 15_000,
  });
  const open = (avail.data?.slots ?? []).filter((s) => !avail.data?.taken.includes(s));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!service || !date || !time) return;
    setBusy(true);
    setError(null);
    try {
      const res = await submitBooking({
        data: { serviceId: service.id, ...form, mode: effectiveMode, date, time, lang, website: hp || undefined },
      });
      if (res.ok) setDone({ id: res.id, ref: res.ref });
      else {
        setError(res.error);
        if (res.error === "slot_taken") {
          setTime("");
          void avail.refetch();
        }
      }
    } catch {
      setError("invalid");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <PageHero eyebrow={t("book.eyebrow")} title={t("book.title")} intro={`${t("book.intro")} ${settings.booking.confirmWithinText}`} />
      <section className="px-6 py-14">
        <div className="mx-auto max-w-[1100px]">
          {done ? (
            <div className="surface mx-auto max-w-xl p-10 text-center">
              <p className="font-serif text-4xl italic text-accent">{t("book.sent")}</p>
              <p className="mt-4 text-neutral-400">{t("book.sentBody", { ref: done.ref })}</p>
              <Link to="/booking/$bookingId" params={{ bookingId: done.id }} className="btn-gold mt-8">
                {t("book.viewStatus")} →
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="relative grid gap-8 lg:grid-cols-[1fr_1.1fr]">
              <Honeypot value={hp} onChange={setHp} />
              <fieldset>
                <legend className="eyebrow mb-4">1 · {t("book.service")}</legend>
                <div className="space-y-3">
                  {bookable.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setServiceId(s.id)}
                      aria-pressed={serviceId === s.id}
                      className={`surface w-full p-5 text-left transition-colors ${serviceId === s.id ? "!border-accent bg-accent/[0.06]" : "hover:!border-white/25"}`}
                    >
                      <span className="flex items-start justify-between gap-4">
                        <span className="font-semibold">{localized(lang, s.name, s.nameI18n)}</span>
                        <span className="shrink-0 text-sm text-accent">{servicePrice(s)}</span>
                      </span>
                      <span className="mt-1 block text-sm text-neutral-400">{localized(lang, s.description, s.descriptionI18n)}</span>
                      <span className="mt-2 block text-xs text-neutral-500">
                        {t("common.minutes", { n: s.durationMin })} · {modeLabel(s.mode)}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="surface h-fit space-y-6 p-6 md:p-8">
                <p className="eyebrow">2 · {t("book.when")}</p>
                {service?.mode === "both" ? (
                  <Field label={t("book.mode")}>
                    <div className="grid grid-cols-2 gap-2">
                      {(["in-person", "virtual"] as const).map((m) => (
                        <button type="button" key={m} onClick={() => setMode(m)} className={`chip justify-center py-3 ${mode === m ? "border-accent bg-accent/10 text-accent" : ""}`}>
                          {m === "virtual" ? t("common.virtual") : t("common.inPerson")}
                        </button>
                      ))}
                    </div>
                  </Field>
                ) : null}
                <Field label={t("book.date")}>
                  <input
                    required
                    type="date"
                    className="field [color-scheme:dark]"
                    min={window.min}
                    max={window.max}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setTime("");
                    }}
                  />
                </Field>
                <Field label={t("book.time")}>
                  {!date ? (
                    <p className="text-sm text-neutral-500">{t("book.pickDate")}</p>
                  ) : avail.isLoading ? (
                    <p className="text-sm text-neutral-500">{t("common.loading")}</p>
                  ) : open.length === 0 ? (
                    <p className="text-sm text-neutral-500">{t("book.noSlots")}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {open.map((s) => (
                        <button type="button" key={s} onClick={() => setTime(s)} aria-pressed={time === s} className={`chip justify-center py-2.5 ${time === s ? "border-accent bg-accent text-accent-foreground" : "hover:border-accent"}`}>
                          {formatTime(s)}
                        </button>
                      ))}
                    </div>
                  )}
                </Field>

                <p className="eyebrow pt-2">3 · {t("checkout.details")}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("common.name")}>
                    <input required autoComplete="name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </Field>
                  <Field label={t("common.email")}>
                    <input required type="email" autoComplete="email" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </Field>
                  <Field label={t("common.phone")} full>
                    <input autoComplete="tel" className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </Field>
                  <Field label={t("common.notes")} hint={t("common.optional")} full>
                    <textarea rows={3} className="field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </Field>
                </div>
                <ErrorNote code={error} />
                <button type="submit" disabled={busy || !service || !date || !time || !storageReady} className="btn-gold w-full">
                  {busy ? t("checkout.processing") : t("book.submit")}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </PageShell>
  );
}
