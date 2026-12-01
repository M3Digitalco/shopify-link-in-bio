'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLine } from './checkout';

interface CartState {
  lines: CartLine[];
  open: boolean;
  discountCode?: string;
  add: (line: CartLine) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  setDiscount: (code?: string) => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      add: (line) =>
        set((s) => {
          const i = s.lines.findIndex((l) => l.variantId === line.variantId);
          if (i === -1) return { lines: [...s.lines, line] };
          const lines = s.lines.slice();
          lines[i] = { ...lines[i], qty: lines[i].qty + line.qty };
          return { lines };
        }),
      setQty: (variantId, qty) =>
        set((s) => ({
          lines:
            qty <= 0
              ? s.lines.filter((l) => l.variantId !== variantId)
              : s.lines.map((l) => (l.variantId === variantId ? { ...l, qty } : l)),
        })),
      remove: (variantId) =>
        set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      clear: () => set({ lines: [], discountCode: undefined }),
      setOpen: (open) => set({ open }),
      setDiscount: (discountCode) => set({ discountCode }),
    }),
    { name: 'linktree-cart-v2', partialize: (s) => ({ lines: s.lines, discountCode: s.discountCode }) }
  )
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (lines: CartLine[]) =>
  lines.reduce((v, l) => v + l.price * l.qty, 0);
