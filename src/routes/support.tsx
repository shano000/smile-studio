import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { SupportForm } from "@/components/shop/SupportForm";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — WAYS" },
      { name: "description", content: "Help with orders, mold kits, appointments, payments and returns." },
      { property: "og:title", content: "WAYS Support" },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const { t } = useI18n();
  const { settings } = useCatalog();
  const p = settings.policies;
  return (
    <PageShell>
      <PageHero eyebrow={t("support.eyebrow")} title={t("support.title")} intro={settings.support.responseTimeText} />
      <section className="px-6 py-14">
        <div className="mx-auto grid max-w-[1300px] gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <QuickCard title={t("support.trackOrder")} body={t("support.trackBody")} />
              <Link to="/book" className="surface block p-6 transition-colors hover:!border-accent">
                <p className="font-semibold">{t("home.ctaBook")} →</p>
                <p className="mt-2 text-sm text-neutral-400">{settings.booking.confirmWithinText}</p>
              </Link>
            </div>
            <div>
              <p className="eyebrow mb-3">{t("support.faq")}</p>
              <div className="divide-y divide-border border-y border-border">
                {settings.support.faq.map((f) => (
                  <details key={f.q} className="group py-4">
                    <summary className="flex cursor-pointer list-none justify-between gap-4 font-semibold">
                      {f.q}
                      <span className="text-accent transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-neutral-400">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
            <div id="policies">
              <p className="eyebrow mb-3">{t("support.policies")}</p>
              <div className="divide-y divide-border border-y border-border">
                {(
                  [
                    ["support.shipping", p.shipping],
                    ["support.returns", p.returns],
                    ["support.warranty", p.warranty],
                    ["support.privacy", p.privacy],
                  ] as const
                ).map(([k, v]) =>
                  v ? (
                    <details key={k} className="group py-4">
                      <summary className="flex cursor-pointer list-none justify-between gap-4 font-semibold">
                        {t(k)}
                        <span className="text-accent transition-transform group-open:rotate-45">+</span>
                      </summary>
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-400">{v}</p>
                    </details>
                  ) : null,
                )}
              </div>
            </div>
          </div>
          <div className="lg:sticky lg:top-24 lg:h-fit">
            <SupportForm />
          </div>
        </div>
      </section>
    </PageShell>
  );
}

function QuickCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="surface p-6">
      <p className="font-semibold">{title}</p>
      <p className="mt-2 text-sm text-neutral-400">{body}</p>
    </div>
  );
}
