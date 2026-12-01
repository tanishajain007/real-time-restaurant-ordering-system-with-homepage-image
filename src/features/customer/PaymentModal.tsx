"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { IconCheck, IconExternal, IconWarning } from "@/components/Icons";
import { Modal } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { config } from "@/lib/config";
import { money, orderLabel } from "@/lib/format";
import { errMsg } from "@/lib/hooks";
import { playChime } from "@/lib/sound";
import type { Order } from "@/lib/types";

type Phase = "pay" | "verifying" | "success" | "error";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Builds a standard UPI deep link — any UPI app can scan or open it. */
export function buildUpiUrl(order: Order) {
  const params = new URLSearchParams({
    pa: config.upiId,
    pn: config.upiPayeeName,
    am: order.total_amount.toFixed(2),
    cu: "INR",
    tn: `Order ${orderLabel(order.order_number)}`,
  });
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

export function PaymentModal({
  order,
  onClose,
  onPaid,
}: {
  order: Order | null;
  onClose: () => void;
  onPaid: (order: Order) => void;
}) {
  const [phase, setPhase] = useState<Phase>("pay");
  const [error, setError] = useState("");

  if (!order) return null;
  const upiUrl = buildUpiUrl(order);
  const locked = phase === "verifying" || phase === "success";

  async function confirm() {
    if (!order) return;
    setPhase("verifying");
    setError("");
    try {
      // The short pause lets the diner see the confirmation step; swap confirmOnlinePayment
      // for a gateway webhook in production (see README).
      const [paid] = await Promise.all([getBackend().confirmOnlinePayment(order.id), wait(1800)]);
      playChime("paid");
      setPhase("success");
      await wait(1400);
      onPaid(paid);
    } catch (e) {
      setError(errMsg(e));
      setPhase("error");
    }
  }

  return (
    <Modal open onClose={onClose} title={phase === "pay" || phase === "error" ? "Pay with UPI" : undefined} size="sm" dismissible={!locked}>
      {(phase === "pay" || phase === "error") && (
        <div className="pay">
          <p className="pay__amount-label">Amount payable · Order {orderLabel(order.order_number)}</p>
          <p className="pay__amount">{money(order.total_amount)}</p>

          <div className="qr-frame">
            <i className="qr-corner qr-corner--tl" /><i className="qr-corner qr-corner--tr" />
            <i className="qr-corner qr-corner--bl" /><i className="qr-corner qr-corner--br" />
            <QRCodeSVG value={upiUrl} size={196} level="M" fgColor="#1C1917" bgColor="#FFFFFF" />
            <span className="qr-scan" />
          </div>

          <p className="pay__hint">Scan with GPay, PhonePe, Paytm or any UPI app</p>
          <div className="pay__upi">
            <span>Paying to</span>
            <strong>{config.upiPayeeName}</strong>
            <code>{config.upiId}</code>
          </div>

          {phase === "error" && (
            <p className="form-error" role="alert"><IconWarning size={16} /> {error}</p>
          )}

          <a className="btn btn--soft btn--block pay__open" href={upiUrl}>
            <IconExternal size={16} /> Open UPI app
          </a>
          <button className="btn btn--primary btn--block btn--lg" onClick={confirm}>
            <IconCheck size={18} /> I&apos;ve completed the payment
          </button>
          <button className="link-btn" onClick={onClose}>Pay later — take me to my slip</button>
        </div>
      )}

      {phase === "verifying" && (
        <div className="pay pay--center">
          <div className="ring-loader"><i /><i /><i /></div>
          <h3>Confirming your payment…</h3>
          <p>Hang tight, this only takes a moment.</p>
        </div>
      )}

      {phase === "success" && (
        <div className="pay pay--center">
          <svg className="success-check" viewBox="0 0 52 52" aria-hidden="true">
            <circle className="success-check__circle" cx="26" cy="26" r="24" fill="none" />
            <path className="success-check__tick" fill="none" d="M14 27l8 8 16-17" />
          </svg>
          <h3>Payment received</h3>
          <p>{money(order.total_amount)} paid · Preparing your digital slip…</p>
        </div>
      )}
    </Modal>
  );
}
