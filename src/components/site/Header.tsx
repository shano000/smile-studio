import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import { useCart, useCatalog } from "@/lib/shop/cart";
import type { Key } from "@/lib/i18n/en";

const NAV: { to: string; label: Key }[] = [
  { to: "/shop", label: "nav.shop" },
  { to: "/customize", label: "nav.customize" },
  { to: "/book", label: "nav.book" },
  { to: "/about", label: "nav.about" },
  { to: "/support", label: "nav.support" },
];

export function SiteHeader() {
  const { t } = useI18n();
  const { settings } = useCatalog();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const setCartOpen = useCart((s) => s.setOpen);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50">
        {settings.announcement ? (
          <div className="bg-accent px-4 py-1.5 text-center text-[11px] font-semibold tracking-wide text-accent-foreground">
            {settings.announcement}
          </div>
        ) : null}
        <div
          className={`border-b transition-colors duration-300 ${
            scrolled || open ? "border-border bg-background/80 backdrop-blur-xl" : "border-transparent bg-transparent"
          }`}
        >
          <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
            <Link to="/" className="font-display text-[1.7rem] leading-none tracking-tight" onClick={() => setOpen(false)}>
              {settings.name}
              <span className="text-accent">.</span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to as never}
                  className="rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/75 transition-colors hover:bg-white/5 hover:text-foreground"
                  activeProps={{ className: "bg-white/5 text-foreground" }}
                >
                  {t(item.label)}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <div className="hidden sm:block">
                <LanguageSwitcher compact />
              </div>
              <ThemeToggle className="!size-10" />
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative grid size-10 place-items-center rounded-full border border-border transition-colors hover:border-accent"
                aria-label={`${t("nav.cart")}${mounted && count ? ` (${count})` : ""}`}
              >
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M5 7h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7z" />
                  <path d="M9 7V6a3 3 0 0 1 6 0v1" />
                </svg>
                {mounted && count > 0 ? (
                  <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
                    {count}
                  </span>
                ) : null}
              </button>
              <Link to="/book" className="btn-gold hidden !px-5 !py-2.5 md:inline-flex">
                {t("home.ctaBook")}
              </Link>
              <button
                type="button"
                aria-label={t("nav.menu")}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="grid size-10 place-items-center rounded-full border border-border lg:hidden"
              >
                <span className="relative block h-3 w-5">
                  <span className={`absolute left-0 h-px w-5 bg-foreground transition-all ${open ? "top-1.5 rotate-45" : "top-0"}`} />
                  <span className={`absolute left-0 h-px w-5 bg-foreground transition-all ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-background pt-24 lg:hidden">
          <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-6" aria-label="Mobile">
            {[...NAV, { to: "/contact", label: "nav.contact" as Key }].map((item) => (
              <Link
                key={item.to}
                to={item.to as never}
                onClick={() => setOpen(false)}
                className="border-b border-border py-4 font-display text-4xl uppercase tracking-tight"
              >
                {t(item.label)}
              </Link>
            ))}
            <div className="mt-6 flex items-center justify-between">
              <LanguageSwitcher />
              <Link to="/book" onClick={() => setOpen(false)} className="btn-gold">
                {t("home.ctaBook")}
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
