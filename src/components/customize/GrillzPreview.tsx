import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { MATERIAL_META, useOrder, type Material } from "@/lib/order-store";
import { useCatalog } from "@/lib/shop/cart";
import type { FinishKey, MaterialKey } from "@/lib/shop/types";
import { useTheme } from "@/lib/theme";
import { placementFor, PRESETS, toothInfo, type PresetKey } from "./dental/anatomy";
import { useStudio, type ViewName } from "./studio-store";

const GrillzScene = lazy(() => import("./GrillzScene"));

const VIEWS: ViewName[] = ["front", "left", "right", "upper", "lower"];
const PRESET_ORDER: PresetKey[] = ["top6", "top8", "bottom6", "bottom8", "full6", "full8", "fangs", "single"];

export function useToothName() {
  const { t } = useI18n();
  return (index: number) => {
    const info = toothInfo(index);
    // Patient's side: viewer's left (side −1) is the patient's right.
    const side = info.side < 0 ? t("tooth.right") : t("tooth.left");
    return `#${info.number} · ${t(info.upper ? "tooth.upper" : "tooth.lower")} ${side} ${t(`tooth.${info.type}` as Key)}`;
  };
}

function Glass({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`studio-glass pointer-events-auto rounded-2xl ${className}`}>{children}</div>;
}

