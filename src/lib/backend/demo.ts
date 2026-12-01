import { DEMO_ACCOUNTS, SEED_MENU } from "../seed";
import { calcTotals } from "../format";
import type { KitchenStatus, MenuInput, MenuItem, Order, OrderEvent, OrderLine, PlaceOrderInput, StaffSession } from "../types";
import type { Backend } from "./types";

/**
 * Offline Demo Mode — everything lives in localStorage and syncs between browser
 * tabs through a BroadcastChannel. Open the diner view in one tab and the Chef /
 * Receptionist / Admin consoles in others to watch the live flow with no setup.
 */

const KEY = {
  menu: "st.demo.menu",
  orders: "st.demo.orders",
  seq: "st.demo.seq",
  session: "st.demo.session",
  seeded: "st.demo.seeded",
};

type DemoEvent = { kind: "order"; type: OrderEvent["type"]; order: Order } | { kind: "menu" };
type Listener = (e: DemoEvent) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function bus(): BroadcastChannel | null {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel("ember-elaichi-demo");
    channel.onmessage = (m: MessageEvent<DemoEvent>) => listeners.forEach((l) => l(m.data));
  }
  return channel;
}

function emit(e: DemoEvent) {
  listeners.forEach((l) => l(e));
  bus()?.postMessage(e);
}

function listen(l: Listener) {
  bus();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();

function line(id: string, qty: number): OrderLine {
  const m = SEED_MENU.find((x) => x.id === id)!;
  return { id: m.id, name: m.name, price: m.price, qty, is_veg: m.is_veg };
}

function sampleOrder(
  n: number,
  who: [string, string],
  lines: OrderLine[],
  method: Order["payment_method"],
  pay: Order["payment_status"],
  kitchen: KitchenStatus,
  ageMin: number,
): Order {
  const t = calcTotals(lines);
  const created = minutesAgo(ageMin);
  return {
    id: crypto.randomUUID(),
    order_number: n,
    customer_name: who[0],
    customer_phone: who[1],
    table_label: null,
    notes: null,
    items: lines,
    subtotal: t.subtotal,
    tax: t.tax,
    total_amount: t.total,
    payment_method: method,
    payment_status: pay,
    kitchen_status: kitchen,
    created_at: created,
    accepted_at: kitchen !== "new" ? minutesAgo(ageMin - 2) : null,
    ready_at: kitchen === "ready" || kitchen === "collected" ? minutesAgo(Math.max(ageMin - 12, 1)) : null,
    collected_at: kitchen === "collected" ? minutesAgo(Math.max(ageMin - 16, 0)) : null,
    paid_at: pay === "paid" ? minutesAgo(ageMin - 1) : null,
  };
}

function ensureSeed() {
  if (localStorage.getItem(KEY.seeded)) return;
  write(KEY.menu, SEED_MENU);
  const orders: Order[] = [
    sampleOrder(1001, ["Priya Sharma", "9876543210"], [line("m-paneer-masala", 1), line("m-chai", 2)], "online", "paid", "collected", 190),
    sampleOrder(1002, ["Rahul Mehta", "9811122233"], [line("m-biryani", 2), line("m-lassi", 2)], "cash", "paid", "collected", 140),
    sampleOrder(1003, ["Ananya Rao", "9900112233"], [line("m-margherita", 1), line("m-coffee", 1)], "online", "paid", "collected", 95),
    sampleOrder(1004, ["Karan Singh", "9822334455"], [line("m-chicken-tikka", 1), line("m-burger", 1), line("m-lime-soda", 2)], "cash", "pending", "preparing", 9),
    sampleOrder(1005, ["Sneha Iyer", "9833445566"], [line("m-butter-chicken", 1), line("m-brownie", 1)], "online", "paid", "ready", 22),
  ];
  write(KEY.orders, orders);
  write(KEY.seq, 1005);
  localStorage.setItem(KEY.seeded, "1");
}

const getOrders = (): Order[] => {
  ensureSeed();
  return read<Order[]>(KEY.orders, []);
};
const getMenuItems = (): MenuItem[] => {
  ensureSeed();
  return read<MenuItem[]>(KEY.menu, SEED_MENU);
};

function patchOrder(id: string, fn: (o: Order) => Order): Order {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx < 0) throw new Error("Order not found");
  const next = fn({ ...orders[idx] });
  orders[idx] = next;
  write(KEY.orders, orders);
  emit({ kind: "order", type: "UPDATE", order: next });
  return next;
}

