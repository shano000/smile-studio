import { useOrder } from "@/lib/order-store";

// Simple SVG dental picker. Two arches × 8 teeth (visible front sextant + molars).
const TOP = Array.from({ length: 8 }, (_, i) => i);
const BOTTOM = Array.from({ length: 8 }, (_, i) => i + 16);

export function ToothPicker() {
  const teeth = useOrder((s) => s.teeth);
  const toggle = useOrder((s) => s.toggleTooth);

  return (
    <div className="space-y-6">
      <Arch label="Upper arch" ids={TOP} teeth={teeth} onToggle={toggle} />
      <Arch label="Lower arch" ids={BOTTOM} teeth={teeth} onToggle={toggle} flip />
      <p className="text-center text-[10px] uppercase tracking-widest text-neutral-500">
        {teeth.length} tooth{teeth.length === 1 ? "" : "en"} selected
      </p>
    </div>
  );
}

function Arch({
  label,
  ids,
  teeth,
  onToggle,
  flip,
}: {
  label: string;
  ids: number[];
  teeth: number[];
  onToggle: (i: number) => void;
  flip?: boolean;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-neutral-500">
        {label}
      </p>
      <div className="flex justify-center gap-1.5">
        {ids.map((id) => {
          const active = teeth.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              aria-label={`Tooth ${id + 1}`}
              onClick={() => onToggle(id)}
              className={`h-14 w-9 rounded-t-2xl transition-all ${
                flip ? "rounded-t-none rounded-b-2xl" : ""
              } ${
                active
                  ? "bg-accent shadow-[0_0_20px_rgba(212,175,55,0.5)]"
                  : "bg-secondary hover:bg-neutral-700"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