function IconButton({ label, active, onClick, children, ...rest }: { label: string; active?: boolean; onClick?: () => void; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={`grid size-9 place-items-center rounded-xl transition-colors ${active ? "bg-accent text-accent-foreground" : "text-foreground/80 hover:bg-white/10 hover:text-foreground"}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GrillzPreview() {
  const { t } = useI18n();
  const { theme } = useTheme();
  const { pricing } = useCatalog();
  const [mounted, setMounted] = useState(false);
  const [full, setFull] = useState(false);
  const [active, setActive] = useState(false);
  const [touch, setTouch] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toothName = useToothName();

  const teeth = useOrder((s) => s.teeth);
  const material = useOrder((s) => s.material);
  const finish = useOrder((s) => s.finish);
  const engraving = useOrder((s) => s.engraving);
  const placement = useOrder((s) => s.placement);
  const setOrder = useOrder((s) => s.set);
  const setTeeth = useOrder((s) => s.setTeeth);

  const view = useStudio((s) => s.view);
  const open = useStudio((s) => s.open);
  const mode = useStudio((s) => s.mode);
  const hover = useStudio((s) => s.hover);
  const compare = useStudio((s) => s.compare);
  const setView = useStudio((s) => s.setView);
  const setStudio = useStudio((s) => s.set);

  useEffect(() => {
    setMounted(true);
    setTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);
  // Lock the model again when it leaves view, on outside taps or Escape.
  useEffect(() => {
    if (!active) return;
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e && !e.isIntersecting && !document.fullscreenElement) setActive(false);
    }, { threshold: 0.25 });
    io.observe(el);
    const outside = (e: PointerEvent) => {
      if (!document.fullscreenElement && !el.contains(e.target as Node)) setActive(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) setActive(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      io.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [active]);
  useEffect(() => {
    const on = () => {
      const f = document.fullscreenElement === box.current;
      setFull(f);
      if (f) setActive(true);
    };
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  // Keep the order's placement in step with what's covered on the model.
  useEffect(() => {
    if (teeth.length && placement !== "custom") {
      const p = placementFor(teeth);
      if (p !== placement) setOrder({ placement: p });
    }
  }, [teeth, placement, setOrder]);

  const metals = (Object.keys(pricing.materials) as MaterialKey[]).filter((k) => pricing.materials[k].active && k in MATERIAL_META);
  const finishes = (Object.keys(pricing.finishes) as FinishKey[]).filter((k) => pricing.finishes[k].active);
  const metal = (material ?? "14k") as Material;

  const presetActive = (k: PresetKey) => {
    const p = PRESETS[k] as readonly number[];
    return p.length === teeth.length && p.every((i) => teeth.includes(i));
  };

  function saveImage() {
    const canvas = box.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.download = "ways-grillz-design.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen?.();
  }

  const summary = [
    t("studio.teeth", { n: teeth.length }),
    pricing.materials[metal as MaterialKey]?.name,
    finish ? pricing.finishes[finish as FinishKey]?.name : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      ref={box}
      className={`relative w-full overflow-hidden ring-1 ring-border ${full ? "h-screen rounded-none" : "aspect-[4/5] rounded-3xl sm:aspect-square md:aspect-auto md:h-full"}`}
      style={{ background: "var(--stage)" }}
    >
      <div className={`absolute inset-0 ${active ? "" : "pointer-events-none"}`} style={{ touchAction: active ? "none" : "pan-y" }}>
        {mounted ? (
          <Suspense fallback={<Loading label={t("common.loading")} />}>
            <GrillzScene theme={theme} />
          </Suspense>
        ) : (
          <Loading label={t("common.loading")} />
        )}
      </div>

      {!active ? (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/35 transition-opacity">
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <button
              type="button"
              onClick={() => setActive(true)}
              className="studio-glass flex items-center gap-2.5 rounded-full px-6 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-accent ring-1 ring-accent/50 transition-transform hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 15.5a1.5 1.5 0 0 1 2.4-1.8L9 16" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t(touch ? "studio.activate.tap" : "studio.activate.click")}
            </button>
            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/70">{t("studio.activate.hint")}</span>
          </div>
        </div>
      ) : null}

      {/* overlay */}
      <div className={`pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 p-2.5 transition-opacity duration-300 sm:p-3.5 ${active ? "opacity-100" : "invisible opacity-0"}`}>
        {/* top bar */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-2">
            <Glass className="flex p-1">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-xl px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors sm:px-3 sm:text-[10px] ${view === v ? "bg-foreground text-background" : "text-foreground/70 hover:text-foreground"}`}
                >
                  {t(`studio.view.${v}` as Key)}
                </button>
              ))}
            </Glass>
            <Glass className="flex items-center gap-3 px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">{t("studio.open")}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={open}
                onChange={(e) => setStudio({ open: Number(e.target.value) })}
                aria-label={t("studio.open")}
                className="studio-range w-24 sm:w-32"
              />
            </Glass>
          </div>
          <Glass className="ml-auto flex gap-0.5 p-1">
            <IconButton label={t("studio.mode.rotate")} active={mode === "rotate"} onClick={() => setStudio({ mode: "rotate" })}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
            <IconButton label={t("studio.mode.paint")} active={mode === "paint"} onClick={() => setStudio({ mode: "paint" })}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M14.5 4.5l5 5L10 19H5v-5l9.5-9.5z" strokeLinejoin="round" />
                <path d="M12.5 6.5l5 5" />
              </svg>
            </IconButton>
            <span className="mx-0.5 w-px self-stretch bg-white/10" />
            <IconButton
              label={t("studio.compare")}
              active={compare}
              onPointerDown={() => setStudio({ compare: true })}
              onPointerUp={() => setStudio({ compare: false })}
              onPointerLeave={() => setStudio({ compare: false })}
              onKeyDown={(e) => e.key === " " && setStudio({ compare: true })}
              onKeyUp={() => setStudio({ compare: false })}
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
                <path d="M12 3v18" />
              </svg>
            </IconButton>
            <IconButton label={t("studio.save")} onClick={saveImage}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
            <IconButton label={t("studio.done")} onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); setActive(false); }}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
              </svg>
            </IconButton>
            <IconButton label={t("studio.fullscreen")} active={full} onClick={toggleFull}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
          </Glass>
        </div>

        {/* bottom controls */}
        <div className="flex flex-col gap-2">
          <div className="pointer-events-none flex justify-center">
            <span className="studio-glass rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground/85">
              {hover !== null ? toothName(hover) : compare ? t("studio.compare") : summary}
            </span>
          </div>
          {finish === "lettering" ? (
            <Glass className="flex items-center gap-3 px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent">{t("studio.engraving")}</span>
              <input
                value={engraving}
                maxLength={16}
                onChange={(e) => setOrder({ engraving: e.target.value.toUpperCase() })}
                placeholder="WAYS"
                aria-label={t("studio.engraving")}
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold uppercase tracking-[0.2em] outline-none placeholder:text-foreground/30"
              />
              <span className="hidden text-[10px] text-foreground/50 md:inline">{t("studio.engravingHint")}</span>
            </Glass>
          ) : null}
          <Glass className="no-scrollbar flex items-center gap-1 overflow-x-auto p-1">
            <span className="shrink-0 px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-accent">{t("studio.cover")}</span>
            {PRESET_ORDER.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTeeth([...PRESETS[k]])}
                className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${presetActive(k) ? "bg-accent text-accent-foreground" : "text-foreground/80 hover:bg-white/10"}`}
              >
                {t(`studio.preset.${k}` as Key)}
              </button>
            ))}
            <button type="button" onClick={() => setTeeth([])} className="shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-foreground/55 hover:bg-white/10 hover:text-foreground">
              {t("studio.preset.clear")}
            </button>
          </Glass>
          <Glass className="no-scrollbar flex items-center gap-2 overflow-x-auto p-1.5">
            <div className="flex shrink-0 items-center gap-1.5 pl-1">
              {metals.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOrder({ material: k })}
                  title={pricing.materials[k].name}
                  aria-label={pricing.materials[k].name}
                  aria-pressed={metal === k}
                  className={`size-7 shrink-0 rounded-full transition-transform hover:scale-110 ${metal === k ? "ring-2 ring-accent ring-offset-2 ring-offset-[var(--stage)]" : "ring-1 ring-white/20"}`}
                  style={{ background: `radial-gradient(circle at 32% 28%, #fff 0%, ${MATERIAL_META[k].swatch} 45%, ${MATERIAL_META[k].swatch} 70%, rgba(0,0,0,.35) 100%)` }}
                />
              ))}
            </div>
            <span className="h-6 w-px shrink-0 bg-white/10" />
            <div className="flex items-center gap-1">
              {finishes.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOrder({ finish: finish === k ? null : k })}
                  className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${finish === k ? "bg-foreground text-background" : "text-foreground/80 hover:bg-white/10"}`}
                >
                  {pricing.finishes[k].name}
                </button>
              ))}
            </div>
          </Glass>
          <p className="text-center text-[10px] font-medium tracking-wide text-foreground/55">{t(mode === "paint" ? "studio.hint.paint" : "studio.hint.rotate")}</p>
        </div>
      </div>
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="grid size-full place-items-center">
      <div className="flex flex-col items-center gap-3">
        <span className="size-8 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
        <span className="text-[10px] uppercase tracking-widest text-neutral-500">{label}</span>
      </div>
    </div>
  );
}