export const demoBackend: Backend = {
  mode: "demo",

  async getMenu() {
    await wait(350);
    return [...getMenuItems()].sort((a, b) => a.sort_order - b.sort_order);
  },

  subscribeMenu(onChange) {
    return listen((e) => {
      if (e.kind === "menu") onChange();
    });
  },

  async saveMenuItem(input: MenuInput) {
    const items = getMenuItems();
    let saved: MenuItem;
    if (input.id) {
      const idx = items.findIndex((i) => i.id === input.id);
      if (idx < 0) throw new Error("Menu item not found");
      saved = { ...items[idx], ...input, id: input.id, sort_order: items[idx].sort_order };
      items[idx] = saved;
    } else {
      const maxSort = items.reduce((m, i) => Math.max(m, i.sort_order), 0);
      saved = { ...input, id: `m-${crypto.randomUUID().slice(0, 8)}`, sort_order: maxSort + 10 };
      items.push(saved);
    }
    write(KEY.menu, items);
    emit({ kind: "menu" });
    return saved;
  },

  async placeOrder(input: PlaceOrderInput) {
    await wait(500);
    const menu = getMenuItems();
    const lines: OrderLine[] = [];
    for (const l of input.lines) {
      const m = menu.find((x) => x.id === l.id);
      if (!m || !m.is_available || l.qty < 1) throw new Error("Some items are no longer available");
      lines.push({ id: m.id, name: m.name, price: m.price, qty: l.qty, is_veg: m.is_veg });
    }
    if (lines.length === 0) throw new Error("Your cart is empty");
    const t = calcTotals(lines);
    const seq = read<number>(KEY.seq, 1000) + 1;
    write(KEY.seq, seq);
    const order: Order = {
      id: crypto.randomUUID(),
      order_number: seq,
      customer_name: input.customerName.trim(),
      customer_phone: input.customerPhone.trim(),
      table_label: input.tableLabel?.trim() || null,
      notes: input.notes?.trim() || null,
      items: lines,
      subtotal: t.subtotal,
      tax: t.tax,
      total_amount: t.total,
      payment_method: input.paymentMethod,
      payment_status: "pending",
      kitchen_status: "new",
      created_at: new Date().toISOString(),
      accepted_at: null,
      ready_at: null,
      collected_at: null,
      paid_at: null,
    };
    write(KEY.orders, [order, ...getOrders()]);
    emit({ kind: "order", type: "INSERT", order });
    return order;
  },

  async getOrder(id) {
    await wait(250);
    return getOrders().find((o) => o.id === id) ?? null;
  },

  async confirmOnlinePayment(id) {
    return patchOrder(id, (o) => ({ ...o, payment_status: "paid", paid_at: new Date().toISOString() }));
  },

  subscribeOrder(id, onChange) {
    return listen((e) => {
      if (e.kind === "order" && e.order.id === id) onChange(e.order);
    });
  },

  async listOrders() {
    await wait(350);
    return [...getOrders()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  subscribeOrders(onEvent) {
    return listen((e) => {
      if (e.kind === "order") onEvent({ type: e.type, order: e.order });
    });
  },

  async setKitchenStatus(id, status) {
    const now = new Date().toISOString();
    return patchOrder(id, (o) => ({
      ...o,
      kitchen_status: status,
      accepted_at: status === "preparing" ? (o.accepted_at ?? now) : o.accepted_at,
      ready_at: status === "ready" ? now : o.ready_at,
      collected_at: status === "collected" ? now : o.collected_at,
    }));
  },

  async markPaid(id) {
    return patchOrder(id, (o) => ({ ...o, payment_status: "paid", paid_at: new Date().toISOString() }));
  },

  async getStaffSession() {
    return read<StaffSession | null>(KEY.session, null);
  },

  async signIn(email, password) {
    await wait(450);
    const account = DEMO_ACCOUNTS.find((a) => a.email === email.trim().toLowerCase() && a.password === password);
    if (!account) throw new Error("Invalid email or password");
    const session: StaffSession = { userId: `demo-${account.role}`, email: account.email, role: account.role, fullName: account.fullName };
    write(KEY.session, session);
    return session;
  },

  async signOut() {
    localStorage.removeItem(KEY.session);
  },
};
