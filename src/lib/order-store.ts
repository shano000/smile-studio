import { create } from "zustand";

export type Placement = "single" | "top" | "bottom" | "full" | "custom";
export type Material = "silver" | "dental" | "10k" | "14k" | "rose";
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
  teeth: number[]; // store index 0–31 = Universal tooth #1–#32 (0–15 upper, 16–31 lower)
  material: Material | null;
  finish: Finish | null;
  customNotes: string;
  engraving: string;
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
  setTooth: (i: number, on: boolean) => void;
  setTeeth: (teeth: number[]) => void;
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
  engraving: "",
  impression: null,
  contact: initialContact,
  set: (patch) => set((s) => ({ ...s, ...patch })),
  toggleTooth: (i) =>
    set((s) => ({
      teeth: s.teeth.includes(i)
        ? s.teeth.filter((t) => t !== i)
        : [...s.teeth, i],
    })),
  setTooth: (i, on) =>
    set((s) => {
      const has = s.teeth.includes(i);
      if (has === on) return s;
      return { teeth: on ? [...s.teeth, i] : s.teeth.filter((t) => t !== i) };
    }),
  setTeeth: (teeth) => set({ teeth: [...new Set(teeth)] }),
  next: () => set((s) => ({ step: Math.min(s.step + 1, 7) })),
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
      engraving: "",
      impression: null,
      contact: initialContact,
    }),
}));

// Visual properties for the 3D preview only. Prices live in the store backend (admin → Pricing).
// Colours are physically based metal reflectance (F0) in sRGB.
export const MATERIAL_META: Record<Material, { color: string; roughness: number; swatch: string }> = {
  silver: { color: "#e6e7ea", roughness: 0.12, swatch: "#d9dade" },
  dental: { color: "#f5c164", roughness: 0.1, swatch: "#d9a441" },
  "10k": { color: "#ead29b", roughness: 0.12, swatch: "#d6b871" },
  "14k": { color: "#f4cf78", roughness: 0.09, swatch: "#e6b74d" },
  rose: { color: "#f2b9a2", roughness: 0.1, swatch: "#e3a18a" },
};
