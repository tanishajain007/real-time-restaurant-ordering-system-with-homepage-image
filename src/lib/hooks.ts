"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getBackend } from "./backend";
import { ROLE_HOME } from "./config";
import type { MenuItem, Order, OrderEvent, Role, StaffSession } from "./types";

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong";
}

/** Live menu — refetches whenever menu_items changes (e.g. admin toggles availability). */
export function useMenu() {
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const reload = useCallback(
    () =>
      getBackend()
        .getMenu()
        .then((m) => {
          if (alive.current) {
            setItems(m);
            setError(null);
          }
        })
        .catch((e) => {
          if (alive.current) setError(errMsg(e));
        }),
    [],
  );

  useEffect(() => {
    alive.current = true;
    void reload();
    const off = getBackend().subscribeMenu(() => void reload());
    return () => {
      alive.current = false;
      off();
    };
  }, [reload]);

  return { items, error, reload };
}

/** Re-renders on an interval so "x min ago" and kitchen timers stay fresh. */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function applyEvent(prev: Order[] | null, e: OrderEvent): Order[] {
  const list = prev ?? [];
  if (e.type === "DELETE") return list.filter((o) => o.id !== e.order.id);
  const exists = list.some((o) => o.id === e.order.id);
  const next = exists ? list.map((o) => (o.id === e.order.id ? e.order : o)) : [e.order, ...list];
  return next.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Staff-side live order list: initial fetch + realtime events (+ a slow safety-net refetch). */
export function useStaffOrders(onEvent?: (e: OrderEvent) => void) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handler = useRef(onEvent);

  useEffect(() => {
    handler.current = onEvent;
  });

  const upsert = useCallback((order: Order) => {
    setOrders((prev) => applyEvent(prev, { type: "UPDATE", order }));
  }, []);

  useEffect(() => {
    const backend = getBackend();
    let alive = true;
    const load = async () => {
      try {
        const list = await backend.listOrders();
        if (alive) {
          setOrders(list);
          setError(null);
        }
      } catch (e) {
        if (alive) setError(errMsg(e));
      }
    };
    void load();
    const off = backend.subscribeOrders((e) => {
      if (!alive) return;
      setOrders((prev) => applyEvent(prev, e));
      handler.current?.(e);
    });
    const timer = backend.mode === "supabase" ? setInterval(load, 20000) : undefined;
    return () => {
      alive = false;
      off();
      if (timer) clearInterval(timer);
    };
  }, []);

  return { orders, error, upsert };
}

/** Guards a staff page: redirects to /staff when signed out or to the user's own console when the role differs. */
export function useStaffGate(required: Role) {
  const router = useRouter();
  const [session, setSession] = useState<StaffSession | null>(null);

  useEffect(() => {
    let alive = true;
    getBackend()
      .getStaffSession()
      .then((s) => {
        if (!alive) return;
        if (!s) return router.replace("/staff");
        if (s.role !== required) return router.replace(ROLE_HOME[s.role]);
        setSession(s);
      })
      .catch(() => router.replace("/staff"));
    return () => {
      alive = false;
    };
  }, [required, router]);

  return session;
}
