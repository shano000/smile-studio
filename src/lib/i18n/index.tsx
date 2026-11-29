import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import { en, type Key } from "./en";
import { es } from "./es";
import { ht } from "./ht";
import type { Lang } from "@/lib/shop/types";

export const LANGS: Lang[] = ["en", "es", "ht"];
const DICTS = { en, es, ht } as const;
const COOKIE = "ways_lang";

const isLang = (v: unknown): v is Lang => v === "en" || v === "es" || v === "ht";

function fromAcceptLanguage(h: string | undefined): Lang {
  const first = (h ?? "").toLowerCase();
  if (first.startsWith("es")) return "es";
  if (first.startsWith("ht")) return "ht";
  return "en";
}

/** Read the visitor's language: saved choice first, then their browser's preference. */
export const detectLang = createIsomorphicFn()
  .server((): Lang => {
    const c = getCookie(COOKIE);
    return isLang(c) ? c : fromAcceptLanguage(getRequestHeader("accept-language"));
  })
  .client((): Lang => {
    const m = document.cookie.match(/(?:^|; )ways_lang=([^;]+)/);
    const c = m?.[1];
    return isLang(c) ? c : fromAcceptLanguage(navigator.language);
  });

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `${COOKIE}=${l}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    document.documentElement.lang = l;
  }, []);
  const t = useCallback(
    (key: Key, vars?: Record<string, string | number>) => {
      let s: string = DICTS[lang][key] ?? en[key];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t("lang.label")}</span>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 size-3.5 text-foreground/70" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className={`appearance-none rounded-full border border-border bg-transparent py-1.5 pr-3 pl-8 text-[11px] font-semibold uppercase tracking-[0.15em] text-foreground/90 outline-none transition-colors hover:border-accent focus-visible:border-accent ${compact ? "" : "min-w-[7.5rem]"}`}
      >
        {LANGS.map((l) => (
          <option key={l} value={l} className="bg-background text-foreground">
            {compact ? l.toUpperCase() : DICTS[l]["lang.name"]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function formatDate(lang: Lang, ymd: string) {
  const locale = lang === "es" ? "es-US" : lang === "ht" ? "fr-HT" : "en-US";
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${suffix}`;
}

export const DAY_NAMES: Record<Lang, string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  ht: ["Dim", "Len", "Mad", "Mèk", "Jed", "Van", "Sam"],
};
