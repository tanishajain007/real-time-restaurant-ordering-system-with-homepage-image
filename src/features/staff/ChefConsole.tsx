"use client";

import { useRef, useState, type ReactNode } from "react";
import { IconBell, IconCheck, IconChef, IconClock, IconFlame, IconTable } from "@/components/Icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, MethodBadge, PaymentBadge, Skeleton, VegDot } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { isKitchenVisible, minutesSince, orderLabel } from "@/lib/format";
import { errMsg, useNow, useStaffOrders } from "@/lib/hooks";
import { playChime } from "@/lib/sound";
import type { KitchenStatus, Order } from "@/lib/types";
import { StaffGate } from "./StaffShell";

const isToday = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

export default function ChefConsole() {
  return <StaffGate role="chef">{() => <KitchenBoard />}</StaffGate>;
}

function KitchenBoard() {
  const toast = useToast();
  const announced = useRef(new Set<string>());
  const [busyId, setBusyId] = useState<string | null>(null);
  const now = useNow(20000);

  const { orders, error, upsert } = useStaffOrders((e) => {
    const o = e.order;
    if (e.type === "DELETE" || announced.current.has(o.id)) return;
    const newCash = e.type === "INSERT" && isKitchenVisible(o) && o.kitchen_status === "new";
    const justPaidOnline = e.type === "UPDATE" && o.payment_method === "online" && o.payment_status === "paid" && o.kitchen_status === "new";
    if (newCash || justPaidOnline) {
      announced.current.add(o.id);
      playChime("new");
      const qty = o.items.reduce((n, l) => n + l.qty, 0);
      toast.push({ title: `New order ${orderLabel(o.order_number)}`, message: `${o.customer_name} · ${qty} item${qty === 1 ? "" : "s"}`, tone: "brand", duration: 7000 });
    }
  });

  async function advance(order: Order, to: KitchenStatus) {
    setBusyId(order.id);
    try {
      const updated = await getBackend().setKitchenStatus(order.id, to);
      upsert(updated);
      const num = orderLabel(order.order_number);
      if (to === "preparing") toast.push({ title: `Order ${num} accepted`, message: "Customer has been notified with their Order ID.", tone: "success" });
      if (to === "ready") toast.push({ title: `Order ${num} is ready`, message: "Pickup alert sent to the customer.", tone: "success" });
    } catch (e) {
      toast.push({ title: "Couldn't update the order", message: errMsg(e), tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  const all = orders ?? [];
  const visible = all.filter(isKitchenVisible);
  const fresh = visible.filter((o) => o.kitchen_status === "new").sort((a, b) => a.created_at.localeCompare(b.created_at));
  const cooking = visible.filter((o) => o.kitchen_status === "preparing").sort((a, b) => (a.accepted_at ?? a.created_at).localeCompare(b.accepted_at ?? b.created_at));
  const ready = visible.filter((o) => o.kitchen_status === "ready").sort((a, b) => (b.ready_at ?? "").localeCompare(a.ready_at ?? ""));
  const served = visible.filter((o) => o.kitchen_status === "collected" && isToday(o.collected_at ?? o.created_at)).length;
  const waitingPay = all.filter((o) => !isKitchenVisible(o) && o.kitchen_status === "new").length;

  const loading = orders === null && !error;

  const column = (title: string, tone: string, icon: ReactNode, list: Order[], empty: string, action: (o: Order) => ReactNode, timerFrom: (o: Order) => string) => (
    <section className={`kds-col kds-col--${tone}`}>
      <header className="kds-col__head">
        <h2>{icon} {title}</h2>
        <span className="count">{list.length}</span>
      </header>
      <div className="kds-col__list">
        {loading ? (
          <>
            <Skeleton style={{ height: 180, borderRadius: 16 }} />
            <Skeleton style={{ height: 180, borderRadius: 16 }} />
          </>
        ) : list.length === 0 ? (
          <p className="kds-empty">{empty}</p>
        ) : (
          list.map((o) => <Ticket key={o.id} order={o} now={now} since={timerFrom(o)} tone={tone} action={action(o)} />)
        )}
      </div>
    </section>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Kitchen display</h1>
          <p>Accept new tickets, cook, and call customers when food is ready.</p>
        </div>
        <div className="kds-summary">
          <span><b>{fresh.length}</b> new</span>
          <span><b>{cooking.length}</b> cooking</span>
          <span><b>{ready.length}</b> ready</span>
          <span><b>{served}</b> served today</span>
        </div>
      </div>

      {error && <div className="banner banner--error" role="alert"><strong>Couldn&apos;t load orders.</strong> {error}</div>}
      {waitingPay > 0 && (
        <div className="banner banner--info">
          <IconClock size={16} /> {waitingPay} online order{waitingPay === 1 ? " is" : "s are"} waiting for payment and will appear here once paid.
        </div>
      )}

      <div className="kds">
        {column(
          "New orders",
          "new",
          <IconBell size={18} />,
          fresh,
          "No new orders — you're all caught up.",
          (o) => (
            <button className="btn btn--primary btn--block btn--lg" disabled={busyId === o.id} onClick={() => advance(o, "preparing")}>
              <IconCheck size={18} /> Accept order
            </button>
          ),
          (o) => o.created_at,
        )}
        {column(
          "Preparing",
          "cooking",
          <IconFlame size={18} />,
          cooking,
          "Accepted orders will cook here.",
          (o) => (
            <button className="btn btn--success btn--block btn--lg" disabled={busyId === o.id} onClick={() => advance(o, "ready")}>
              <IconBell size={18} /> Mark ready for pickup
            </button>
          ),
          (o) => o.accepted_at ?? o.created_at,
        )}
        {column(
          "Ready for pickup",
          "ready",
          <IconChef size={18} />,
          ready,
          "Nothing waiting at the Self-Service Corner.",
          (o) => (
            <button className="btn btn--soft btn--block" disabled={busyId === o.id} onClick={() => advance(o, "collected")}>
              <IconCheck size={16} /> Picked up
            </button>
          ),
          (o) => o.ready_at ?? o.created_at,
        )}
      </div>

      {!loading && all.length === 0 && (
        <EmptyState icon={<IconChef size={28} />} title="No orders yet" text="New orders appear here the moment diners place them." />
      )}
    </>
  );
}

function Ticket({ order, now, since, tone, action }: { order: Order; now: number; since: string; tone: string; action: ReactNode }) {
  const mins = minutesSince(since, now);
  const total = minutesSince(order.created_at, now);
  const urgency = tone === "ready" ? "ok" : total >= 15 ? "late" : total >= 8 ? "warn" : "ok";
  return (
    <article className={`ticket ticket--${urgency}`}>
      <header className="ticket__head">
        <strong className="ticket__num">{orderLabel(order.order_number)}</strong>
        <span className="ticket__age"><IconClock size={14} /> {mins < 1 ? "<1" : mins} min{tone === "ready" ? " waiting" : ""}</span>
      </header>
      <p className="ticket__who">
        {order.customer_name}
        {order.table_label && <span className="chip"><IconTable size={12} /> {order.table_label}</span>}
      </p>
      <ul className="ticket__items">
        {order.items.map((l) => (
          <li key={l.id}>
            <b>{l.qty}×</b>
            <span>{l.name}</span>
            <VegDot veg={l.is_veg} />
          </li>
        ))}
      </ul>
      {order.notes && <p className="ticket__notes">“{order.notes}”</p>}
      <div className="ticket__badges">
        <MethodBadge method={order.payment_method} />
        <PaymentBadge status={order.payment_status} />
      </div>
      {action}
    </article>
  );
}
