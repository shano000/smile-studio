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
      impression: null,
      contact: initialContact,
    }),
}));

// Visual properties for the 3D preview only. Prices live in the store backend (admin → Pricing).
export const MATERIAL_META: Record<Material, { color: string; roughness: number }> = {
  silver: { color: "#c8c8cc", roughness: 0.25 },
  dental: { color: "#c8a24a", roughness: 0.2 },
  "10k": { color: "#d4a94a", roughness: 0.15 },
  "14k": { color: "#e0b64a", roughness: 0.1 },
};
