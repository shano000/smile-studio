import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getRouteApi } from "@tanstack/react-router";
import { priceFor, type Catalog, type Product, type Variant } from "./types";

export type CartLine = { productId: string; variantId?: string; qty: number };

export const lineKey = (l: { productId: string; variantId?: string }) => `${l.productId}::${l.variantId ?? ""}`;

type CartState = {
  lines: CartLine[];
  open: boolean;
  add: (productId: string, qty?: number, variantId?: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
};

// Only product ids and quantities live in the browser; prices always come from the server.
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      add: (productId, qty = 1, variantId) =>
        set((s) => {
          const key = lineKey({ productId, variantId });
          const existing = s.lines.find((l) => lineKey(l) === key);
          const lines = existing
            ? s.lines.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
            : [...s.lines, { productId, variantId, qty }];
          return { lines, open: true };
        }),
      setQty: (key, qty) =>
        set((s) => ({
          lines: s.lines.map((l) => (lineKey(l) === key ? { ...l, qty: Math.max(1, Math.min(20, qty)) } : l)),
        })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => lineKey(l) !== key) })),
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

export type CartRow = { key: string; line: CartLine; product: Product; variant?: Variant; unitPrice: number };

export function cartTotals(lines: CartLine[], products: Product[], depositPercent: number) {
  const rows: CartRow[] = [];
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product) continue;
    const { price, variant } = priceFor(product, line.variantId);
    // A product that now has options needs one picked; drop stale lines instead of guessing.
    if ((product.variants ?? []).some((v) => v.active) && !variant) continue;
    rows.push({ key: lineKey(line), line, product, variant, unitPrice: price });
  }
  let subtotal = 0;
  let dueNow = 0;
  for (const { line, product, unitPrice } of rows) {
    const amount = unitPrice * line.qty;
    subtotal += amount;
    dueNow += product.kind === "made_to_order" ? Math.round((amount * depositPercent) / 100) : amount;
  }
  return { rows, subtotal, dueNow, later: subtotal - dueNow, count: rows.reduce((n, r) => n + r.line.qty, 0) };
}
