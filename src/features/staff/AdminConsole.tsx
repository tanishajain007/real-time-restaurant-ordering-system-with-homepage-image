"use client";

import { useMemo, useRef, useState } from "react";
import { IconCash, IconDownload, IconList, IconQr, IconReceipt, IconSearch, IconStore, IconTrend, IconUsers, IconWallet } from "@/components/Icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, KitchenBadge, MethodBadge, PaymentBadge, Skeleton } from "@/components/ui";
import { digitsOnly, formatDateTime, money, orderLabel } from "@/lib/format";
import { useStaffOrders } from "@/lib/hooks";
import { playChime } from "@/lib/sound";
import type { KitchenStatus, Order, PaymentMethod, PaymentStatus } from "@/lib/types";
import { MenuManager } from "./MenuManager";
import { StaffGate } from "./StaffShell";

type Range = "today" | "7d" | "all";
type Tab = "orders" | "menu";

export default function AdminConsole() {
  return <StaffGate role="admin">{() => <AdminDashboard />}</StaffGate>;
}

function inRange(o: Order, range: Range, now: number) {
  if (range === "all") return true;
  const t = new Date(o.created_at).getTime();
  if (range === "7d") return now - t <= 7 * 86400000;
  return new Date(o.created_at).toDateString() === new Date(now).toDateString();
}

function toCsv(rows: Order[]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const head = ["Order", "Customer", "Phone", "Items", "Total", "Method", "Payment status", "Kitchen status", "Placed at"];
  const lines = rows.map((o) =>
    [orderLabel(o.order_number), o.customer_name, o.customer_phone, o.items.map((i) => `${i.qty}x ${i.name}`).join("; "), o.total_amount, o.payment_method, o.payment_status, o.kitchen_status, new Date(o.created_at).toLocaleString("en-IN")]
      .map(esc)
      .join(","),
  );
  return [head.map(esc).join(","), ...lines].join("\n");
}

