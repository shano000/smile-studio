import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { MATERIAL_META, useOrder, type Material } from "@/lib/order-store";
import { ALL_TEETH, layoutArch } from "./dental/anatomy";
import { useToothName } from "./GrillzPreview";
import { useStudio } from "./studio-store";

// Occlusal chart of all 32 adult teeth, drawn as if facing the wearer (their right on your left).
const K = 4.1; // px per mm
const W = 300;
const UPPER_FRONT = 238;
const LOWER_FRONT = 282;

type Shape = { index: number; cx: number; cy: number; rx: number; ry: number; angle: number; number: number };

function useShapes() {
  return useMemo(() => {
    const out: Shape[] = [];
    for (const upper of [true, false]) {
      const L = layoutArch(upper);
      for (const info of ALL_TEETH.filter((t) => t.upper === upper)) {
        const a = L.arch.at(L.centers[info.k]);
        const d = L.dims[info.k];
        const x = W / 2 + a.x * info.side * K;
        const z = a.z; // ≤ 0 going back
        const cy = upper ? UPPER_FRONT + z * K : LOWER_FRONT - z * K;
        const tx = a.tx * info.side;
        const ty = upper ? a.tz : -a.tz;
        const angle = (Math.atan2(ty * 1, tx) * 180) / Math.PI;
        out.push({ index: info.index, cx: x, cy, rx: (d.w / 2) * K * 0.92, ry: (d.d / 2) * K * 0.86, angle, number: info.number });
      }
    }
    return out;
  }, []);
}

export function ToothPicker() {
  const { t } = useI18n();
  const teeth = useOrder((s) => s.teeth);
  const toggle = useOrder((s) => s.toggleTooth);
  const material = useOrder((s) => s.material);
  const hover = useStudio((s) => s.hover);
  const setStudio = useStudio((s) => s.set);
  const shapes = useShapes();
  const name = useToothName();
  const metal = MATERIAL_META[(material ?? "14k") as Material].swatch;

  return (
    <div className="surface p-4 sm:p-6">
      <svg viewBox="0 0 300 520" className="mx-auto block w-full max-w-[340px]" role="group" aria-label={t("custom.step.teeth")}>
        <defs>
          <radialGradient id="tp-metal" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="45%" stopColor={metal} />
            <stop offset="100%" stopColor={metal} stopOpacity="0.85" />
          </radialGradient>
          <radialGradient id="tp-enamel" cx="40%" cy="35%" r="80%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e9e3d6" />
          </radialGradient>
        </defs>
        <text x="150" y="16" textAnchor="middle" className="fill-neutral-500 text-[10px] font-bold uppercase tracking-[0.25em]">
          {t("custom.archUpper")}
        </text>
        <text x="150" y="514" textAnchor="middle" className="fill-neutral-500 text-[10px] font-bold uppercase tracking-[0.25em]">
          {t("custom.archLower")}
        </text>
        {shapes.map((s) => {
          const on = teeth.includes(s.index);
          const hot = hover === s.index;
          return (
            <g
              key={s.index}
              transform={`translate(${s.cx} ${s.cy}) rotate(${s.angle})`}
              className="cursor-pointer"
              onClick={() => toggle(s.index)}
              onMouseEnter={() => setStudio({ hover: s.index })}
              onMouseLeave={() => setStudio({ hover: null })}
              role="button"
              aria-pressed={on}
              aria-label={name(s.index)}
              tabIndex={0}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle(s.index))}
            >
              <rect
                x={-s.rx}
                y={-s.ry}
                width={s.rx * 2}
                height={s.ry * 2}
                rx={Math.min(s.rx, s.ry) * 0.85}
                fill={on ? "url(#tp-metal)" : "url(#tp-enamel)"}
                stroke={hot ? "var(--accent)" : on ? "rgba(0,0,0,.25)" : "rgba(0,0,0,.18)"}
                strokeWidth={hot ? 2 : 1}
                style={{ transition: "fill .2s" }}
              />
            </g>
          );
        })}
        {shapes.map((s) => (
          <text key={`n${s.index}`} x={s.cx} y={s.cy + 3} textAnchor="middle" className="pointer-events-none fill-[#3a3328] text-[8px] font-semibold">
            {s.number}
          </text>
        ))}
      </svg>
      <p className="mt-4 text-center text-[10px] uppercase tracking-widest text-neutral-500">{t("custom.selected", { n: teeth.length })}</p>
      <p className="mt-1 text-center text-[11px] text-neutral-500">{t("custom.chartNote")}</p>
    </div>
  );
}
