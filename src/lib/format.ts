import { config } from "./config";
import type { KitchenStatus, Order, OrderLine, PaymentMethod } from "./types";

const money0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,299 — or ₹1,299.50 when there are paise. */
export function money(value: number): string {
  return Number.isInteger(value) ? money0.format(value) : money2.format(value);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calcTotals(lines: Pick<OrderLine, "price" | "qty">[]) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.price * l.qty, 0));
  const tax = round2(subtotal * config.taxRate);
  return { subtotal, tax, total: round2(subtotal + tax) };
}

export function orderLabel(n: number): string {
  return `#${n}`;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}, ${formatTime(iso)}`;
}

export function minutesSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function timeAgo(iso: string, now = Date.now()): string {
  const m = minutesSince(iso, now);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m ago`;
  return formatDateTime(iso);
}

export function itemsSummary(items: OrderLine[]): string {
  return items.map((i) => `${i.qty}× ${i.name}`).join(", ");
}

export function methodLabel(method: PaymentMethod): string {
  return method === "cash" ? "Cash" : "Online";
}

export const KITCHEN_LABEL: Record<KitchenStatus, string> = {
  new: "New",
  preparing: "Preparing",
  ready: "Ready",
  collected: "Collected",
};

/** Online orders reach the kitchen only once paid; cash orders go straight through. */
export function isKitchenVisible(order: Order): boolean {
  return order.payment_method === "cash" || order.payment_status === "paid";
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidPhone(value: string): boolean {
  const d = digitsOnly(value);
  return d.length >= 10 && d.length <= 13;
}
