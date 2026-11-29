import { create } from "zustand";

export type ViewName = "front" | "left" | "right" | "upper" | "lower";

type StudioState = {
  view: ViewName;
  viewNonce: number; // bumps on every request so the same view can be re-applied
  open: number; // 0 = bite closed … 1 = wide open
  compare: boolean; // true while "before" is shown (grillz hidden)
  mode: "rotate" | "paint";
  hover: number | null;
  setView: (v: ViewName) => void;
  set: (p: Partial<Omit<StudioState, "set" | "setView">>) => void;
};

export const useStudio = create<StudioState>((set) => ({
  view: "front",
  viewNonce: 0,
  open: 0.25,
  compare: false,
  mode: "rotate",
  hover: null,
  setView: (view) => set((s) => ({ view, viewNonce: s.viewNonce + 1 })),
  set: (p) => set(p),
}));
