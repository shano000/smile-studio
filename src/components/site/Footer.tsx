import { Link } from "@tanstack/react-router";
import { CrowdFlashlights } from "@/components/site/CrowdFlashlights";
import { DAY_NAMES, LanguageSwitcher, formatTime, useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";
import type { Key } from "@/lib/i18n/en";

export function SiteFooter() {
  const { t, lang } = useI18n();
  const { settings } = useCatalog();
  const c = settings.contact;

  return (
    <footer className="force-dark sparkle-layer relative border-t border-border bg-[#050505] text-foreground">
      <CrowdFlashlights />
      <div className="h-px w-full" style={{ background: "linear-gradient(to right, transparent, rgba(212,175,55,0.5), transparent)" }} />
      <div className="relative z-10 mx-auto max-w-[1400px] px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div className="space-y-5">
            <p className="font-display text-5xl tracking-tight">
              {settings.name}
              <span className="text-accent">.</span>
            </p>
            <p className="max-w-sm text-sm text-neutral-400">{t("footer.tagline")}</p>
            <ul className="space-y-1.5 text-sm text-neutral-300">
              {c.instagram ? (
                <li>
                  <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noreferrer" className="hover:text-accent">
                    @{c.instagram}
                  </a>
                </li>
              ) : null}
              {c.email ? (
                <li>
                  <a href={`mailto:${c.email}`} className="hover:text-accent">
                    {c.email}
                  </a>
                </li>
              ) : null}
              {c.phone ? (
                <li>
                  <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} className="hover:text-accent">
                    {c.phone}
                  </a>
                </li>
              ) : null}
              {c.address || c.city ? <li className="text-neutral-500">{[c.address, c.city].filter(Boolean).join(", ")}</li> : null}
            </ul>
            <LanguageSwitcher />
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
            <FooterCol
              label={t("footer.shop")}
              links={[
                { to: "/shop", label: "nav.shop" },
                { to: "/customize", label: "nav.customize" },
                { to: "/styles", label: "nav.styles" },
                { to: "/materials", label: "nav.materials" },
              ]}
            />
            <FooterCol
              label={t("footer.studio")}
              links={[
                { to: "/about", label: "nav.about" },
                { to: "/process", label: "nav.process" },
                { to: "/gallery", label: "nav.gallery" },
                { to: "/care", label: "nav.care" },
              ]}
            />
            <FooterCol
              label={t("footer.help")}
              links={[
                { to: "/book", label: "nav.book" },
                { to: "/support", label: "nav.support" },
                { to: "/contact", label: "nav.contact" },
                { to: "/faq", label: "nav.faq" },
              ]}
            />
            <div className="space-y-3">
              <p className="eyebrow">{t("home.hours")}</p>
              <ul className="space-y-1 text-xs text-neutral-400">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = settings.hours.find((x) => x.day === d);
                  return (
                    <li key={d} className="flex justify-between gap-3">
                      <span>{DAY_NAMES[lang][d]}</span>
                      <span className={h?.closed ? "text-neutral-600" : ""}>
                        {!h || h.closed ? t("common.closed") : `${formatTime(h.open)}–${formatTime(h.close)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-14 max-w-3xl border-t border-border pt-6 text-[11px] leading-relaxed text-neutral-600">{t("footer.disclaimer")}</p>
        <div className="mt-6 flex flex-col justify-between gap-3 text-[11px] text-neutral-600 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.name}. {t("footer.rights")}
          </p>
          <Link to="/support" className="hover:text-foreground">
            {t("support.policies")}
          </Link>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ label, links }: { label: string; links: { to: string; label: Key }[] }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <p className="eyebrow">{label}</p>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to as never} className="text-sm text-neutral-400 transition-colors hover:text-foreground">
              {t(l.label)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
