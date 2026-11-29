import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { useI18n } from "@/lib/i18n";

export type Theme = "dark" | "light";
const COOKIE = "ways_theme";
const isTheme = (v: unknown): v is Theme => v === "dark" || v === "light";

/** Saved choice, defaulting to the brand's dark look. Read on the server too, so there's no flash. */
export const detectTheme = createIsomorphicFn()
  .server((): Theme => {
    const c = getCookie(COOKIE);
    return isTheme(c) ? c : "dark";
  })
  .client((): Theme => {
    const c = document.cookie.match(/(?:^|; )ways_theme=([^;]+)/)?.[1];
    return isTheme(c) ? c : "dark";
  });

const Ctx = createContext<{ theme: Theme; setTheme: (t: Theme) => void } | null>(null);

export function ThemeProvider({ initial, children }: { initial: Theme; children: ReactNode }) {
  const [theme, setState] = useState<Theme>(initial);
  const setTheme = useCallback((t: Theme) => {
    setState(t);
    document.cookie = `${COOKIE}=${t}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    const el = document.documentElement;
    el.classList.toggle("dark", t === "dark");
    el.classList.toggle("light", t === "light");
    el.style.colorScheme = t;
  }, []);
  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTheme must be used inside ThemeProvider");
  return c;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={t("theme.toggle")}
      title={dark ? t("theme.light") : t("theme.dark")}
      className={`grid size-9 place-items-center rounded-full border border-border text-foreground/80 transition-colors hover:border-accent hover:text-accent ${className}`}
    >
      {dark ? (
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
          <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
