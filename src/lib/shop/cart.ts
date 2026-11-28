import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getRouteApi } from "@tanstack/react-router";
import type { Catalog, Product } from "./types";

export type CartLine = { productId: string; qty: number };

type CartState = {
  lines: CartLine[];
  open: boolean;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
};

// Only product ids and quantities live in the browser; prices always come from the server.
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      add: (productId, qty = 1) =>
        set((s) => {
          const existing = s.lines.find((l) => l.productId === productId);
          const lines = existing
            ? s.lines.map((l) => (l.productId === productId ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
            : [...s.lines, { productId, qty }];
          return { lines, open: true };
        }),
      setQty: (productId, qty) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.productId === productId ? { ...l, qty: Math.max(1, Math.min(20, qty)) } : l)),
        })),
      remove: (productId) => set((s) => ({ lines: s.lines.filter((l) => l.productId !== productId) })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: "ways-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lines: s.lines }),
      skipHydration: true, // rehydrated after mount to keep server and client HTML identical
    },
  ),
);

const rootApi = getRouteApi("__root__");

/** Store catalog (settings, services, products, pricing) loaded by the root route. */
export function useCatalog(): Catalog {
  return rootApi.useLoaderData().catalog;
}

export function cartTotals(lines: CartLine[], products: Product[], depositPercent: number) {
  const rows = lines
    .map((l) => ({ line: l, product: products.find((p) => p.id === l.productId) }))
    .filter((r): r is { line: CartLine; product: Product } => Boolean(r.product));
  let subtotal = 0;
  let dueNow = 0;
  for (const { line, product } of rows) {
    const amount = product.price * line.qty;
    subtotal += amount;
    dueNow += product.kind === "made_to_order" ? Math.round((amount * depositPercent) / 100) : amount;
  }
  return { rows, subtotal, dueNow, later: subtotal - dueNow, count: rows.reduce((n, r) => n + r.line.qty, 0) };
}
