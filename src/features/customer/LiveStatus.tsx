"use client";

import { IconBell, IconCheck, IconClock, IconFlame, IconWallet } from "@/components/Icons";
import { config } from "@/lib/config";
import { money, orderLabel } from "@/lib/format";
import type { KitchenStatus, Order } from "@/lib/types";

const STEPS: { key: KitchenStatus; label: string }[] = [
  { key: "new", label: "Placed" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "collected", label: "Collected" },
];

export function ProgressSteps({ status }: { status: KitchenStatus }) {
  const current = STEPS.findIndex((s) => s.key === status);
  return (
    <ol className="steps" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s.key} className={i < current ? "is-done" : i === current ? "is-current" : ""}>
          <span className="steps__dot">{i < current || (i === current && status === "collected") ? <IconCheck size={14} /> : i + 1}</span>
          <span className="steps__label">{s.label}</span>
        </li>
      ))}
      <span className="steps__track"><i style={{ width: `${(current / (STEPS.length - 1)) * 100}%` }} /></span>
    </ol>
  );
}

export function LiveBanner({ order, onPayNow }: { order: Order; onPayNow: () => void }) {
  const num = orderLabel(order.order_number);
  const awaitingOnline = order.payment_method === "online" && order.payment_status === "pending";

  if (order.kitchen_status === "ready") {
    return (
      <div key="ready" className="live-banner live-banner--ready" role="alert">
        <span className="live-banner__icon"><IconBell size={30} /></span>
        <div>
          <small>Order {num} · Ready for pickup</small>
          <h2>Your meal is ready!</h2>
          <p>Please collect it from the <strong>{config.pickupPoint}</strong>. Show your order ID <strong>{num}</strong> if asked.</p>
        </div>
      </div>
    );
  }

  if (order.kitchen_status === "preparing") {
    return (
      <div key="preparing" className="live-banner live-banner--cooking" role="status">
        <span className="live-banner__icon"><IconFlame size={28} /></span>
        <div>
          <small>Order ID {num}</small>
          <h2>Order accepted — we&apos;re cooking!</h2>
          <p>The chef has accepted <strong>{num}</strong> and is preparing it now. We&apos;ll alert you the moment it&apos;s ready.</p>
          <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span>
        </div>
      </div>
    );
  }

  if (order.kitchen_status === "collected") {
    return (
      <div key="collected" className="live-banner live-banner--done" role="status">
        <span className="live-banner__icon"><IconCheck size={28} /></span>
        <div>
          <small>Order {num}</small>
          <h2>Enjoy your meal!</h2>
          <p>Thank you for dining with {config.restaurantName}. We hope to see you again soon.</p>
        </div>
      </div>
    );
  }

  if (awaitingOnline) {
    return (
      <div key="await-pay" className="live-banner live-banner--wait" role="status">
        <span className="live-banner__icon"><IconWallet size={28} /></span>
        <div>
          <small>Order {num}</small>
          <h2>Complete your payment</h2>
          <p>Pay {money(order.total_amount)} via UPI to send your order to the kitchen.</p>
          <button className="btn btn--primary" onClick={onPayNow}>Pay now</button>
        </div>
      </div>
    );
  }

  return (
    <div key="new" className="live-banner live-banner--wait" role="status">
      <span className="live-banner__icon live-banner__icon--pulse"><IconClock size={28} /></span>
      <div>
        <small>Order ID {num}</small>
        <h2>Order received</h2>
        <p>Waiting for the kitchen to accept your order. Keep this page open — we&apos;ll notify you instantly.</p>
      </div>
    </div>
  );
}

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 30) / 20,
  dur: 2.4 + ((i * 7) % 12) / 10,
  hue: [18, 28, 142, 45, 12][i % 5],
  rot: (i * 53) % 360,
}));

export function ReadyOverlay({ order, onClose }: { order: Order; onClose: () => void }) {
  const num = orderLabel(order.order_number);
  return (
    <div className="ready-overlay" role="alertdialog" aria-modal="true" aria-label="Your order is ready">
      <div className="confetti" aria-hidden="true">
        {CONFETTI.map((c, i) => (
          <i
            key={i}
            style={{
              left: `${c.left}%`,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.dur}s`,
              background: `hsl(${c.hue} 85% 52%)`,
              transform: `rotate(${c.rot}deg)`,
            }}
          />
        ))}
      </div>
      <div className="ready-card">
        <span className="ready-card__bell"><IconBell size={44} /></span>
        <small>Order ID {num}</small>
        <h2>Your meal is ready!</h2>
        <p>
          Please collect your order from the
          <strong> {config.pickupPoint}</strong>.
        </p>
        <div className="ready-card__id">{num}</div>
        <button className="btn btn--success btn--lg btn--block" onClick={onClose}>
          <IconCheck size={18} /> Got it, on my way
        </button>
      </div>
    </div>
  );
}
