"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconPrint, IconReceipt } from "@/components/Icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, LiveDot, Logo, Skeleton } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { config } from "@/lib/config";
import { orderLabel } from "@/lib/format";
import { errMsg } from "@/lib/hooks";
import { playChime, vibrate } from "@/lib/sound";
import type { Order } from "@/lib/types";
import { LiveBanner, ProgressSteps, ReadyOverlay } from "./LiveStatus";
import { OrderSlip } from "./OrderSlip";
import { PaymentModal } from "./PaymentModal";

export default function OrderTracker() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState("");
  const [showReady, setShowReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const prev = useRef<Order | null>(null);

  /** Single entry point for every update (realtime push, polling fallback, local actions). */
  const receive = useCallback(
    (next: Order, silent = false) => {
      const before = prev.current;
      prev.current = next;
      setOrder(next);
      if (!before || silent) return;
      const num = orderLabel(next.order_number);

      if (before.kitchen_status !== next.kitchen_status) {
        if (next.kitchen_status === "preparing") {
          playChime("accepted");
          toast.push({ title: `Order ${num} accepted`, message: "The chef is preparing your meal now.", tone: "brand", duration: 7000 });
        } else if (next.kitchen_status === "ready") {
          playChime("ready");
          vibrate([250, 120, 250, 120, 500]);
          setShowReady(true);
        } else if (next.kitchen_status === "collected") {
          toast.push({ title: "Enjoy your meal!", message: "Thanks for dining with us.", tone: "success" });
        }
      }
      if (before.payment_status !== next.payment_status && next.payment_status === "paid") {
        playChime("paid");
        toast.push({ title: "Payment received", message: `Your ${num} payment has been marked as paid.`, tone: "success" });
      }
    },
    [toast],
  );

  useEffect(() => {
    const backend = getBackend();
    let alive = true;
    localStorage.setItem("st.lastOrder", id);

    backend
      .getOrder(id)
      .then((o) => {
        if (!alive) return;
        if (!o) return setState("missing");
        prev.current = o;
        setOrder(o);
        setState("ready");
      })
      .catch((e) => {
        if (!alive) return;
        setError(errMsg(e));
        setState("error");
      });

    const off = backend.subscribeOrder(id, (o) => alive && receive(o));

    // Safety net in case the realtime socket drops (mobile browsers sleep tabs).
    const poll =
      backend.mode === "supabase"
        ? setInterval(() => {
            backend
              .getOrder(id)
              .then((o) => alive && o && receive(o))
              .catch(() => undefined);
          }, 6000)
        : undefined;

    return () => {
      alive = false;
      off();
      if (poll) clearInterval(poll);
    };
  }, [id, receive]);

  return (
    <div className="track">
      <header className="track__bar">
        <Link href="/" className="track__back"><IconArrowLeft size={18} /> Menu</Link>
        <Logo size={30} />
        <LiveDot label="Live" />
      </header>

      <main className="track__main">
        {state === "loading" && (
          <div className="track__skeleton">
            <Skeleton style={{ height: 120, borderRadius: 20 }} />
            <Skeleton style={{ height: 56, borderRadius: 16 }} />
            <Skeleton style={{ height: 420, borderRadius: 20 }} />
          </div>
        )}

        {state === "missing" && (
          <EmptyState
            icon={<IconReceipt size={28} />}
            title="We couldn't find this order"
            text="The link may be incorrect, or the order was placed on another device."
            action={<Link className="btn btn--primary" href="/">Back to the menu</Link>}
          />
        )}

        {state === "error" && (
          <EmptyState
            icon={<IconReceipt size={28} />}
            title="Couldn't load your order"
            text={error}
            action={<button className="btn btn--primary" onClick={() => window.location.reload()}>Try again</button>}
          />
        )}

        {state === "ready" && order && (
          <>
            <LiveBanner order={order} onPayNow={() => setPaying(true)} />
            <ProgressSteps status={order.kitchen_status} />
            <OrderSlip order={order} />
            <div className="track__actions">
              <button className="btn btn--soft" onClick={() => window.print()}><IconPrint size={16} /> Save / print slip</button>
              <Link className="btn btn--ghost" href="/">Order something else</Link>
            </div>
            <p className="track__foot">Pick-up point: <strong>{config.pickupPoint}</strong> · Keep this page open for live alerts.</p>
          </>
        )}
      </main>

      {showReady && order && <ReadyOverlay order={order} onClose={() => setShowReady(false)} />}

      <PaymentModal
        order={paying && order ? order : null}
        onClose={() => setPaying(false)}
        onPaid={(paid) => {
          receive(paid, true);
          setPaying(false);
          toast.push({ title: "Payment received", message: "Your order is on its way to the kitchen.", tone: "success" });
        }}
      />
    </div>
  );
}
