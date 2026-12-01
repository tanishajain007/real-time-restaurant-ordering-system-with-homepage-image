"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { calcTotals } from "@/lib/format";
import type { MenuItem } from "@/lib/types";

const KEY = "st.cart";
const MAX_QTY = 20;

export interface CartLine {
  item: MenuItem;
  qty: number;
}

export function useCart(menu: MenuItem[] | null) {
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
      setQtys(saved);
    } catch {
      /* ignore corrupted storage */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(KEY, JSON.stringify(qtys));
  }, [qtys, hydrated]);

  const add = useCallback((id: string) => setQtys((q) => ({ ...q, [id]: Math.min((q[id] ?? 0) + 1, MAX_QTY) })), []);

  const dec = useCallback(
    (id: string) =>
      setQtys((q) => {
        const next = { ...q };
        if ((next[id] ?? 0) <= 1) delete next[id];
        else next[id] -= 1;
        return next;
      }),
    [],
  );

  const clear = useCallback(() => setQtys({}), []);

  const lines = useMemo<CartLine[]>(() => {
    if (!menu) return [];
    return Object.entries(qtys).flatMap(([id, qty]) => {
      const item = menu.find((m) => m.id === id);
      return item && item.is_available && qty > 0 ? [{ item, qty }] : [];
    });
  }, [menu, qtys]);

  const count = lines.reduce((n, l) => n + l.qty, 0);
  const totals = useMemo(() => calcTotals(lines.map((l) => ({ price: l.item.price, qty: l.qty }))), [lines]);

  return { qtys, lines, count, totals, add, dec, clear };
}

export type Cart = ReturnType<typeof useCart>;
