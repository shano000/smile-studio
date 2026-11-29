import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { adminLoad } from "@/lib/shop/api";
import { emptyLText, type LText } from "@/lib/shop/types";

export type Data = Awaited<ReturnType<typeof adminLoad>>;

export function useAdminData() {
  return useQuery({ queryKey: ["admin"], queryFn: () => adminLoad(), refetchInterval: 60_000 });
}

export function useRefresh() {
  const qc = useQueryClient();
  const router = useRouter();
  return async () => {
    await qc.invalidateQueries({ queryKey: ["admin"] });
    await router.invalidate(); // public pages pick up new prices/settings
  };
}

/* ---------------- shared bits ---------------- */

export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="surface p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function L({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">{label}</span>
      {children}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-accent" : "bg-white/15"}`}>
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
      {label}
    </label>
  );
}

export function SaveBar({ dirty, busy, onSave, msg }: { dirty: boolean; busy: boolean; onSave: () => void; msg: string }) {
  return (
    <div className="sticky bottom-4 z-20 mt-6 flex items-center justify-end gap-4 rounded-full border border-border bg-background/90 px-4 py-2 backdrop-blur">
      <span className="text-xs text-neutral-400">{msg || (dirty ? "Unsaved changes" : "All changes saved")}</span>
      <button type="button" className="btn-gold !py-2.5" disabled={!dirty || busy} onClick={onSave}>
        {busy ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

export const num = (v: string) => (v === "" ? 0 : Number(v));

export function mailto(to: string, subject: string, body: string) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function statusLabel(s: string) {
  return s.replace(/_/g, " ");
}

export function Hint({ text }: { text: string }) {
  return <div className="surface grid min-h-40 place-items-center p-6 text-sm text-neutral-500">{text}</div>;
}


/** Owner-editable text in three languages. Blank English = the site's built-in (translated) wording. */
export function LTextField({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  rows = 3,
  className = "",
}: {
  label: string;
  value: LText | undefined;
  onChange: (v: LText) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
}) {
  const v = value ?? emptyLText();
  const Input = (p: { k: "en" | "es" | "ht"; ph?: string }) =>
    multiline ? (
      <textarea rows={rows} className="field" placeholder={p.ph} value={v[p.k] ?? ""} onChange={(e) => onChange({ ...v, [p.k]: e.target.value })} />
    ) : (
      <input className="field" placeholder={p.ph} value={v[p.k] ?? ""} onChange={(e) => onChange({ ...v, [p.k]: e.target.value })} />
    );
  const translated = Boolean(v.es?.trim() || v.ht?.trim());
  return (
    <div className={className}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
        {label}
        {placeholder && !v.en.trim() ? <span className="normal-case tracking-normal text-neutral-600">using default</span> : null}
      </span>
      {Input({ k: "en", ph: placeholder })}
      <details className="mt-1.5" open={translated}>
        <summary className="cursor-pointer text-[11px] text-neutral-500 hover:text-foreground">Español / Kreyòl{translated ? " ✓" : ""}</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {Input({ k: "es", ph: "Español (optional)" })}
          {Input({ k: "ht", ph: "Kreyòl (optional)" })}
        </div>
      </details>
    </div>
  );
}

export function downloadCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-neutral-500">{children}</p>;
}
