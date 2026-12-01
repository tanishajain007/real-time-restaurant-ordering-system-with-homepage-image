"use client";

import { useMemo, useRef, useState } from "react";
import { IconBell, IconCash, IconCheck, IconClock, IconPhone, IconSearch, IconWallet } from "@/components/Icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, KitchenBadge, MethodBadge, PaymentBadge, Skeleton } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { digitsOnly, formatTime, itemsSummary, money, orderLabel, timeAgo } from "@/lib/format";
import { errMsg, useNow, useStaffOrders } from "@/lib/hooks";
import { playChime } from "@/lib/sound";
import type { Order } from "@/lib/types";
import { StaffGate } from "./StaffShell";

const isToday = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

export default function ReceptionConsole() {
  return <StaffGate role="receptionist">{() => <CounterDesk />}</StaffGate>;
}

function matches(o: Order, q: string) {
  if (!q) return true;
  const needle = q.toLowerCase().replace("#", "");
  const digits = digitsOnly(q);
  return (
    o.customer_name.toLowerCase().includes(needle) ||
    String(o.order_number).includes(needle) ||
    (digits.length > 2 && digitsOnly(o.customer_phone).includes(digits))
  );
}

function CounterDesk() {
  const toast = useToast();
  const now = useNow(20000);
  const announced = useRef(new Set<string>());
  const [query, setQuery] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { orders, error, upsert } = useStaffOrders((e) => {
    const o = e.order;
    if (e.type === "INSERT" && o.payment_method === "cash" && o.payment_status === "pending" && !announced.current.has(o.id)) {
      announced.current.add(o.id);
      playChime("new");
      toast.push({ title: `New cash order ${orderLabel(o.order_number)}`, message: `${o.customer_name} will pay ${money(o.total_amount)} at the counter.`, tone: "warning", duration: 7000 });
    }
  });

  async function collect(order: Order) {
    if (confirmId !== order.id) {
      setConfirmId(order.id);
      setTimeout(() => setConfirmId((c) => (c === order.id ? null : c)), 5000);
      return;
    }
    setBusyId(order.id);
    try {
      const updated = await getBackend().markPaid(order.id);
      upsert(updated);
      setConfirmId(null);
      playChime("paid");
      toast.push({ title: `${orderLabel(order.order_number)} marked PAID`, message: `${money(order.total_amount)} collected from ${order.customer_name}.`, tone: "success" });
    } catch (e) {
      toast.push({ title: "Couldn't mark as paid", message: errMsg(e), tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  const all = orders ?? [];
  const pendingCash = useMemo(
    () => all.filter((o) => o.payment_method === "cash" && o.payment_status === "pending" && matches(o, query)).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [all, query],
  );
  const active = useMemo(
    () => all.filter((o) => (o.kitchen_status !== "collected" || o.payment_status === "pending") && matches(o, query)),
    [all, query],
  );

  const pendingTotal = all.filter((o) => o.payment_method === "cash" && o.payment_status === "pending").reduce((s, o) => s + o.total_amount, 0);
  const pendingCount = all.filter((o) => o.payment_method === "cash" && o.payment_status === "pending").length;
  const cashToday = all.filter((o) => o.payment_method === "cash" && o.payment_status === "paid" && isToday(o.paid_at)).reduce((s, o) => s + o.total_amount, 0);
  const activeCount = all.filter((o) => o.kitchen_status !== "collected").length;
  const readyCount = all.filter((o) => o.kitchen_status === "ready").length;
  const loading = orders === null && !error;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Counter desk</h1>
          <p>Collect cash, mark it paid, and keep an eye on every active order.</p>
        </div>
        <label className="search search--staff">
          <IconSearch size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find by name, phone or order #" aria-label="Search orders" />
        </label>
      </div>

      {error && <div className="banner banner--error" role="alert"><strong>Couldn&apos;t load orders.</strong> {error}</div>}

      <div className="stats">
        <div className={`stat stat--hero ${pendingCount > 0 ? "is-alert" : ""}`}>
          <span className="stat__icon"><IconWallet size={20} /></span>
          <span className="stat__label">Pending cash to collect</span>
          <strong className="stat__value">{loading ? "—" : money(pendingTotal)}</strong>
          <span className="stat__sub">{pendingCount} order{pendingCount === 1 ? "" : "s"} waiting</span>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--green"><IconCash size={20} /></span>
          <span className="stat__label">Cash collected today</span>
          <strong className="stat__value">{loading ? "—" : money(cashToday)}</strong>
          <span className="stat__sub">Marked paid at this desk</span>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--brand"><IconClock size={20} /></span>
          <span className="stat__label">Active orders</span>
          <strong className="stat__value">{loading ? "—" : activeCount}</strong>
          <span className="stat__sub">In the kitchen pipeline</span>
        </div>
        <div className="stat">
          <span className="stat__icon stat__icon--green"><IconBell size={20} /></span>
          <span className="stat__label">Ready for pickup</span>
          <strong className="stat__value">{loading ? "—" : readyCount}</strong>
          <span className="stat__sub">At the Self-Service Corner</span>
        </div>
      </div>

      <section className="panel panel--cash">
        <header className="panel__head">
          <h2><IconWallet size={18} /> Cash awaiting collection <span className="count count--amber">{pendingCash.length}</span></h2>
          <span className="panel__hint">Collect the amount, then confirm — customers see “Paid” instantly.</span>
        </header>
        {loading ? (
          <div className="cash-grid"><Skeleton style={{ height: 190, borderRadius: 18 }} /><Skeleton style={{ height: 190, borderRadius: 18 }} /></div>
        ) : pendingCash.length === 0 ? (
          <EmptyState icon={<IconCheck size={28} />} title="All cash collected" text={query ? "No pending cash orders match your search." : "New cash orders will pop up here with a chime."} />
        ) : (
          <div className="cash-grid">
            {pendingCash.map((o) => (
              <article key={o.id} className="cash-card">
                <header>
                  <strong className="cash-card__num">{orderLabel(o.order_number)}</strong>
                  <span className="cash-card__age">{timeAgo(o.created_at, now)}</span>
                </header>
                <div className="cash-card__who">
                  <b>{o.customer_name}</b>
                  <a href={`tel:${o.customer_phone}`}><IconPhone size={14} /> {o.customer_phone}</a>
                </div>
                <p className="cash-card__items">{itemsSummary(o.items)}</p>
                <div className="cash-card__row">
                  <span className="cash-card__amount">{money(o.total_amount)}</span>
                  <KitchenBadge status={o.kitchen_status} />
                </div>
                <button
                  className={`btn btn--block btn--lg ${confirmId === o.id ? "btn--success is-confirm" : "btn--primary"}`}
                  disabled={busyId === o.id}
                  onClick={() => collect(o)}
                >
                  {confirmId === o.id ? <><IconCheck size={18} /> Confirm {money(o.total_amount)} received</> : <><IconCash size={18} /> Mark as Paid</>}
                </button>
                {confirmId === o.id && <button className="link-btn" onClick={() => setConfirmId(null)}>Cancel</button>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <header className="panel__head">
          <h2>Active orders <span className="count">{active.length}</span></h2>
          <span className="panel__hint">Live — updates as the kitchen progresses.</span>
        </header>
        {loading ? (
          <div className="panel__pad"><Skeleton style={{ height: 220, borderRadius: 14 }} /></div>
        ) : active.length === 0 ? (
          <EmptyState icon={<IconClock size={28} />} title="No active orders" text="Orders in progress will be tracked here." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Kitchen</th><th>Placed</th></tr>
              </thead>
              <tbody>
                {active.map((o) => (
                  <tr key={o.id} className={o.payment_method === "cash" && o.payment_status === "pending" ? "row--alert" : ""}>
                    <td data-label="Order"><b>{orderLabel(o.order_number)}</b></td>
                    <td data-label="Customer"><b>{o.customer_name}</b><small>{o.customer_phone}</small></td>
                    <td data-label="Items" className="cell-items">{itemsSummary(o.items)}</td>
                    <td data-label="Total"><b>{money(o.total_amount)}</b></td>
                    <td data-label="Payment"><div className="cell-badges"><MethodBadge method={o.payment_method} /><PaymentBadge status={o.payment_status} /></div></td>
                    <td data-label="Kitchen"><KitchenBadge status={o.kitchen_status} /></td>
                    <td data-label="Placed">{formatTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
