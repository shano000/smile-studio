import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { money, type Service } from "@/lib/shop/types";

export function useServicePrice() {
  const { t } = useI18n();
  return (s: Pick<Service, "priceType" | "price">) => {
    switch (s.priceType) {
      case "free":
        return t("common.free");
      case "quote":
        return t("common.quote");
      case "from":
        return `${t("common.from")} ${money(s.price)}`;
      default:
        return money(s.price);
    }
  };
}

export function useModeLabel() {
  const { t } = useI18n();
  return (m: Service["mode"]) => (m === "both" ? t("common.both") : m === "virtual" ? t("common.virtual") : t("common.inPerson"));
}

export function Field({ label, hint, children, full }: { label: string; hint?: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-300">{label}</span>
        {hint ? <span className="text-[11px] text-neutral-600">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function ErrorNote({ code }: { code: string | null }) {
  const { t } = useI18n();
  if (!code) return null;
  const key = `err.${code}` as Key;
  let msg: string;
  try {
    msg = t(key);
  } catch {
    msg = t("err.server_error");
  }
  return (
    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {msg === key ? t("err.server_error") : msg}
    </p>
  );
}

/** Hidden field that only bots fill in. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: "gold" | "green" | "red" | "neutral" | "blue"; children: ReactNode }) {
  const cls = {
    gold: "border-accent/40 bg-accent/10 text-accent",
    green: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    red: "border-red-400/30 bg-red-400/10 text-red-300",
    blue: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    neutral: "border-border bg-white/5 text-neutral-300",
  }[tone];
  return <span className={`chip ${cls}`}>{children}</span>;
}

export function statusTone(status: string): "gold" | "green" | "red" | "neutral" | "blue" {
  if (["confirmed", "paid", "completed", "deposit_paid", "answered"].includes(status)) return "green";
  if (["declined", "cancelled"].includes(status)) return "red";
  if (["in_production", "ready", "shipped"].includes(status)) return "blue";
  if (["pending", "awaiting_payment", "open"].includes(status)) return "gold";
  return "neutral";
}
