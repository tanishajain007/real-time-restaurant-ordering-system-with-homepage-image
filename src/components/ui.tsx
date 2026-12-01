"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { KITCHEN_LABEL } from "@/lib/format";
import { config } from "@/lib/config";
import type { KitchenStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { IconCash, IconQr, IconX } from "./Icons";

export function Logo({ light = false, size = 36 }: { light?: boolean; size?: number }) {
  return (
    <span className={`logo ${light ? "logo--light" : ""}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FB923C" />
            <stop offset="1" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill="url(#logoGrad)" />
        <path d="M20 8.5c.9 3.1-2.3 5-2.6 8.5-1.7-.5-2.2-2.1-2-4.1-2.7 2.8-3.4 5.8-3.4 8.2a8 8 0 0 0 16 0c0-4.3-2.5-7.4-5.1-9.6.3 3.2-1 4.5-2 5.3-.6-3.2.4-5.7-.9-8.3Z" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M16.8 25.2c.4-3.1 2.5-5.2 6.4-6.1-.3 3.8-2.1 6.5-6.4 6.1Z" fill="#fff" />
      </svg>
      <span className="logo__name">{config.restaurantName}</span>
    </span>
  );
}

export function VegDot({ veg }: { veg: boolean }) {
  return <span className={`veg-dot ${veg ? "veg-dot--veg" : "veg-dot--non"}`} title={veg ? "Vegetarian" : "Non-vegetarian"} aria-label={veg ? "Vegetarian" : "Non-vegetarian"} />;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`badge ${status === "paid" ? "badge--green" : "badge--amber"}`}>
      <i className="badge__dot" />
      {status === "paid" ? "Paid" : "Pending"}
    </span>
  );
}

export function MethodBadge({ method }: { method: PaymentMethod }) {
  return (
    <span className="badge badge--neutral">
      {method === "cash" ? <IconCash size={14} /> : <IconQr size={14} />}
      {method === "cash" ? "Cash" : "Online"}
    </span>
  );
}

const KITCHEN_TONE: Record<KitchenStatus, string> = {
  new: "badge--amber",
  preparing: "badge--brand",
  ready: "badge--green",
  collected: "badge--neutral",
};

export function KitchenBadge({ status }: { status: KitchenStatus }) {
  return (
    <span className={`badge ${KITCHEN_TONE[status]}`}>
      <i className="badge__dot" />
      {KITCHEN_LABEL[status]}
    </span>
  );
}

export function Skeleton({ style, className = "" }: { style?: CSSProperties; className?: string }) {
  return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />;
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty__icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="live-dot">
      <i />
      {label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  dismissible?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissible) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return (
    <div className="modal-root" role="presentation">
      <div className="backdrop" onClick={dismissible ? onClose : undefined} />
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        {(title || dismissible) && (
          <div className="modal__head">
            <h2>{title}</h2>
            {dismissible && (
              <button className="icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={18} />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function DemoNotice() {
  return (
    <div className="demo-notice">
      <strong>Demo mode</strong>
      <span>Data is stored in this browser and syncs across tabs. Add your Supabase keys to go live.</span>
    </div>
  );
}
