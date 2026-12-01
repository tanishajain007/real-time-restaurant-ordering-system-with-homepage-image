"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IconBag, IconCash, IconMinus, IconPlus, IconQr, IconWarning, IconX, IconCheck } from "@/components/Icons";
import { EmptyState, Spinner, VegDot } from "@/components/ui";
import { useToast } from "@/components/ToastProvider";
import { getBackend } from "@/lib/backend";
import { config } from "@/lib/config";
import { isValidPhone, money } from "@/lib/format";
import { errMsg } from "@/lib/hooks";
import type { Order, PaymentMethod } from "@/lib/types";
import type { Cart } from "./useCart";
import { PaymentModal } from "./PaymentModal";

const CUSTOMER_KEY = "st.customer";

export function CartDrawer({ open, onClose, cart, table }: { open: boolean; onClose: () => void; cart: Cart; table: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("online");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);

  // Remember returning diners.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "null") as { name?: string; phone?: string } | null;
      if (saved?.name) setName(saved.name);
      if (saved?.phone) setPhone(saved.phone);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const nameOk = name.trim().length >= 2;
  const phoneOk = isValidPhone(phone);

  function goToSlip(order: Order) {
    cart.clear();
    localStorage.setItem("st.lastOrder", order.id);
    router.push(`/order/${order.id}`);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setError("");
    if (!nameOk || !phoneOk || cart.lines.length === 0) return;
    setBusy(true);
    try {
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: name.trim(), phone: phone.trim() }));
      const order = await getBackend().placeOrder({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        paymentMethod: method,
        lines: cart.lines.map((l) => ({ id: l.item.id, qty: l.qty })),
        tableLabel: table,
        notes: notes.trim() || null,
      });
      localStorage.setItem("st.lastOrder", order.id);
      if (method === "cash") {
        toast.push({ title: "Order placed", message: "Please pay at the counter. Your slip is ready.", tone: "success" });
        goToSlip(order);
      } else {
        onClose();
        setPayingOrder(order);
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const cta = method === "cash" ? `Place order · ${money(cart.totals.total)}` : `Pay ${money(cart.totals.total)} with UPI`;

  return (
    <>
      {open && (
        <div className="drawer-root">
          <div className="backdrop" onClick={onClose} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your cart">
            <header className="drawer__head">
              <div>
                <h2>Your order</h2>
                <p>{cart.count} {cart.count === 1 ? "item" : "items"}{table ? ` · Table ${table}` : ""}</p>
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Close cart"><IconX size={18} /></button>
            </header>

            {cart.lines.length === 0 ? (
              <div className="drawer__body">
                <EmptyState
                  icon={<IconBag size={28} />}
                  title="Your cart is empty"
                  text="Add a few dishes from the menu and they will show up here."
                  action={<button className="btn btn--primary" onClick={onClose}>Browse the menu</button>}
                />
              </div>
            ) : (
              <form id="checkout" className="drawer__body" onSubmit={submit} noValidate>
                <ul className="cart-lines">
                  {cart.lines.map(({ item, qty }) => (
                    <li key={item.id} className="cart-line">
                      <VegDot veg={item.is_veg} />
                      <div className="cart-line__info">
                        <strong>{item.name}</strong>
                        <span>{money(item.price)} each</span>
                      </div>
                      <div className="stepper stepper--sm">
                        <button type="button" onClick={() => cart.dec(item.id)} aria-label={`Remove one ${item.name}`}><IconMinus size={14} /></button>
                        <span className="stepper__qty">{qty}</span>
                        <button type="button" onClick={() => cart.add(item.id)} aria-label={`Add one ${item.name}`}><IconPlus size={14} /></button>
                      </div>
                      <span className="cart-line__total">{money(item.price * qty)}</span>
                    </li>
                  ))}
                </ul>

                <section className="bill">
                  <div><span>Subtotal</span><span>{money(cart.totals.subtotal)}</span></div>
                  <div><span>{config.taxLabel}</span><span>{money(cart.totals.tax)}</span></div>
                  <div className="bill__total"><span>Total</span><span>{money(cart.totals.total)}</span></div>
                </section>

                <section className="form-section">
                  <h3>Your details</h3>
                  <label className="field">
                    <span>Name</span>
                    <input
                      className={`input ${submitted && !nameOk ? "input--error" : ""}`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      autoComplete="name"
                      maxLength={60}
                    />
                    {submitted && !nameOk && <em className="field__error">Please enter your name</em>}
                  </label>
                  <label className="field">
                    <span>Phone number</span>
                    <input
                      className={`input ${submitted && !phoneOk ? "input--error" : ""}`}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                      placeholder="10-digit mobile number"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={16}
                    />
                    {submitted && !phoneOk && <em className="field__error">Enter a valid phone number</em>}
                  </label>
                  <label className="field">
                    <span>Special requests <small>(optional)</small></span>
                    <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Less spicy, no onion…" maxLength={140} />
                  </label>
                </section>

                <section className="form-section">
                  <h3>Payment</h3>
                  <div className="pay-options" role="radiogroup" aria-label="Payment method">
                    <button type="button" role="radio" aria-checked={method === "online"} className={`pay-opt ${method === "online" ? "is-on" : ""}`} onClick={() => setMethod("online")}>
                      <span className="pay-opt__icon"><IconQr size={22} /></span>
                      <span className="pay-opt__text"><strong>Online (QR / UPI)</strong><small>Pay now · instant confirmation</small></span>
                      <span className="pay-opt__tick"><IconCheck size={14} /></span>
                    </button>
                    <button type="button" role="radio" aria-checked={method === "cash"} className={`pay-opt ${method === "cash" ? "is-on" : ""}`} onClick={() => setMethod("cash")}>
                      <span className="pay-opt__icon"><IconCash size={22} /></span>
                      <span className="pay-opt__text"><strong>By Cash</strong><small>Pay at the counter</small></span>
                      <span className="pay-opt__tick"><IconCheck size={14} /></span>
                    </button>
                  </div>
                </section>

                {error && (
                  <p className="form-error" role="alert"><IconWarning size={16} /> {error}</p>
                )}
              </form>
            )}

            {cart.lines.length > 0 && (
              <footer className="drawer__foot">
                <button type="submit" form="checkout" className="btn btn--primary btn--block btn--lg" disabled={busy}>
                  {busy ? <><Spinner size={18} /> Placing order…</> : cta}
                </button>
              </footer>
            )}
          </aside>
        </div>
      )}

      <PaymentModal
        order={payingOrder}
        onClose={() => {
          if (payingOrder) goToSlip(payingOrder);
        }}
        onPaid={(paid) => goToSlip(paid)}
      />
    </>
  );
}