function AdminDashboard() {
  const toast = useToast();
  const announced = useRef(new Set<string>());
  const { orders, error } = useStaffOrders((e) => {
    if (e.type === "INSERT" && !announced.current.has(e.order.id)) {
      announced.current.add(e.order.id);
      playChime("new");
      toast.push({ title: `New order ${orderLabel(e.order.order_number)}`, message: `${e.order.customer_name} · ${money(e.order.total_amount)}`, tone: "brand" });
    }
  });

  const [tab, setTab] = useState<Tab>("orders");
  const [range, setRange] = useState<Range>("all");
  const [q, setQ] = useState("");
  const [method, setMethod] = useState<"all" | PaymentMethod>("all");
  const [pay, setPay] = useState<"all" | PaymentStatus>("all");
  const [kitchen, setKitchen] = useState<"all" | KitchenStatus>("all");

  const loading = orders === null && !error;
  const now = Date.now();
  const scoped = useMemo(() => (orders ?? []).filter((o) => inRange(o, range, Date.now())), [orders, range]);

  const stats = useMemo(() => {
    const paid = scoped.filter((o) => o.payment_status === "paid");
    const sum = (list: Order[]) => list.reduce((s, o) => s + o.total_amount, 0);
    const cashPending = scoped.filter((o) => o.payment_method === "cash" && o.payment_status === "pending");
    const collected = sum(paid);
    const online = sum(paid.filter((o) => o.payment_method === "online"));
    const cash = sum(paid.filter((o) => o.payment_method === "cash"));
    return {
      collected,
      online,
      cash,
      pendingCash: sum(cashPending),
      pendingCount: cashPending.length,
      orders: scoped.length,
      customers: new Set(scoped.map((o) => digitsOnly(o.customer_phone))).size,
      avg: scoped.length ? sum(scoped) / scoped.length : 0,
    };
  }, [scoped]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase().replace("#", "");
    const digits = digitsOnly(q);
    return scoped.filter((o) => {
      if (method !== "all" && o.payment_method !== method) return false;
      if (pay !== "all" && o.payment_status !== pay) return false;
      if (kitchen !== "all" && o.kitchen_status !== kitchen) return false;
      if (!needle) return true;
      return (
        o.customer_name.toLowerCase().includes(needle) ||
        String(o.order_number).includes(needle) ||
        (digits.length > 2 && digitsOnly(o.customer_phone).includes(digits)) ||
        o.items.some((i) => i.name.toLowerCase().includes(needle))
      );
    });
  }, [scoped, q, method, pay, kitchen]);

  const onlinePct = stats.collected > 0 ? Math.round((stats.online / stats.collected) * 100) : 0;

  function exportCsv() {
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date(now).toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push({ title: "Export ready", message: `${rows.length} orders saved to CSV.`, tone: "success" });
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Admin overview</h1>
          <p>Revenue, customers, payments and menu — live.</p>
        </div>
        <div className="segmented" role="tablist" aria-label="Date range">
          {([["today", "Today"], ["7d", "7 days"], ["all", "All time"]] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={range === k} className={range === k ? "is-on" : ""} onClick={() => setRange(k)}>{label}</button>
          ))}
        </div>
      </div>

      {error && <div className="banner banner--error" role="alert"><strong>Couldn&apos;t load orders.</strong> {error}</div>}

      <div className="stats stats--6">
        <div className="stat stat--hero stat--wide">
          <span className="stat__icon"><IconTrend size={20} /></span>
          <span className="stat__label">Total collected</span>
          <strong className="stat__value">{loading ? "—" : money(stats.collected)}</strong>
          <div className="split-bar" aria-label="Online versus cash">
            <i style={{ width: `${onlinePct}%` }} />
          </div>
          <div className="split-legend">
            <span><i className="dot dot--brand" /> Online {onlinePct}%</span>
            <span><i className="dot dot--light" /> Cash {stats.collected ? 100 - onlinePct : 0}%</span>
          </div>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--brand"><IconQr size={20} /></span>
          <span className="stat__label">Online collected</span>
          <strong className="stat__value">{loading ? "—" : money(stats.online)}</strong>
          <span className="stat__sub">UPI / QR payments</span>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--green"><IconCash size={20} /></span>
          <span className="stat__label">Cash collected</span>
          <strong className="stat__value">{loading ? "—" : money(stats.cash)}</strong>
          <span className="stat__sub">Settled at the counter</span>
        </div>
        <div className={`stat ${stats.pendingCount > 0 ? "stat--amber" : ""}`}>
          <span className="stat__icon stat__icon--amber"><IconWallet size={20} /></span>
          <span className="stat__label">Pending cash</span>
          <strong className="stat__value">{loading ? "—" : money(stats.pendingCash)}</strong>
          <span className="stat__sub">{stats.pendingCount} order{stats.pendingCount === 1 ? "" : "s"} unpaid</span>
        </div>
        <div className="stat">
          <span className="stat__icon"><IconReceipt size={20} /></span>
          <span className="stat__label">Orders</span>
          <strong className="stat__value">{loading ? "—" : stats.orders}</strong>
          <span className="stat__sub">In this period</span>
        </div>
        <div className="stat">
          <span className="stat__icon"><IconUsers size={20} /></span>
          <span className="stat__label">Customers</span>
          <strong className="stat__value">{loading ? "—" : stats.customers}</strong>
          <span className="stat__sub">Unique phone numbers</span>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--brand"><IconTrend size={20} /></span>
          <span className="stat__label">Avg. order value</span>
          <strong className="stat__value">{loading ? "—" : money(Math.round(stats.avg))}</strong>
          <span className="stat__sub">Incl. GST</span>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "orders"} className={tab === "orders" ? "is-on" : ""} onClick={() => setTab("orders")}><IconList size={16} /> Customer &amp; payment log</button>
        <button role="tab" aria-selected={tab === "menu"} className={tab === "menu" ? "is-on" : ""} onClick={() => setTab("menu")}><IconStore size={16} /> Menu management</button>
      </div>

      {tab === "orders" ? (
        <section className="panel">
          <div className="filters">
            <label className="search search--staff">
              <IconSearch size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, order # or dish" aria-label="Search orders" />
            </label>
            <select className="select" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} aria-label="Payment method">
              <option value="all">All methods</option><option value="cash">Cash</option><option value="online">Online</option>
            </select>
            <select className="select" value={pay} onChange={(e) => setPay(e.target.value as typeof pay)} aria-label="Payment status">
              <option value="all">Any payment</option><option value="paid">Paid</option><option value="pending">Pending</option>
            </select>
            <select className="select" value={kitchen} onChange={(e) => setKitchen(e.target.value as typeof kitchen)} aria-label="Kitchen status">
              <option value="all">Any kitchen status</option><option value="new">New</option><option value="preparing">Preparing</option><option value="ready">Ready</option><option value="collected">Collected</option>
            </select>
            <button className="btn btn--soft" onClick={exportCsv} disabled={rows.length === 0}><IconDownload size={16} /> Export CSV</button>
          </div>

          {loading ? (
            <div className="panel__pad">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} style={{ height: 46, marginBottom: 10, borderRadius: 10 }} />)}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState icon={<IconReceipt size={28} />} title="No orders found" text="Try widening the date range or clearing a filter." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th><th>Customer</th><th>Ordered items</th><th>Total</th><th>Method</th><th>Payment</th><th>Kitchen</th><th>Placed</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o) => (
                    <tr key={o.id}>
                      <td data-label="Order"><b>{orderLabel(o.order_number)}</b></td>
                      <td data-label="Customer"><b>{o.customer_name}</b><small>{o.customer_phone}</small></td>
                      <td data-label="Items" className="cell-items">
                        {o.items.map((i) => <span key={i.id}>{i.qty}× {i.name}</span>)}
                      </td>
                      <td data-label="Total"><b>{money(o.total_amount)}</b></td>
                      <td data-label="Method"><MethodBadge method={o.payment_method} /></td>
                      <td data-label="Payment"><PaymentBadge status={o.payment_status} /></td>
                      <td data-label="Kitchen"><KitchenBadge status={o.kitchen_status} /></td>
                      <td data-label="Placed" className="cell-time">{formatDateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && rows.length > 0 && <p className="table-foot">Showing {rows.length} of {scoped.length} orders</p>}
        </section>
      ) : (
        <MenuManager />
      )}
    </>
  );
}
