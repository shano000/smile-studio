import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { SupportForm } from "@/components/shop/SupportForm";
import { DAY_NAMES, formatTime, useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — WAYS" },
      { name: "description", content: "Let's talk about your smile. Reach WAYS by DM, email, phone or form." },
      { property: "og:title", content: "Contact WAYS" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const { t, lang } = useI18n();
  const { settings } = useCatalog();
  const c = settings.contact;
  return (
    <PageShell>
      <PageHero eyebrow={t("contact.eyebrow")} title={t("contact.title")} intro={settings.support.responseTimeText} />
      <section className="px-6 py-14">
        <div className="mx-auto grid max-w-[1300px] gap-8 lg:grid-cols-[1fr_1.4fr]">
          <aside className="surface h-fit space-y-8 p-7">
            {c.instagram ? (
              <Item label={t("contact.dm")}>
                <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noreferrer" className="font-display text-3xl tracking-tight hover:text-accent">
                  @{c.instagram}
                </a>
              </Item>
            ) : null}
            {c.email ? (
              <Item label={t("common.email")}>
                <a href={`mailto:${c.email}`} className="text-lg hover:text-accent">
                  {c.email}
                </a>
              </Item>
            ) : null}
            {c.phone ? (
              <Item label={t("contact.call")}>
                <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} className="text-lg hover:text-accent">
                  {c.phone}
                </a>
              </Item>
            ) : null}
            <Item label={t("contact.visit")}>
              <p className="text-lg">{[c.address, c.city].filter(Boolean).join(", ") || t("home.byAppointment")}</p>
              {c.mapUrl ? (
                <a href={c.mapUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-accent hover:underline">
                  {t("home.directions")} →
                </a>
              ) : null}
            </Item>
            <Item label={t("home.hours")}>
              <ul className="space-y-1 text-sm text-neutral-300">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = settings.hours.find((x) => x.day === d);
                  return (
                    <li key={d} className="flex justify-between gap-6">
                      <span className="text-neutral-500">{DAY_NAMES[lang][d]}</span>
                      <span>{!h || h.closed ? t("common.closed") : `${formatTime(h.open)}–${formatTime(h.close)}`}</span>
                    </li>
                  );
                })}
              </ul>
            </Item>
          </aside>
          <SupportForm />
        </div>
      </section>
    </PageShell>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-2">{label}</p>
      {children}
    </div>
  );
}
