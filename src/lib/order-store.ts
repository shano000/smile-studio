import { create } from "zustand";

export type Placement = "single" | "top" | "bottom" | "full" | "custom";
export type Material = "silver" | "dental" | "10k" | "14k";
export type Finish =
  | "polish"
  | "matte"
  | "diamond-cut"
  | "two-tone"
  | "open-face"
  | "fangs"
  | "drip"
  | "honeycomb"
  | "lettering"
  | "gem-set";
export type Impression = "kit" | "appointment" | "have";

export type OrderState = {
  step: number;
  placement: Placement | null;
  teeth: number[]; // 0-15 top, 16-31 bottom (FDI-lite)
  material: Material | null;
  finish: Finish | null;
  customNotes: string;
  impression: Impression | null;
  contact: {
    name: string;
    email: string;
    phone: string;
    instagram: string;
    address: string;
    notes: string;
  };
  set: (patch: Partial<OrderState>) => void;
  toggleTooth: (i: number) => void;
  next: () => void;
  prev: () => void;
  goto: (n: number) => void;
  reset: () => void;
};

const initialContact = {
  name: "",
  email: "",
  phone: "",
  instagram: "",
  address: "",
  notes: "",
};

export const useOrder = create<OrderState>((set) => ({
  step: 0,
  placement: null,
  teeth: [],
  material: null,
  finish: null,
  customNotes: "",
  impression: null,
  contact: initialContact,
  set: (patch) => set((s) => ({ ...s, ...patch })),
  toggleTooth: (i) =>
    set((s) => ({
      teeth: s.teeth.includes(i)
        ? s.teeth.filter((t) => t !== i)
        : [...s.teeth, i],
    })),
  next: () => set((s) => ({ step: Math.min(s.step + 1, 8) })),
  prev: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
  goto: (n) => set({ step: n }),
  reset: () =>
    set({
      step: 0,
      placement: null,
      teeth: [],
      material: null,
      finish: null,
      customNotes: "",
      impression: null,
      contact: initialContact,
    }),
}));

export const MATERIAL_META: Record<
  Material,
  { name: string; color: string; roughness: number; pricePerTooth: number; base: number }
> = {
  silver: { name: ".925 Silver", color: "#c8c8cc", roughness: 0.25, pricePerTooth: 90, base: 200 },
  dental: { name: "Dental Gold", color: "#c8a24a", roughness: 0.2, pricePerTooth: 180, base: 350 },
  "10k": { name: "10K Gold", color: "#d4a94a", roughness: 0.15, pricePerTooth: 220, base: 400 },
  "14k": { name: "14K Gold", color: "#e0b64a", roughness: 0.1, pricePerTooth: 280, base: 500 },
};

export const FINISH_META: Record<Finish, { name: string; addon: number }> = {
  polish: { name: "High Polish", addon: 0 },
  matte: { name: "Matte", addon: 50 },
  "diamond-cut": { name: "Diamond Cut", addon: 120 },
  "two-tone": { name: "Two-Tone", addon: 180 },
  "open-face": { name: "Open Face", addon: 150 },
  fangs: { name: "Fangs", addon: 100 },
  drip: { name: "Drip", addon: 220 },
  honeycomb: { name: "Honeycomb", addon: 260 },
  lettering: { name: "Custom Lettering", addon: 200 },
  "gem-set": { name: "Gem-Set (VS)", addon: 650 },
};

export function estimateOrder(s: OrderState) {
  if (!s.material) return null;
  const mat = MATERIAL_META[s.material];
  const teeth = s.teeth.length || placementTeethGuess(s.placement);
  const finishAddon = s.finish ? FINISH_META[s.finish].addon : 0;
  const impressionFee = s.impression === "kit" ? 45 : 0;
  const subtotal = mat.base + mat.pricePerTooth * teeth + finishAddon + impressionFee;
  const deposit = Math.round(subtotal * 0.5);
  return { teeth, subtotal, deposit, remaining: subtotal - deposit, impressionFee, finishAddon };
}

function placementTeethGuess(p: Placement | null) {
  switch (p) {
    case "single":
      return 1;
    case "top":
    case "bottom":
      return 6;
    case "full":
      return 12;
    default:
      return 6;
  }
}
