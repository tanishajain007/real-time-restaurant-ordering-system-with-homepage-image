"use client";

import { Logo, MethodBadge, PaymentBadge, VegDot } from "@/components/ui";
import { config } from "@/lib/config";
import { formatDateTime, money, orderLabel } from "@/lib/format";
import type { Order } from "@/lib/types";

export function OrderSlip({ order }: { order: Order }) {
  const paid = order.payment_status === "paid";

  return (
    <article className="slip" id="order-slip">
      <header className="slip__head">
        <Logo size={32} />
        <span className="slip__title">Digital Order Slip</span>
      </header>

      <div className="slip__idrow">
        <div>
          <small>Order ID</small>
          <strong className="slip__id">{orderLabel(order.order_number)}</strong>
          <span className="slip__time">{formatDateTime(order.created_at)}</span>
        </div>
        <div key={order.payment_status} className={`stamp ${paid ? "stamp--paid" : "stamp--pending"}`}>
          {paid ? "Paid" : "Payment Pending"}
        </div>
      </div>

      <dl className="slip__meta">
        <div><dt>Customer</dt><dd>{order.customer_name}</dd></div>
        <div><dt>Phone</dt><dd>{order.customer_phone}</dd></div>
        {order.table_label && <div><dt>Table</dt><dd>{order.table_label}</dd></div>}
        <div><dt>Payment mode</dt><dd><MethodBadge method={order.payment_method} /></dd></div>
        <div><dt>Payment status</dt><dd><PaymentBadge status={order.payment_status} /></dd></div>
      </dl>

      <div className="slip__tear" aria-hidden="true"><i /><i /></div>

      <ul className="slip__items">
        {order.items.map((line) => (
          <li key={line.id}>
            <VegDot veg={line.is_veg} />
            <span className="slip__qty">{line.qty}×</span>
            <span className="slip__name">{line.name}</span>
            <span className="slip__price">{money(line.price * line.qty)}</span>
          </li>
        ))}
      </ul>

      {order.notes && <p className="slip__notes"><b>Note:</b> {order.notes}</p>}

      <div className="slip__totals">
        <div><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        <div><span>{config.taxLabel}</span><span>{money(order.tax)}</span></div>
        <div className="slip__grand"><span>{paid ? "Total paid" : "Total due"}</span><span>{money(order.total_amount)}</span></div>
      </div>

      {!paid && order.payment_method === "cash" && (
        <p className="slip__callout slip__callout--amber">
          Please pay <strong>{money(order.total_amount)}</strong> in cash at the reception counter. Quote order <strong>{orderLabel(order.order_number)}</strong>.
        </p>
      )}
      {!paid && order.payment_method === "online" && (
        <p className="slip__callout slip__callout--amber">Your online payment hasn&apos;t been confirmed yet. Tap <strong>Pay now</strong> to send your order to the kitchen.</p>
      )}
      {paid && <p className="slip__callout slip__callout--green">Payment received — thank you!</p>}
    </article>
  );
}
