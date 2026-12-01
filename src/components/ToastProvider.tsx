"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { IconBell, IconCheck, IconInfo, IconWarning, IconX } from "./Icons";

type Tone = "success" | "info" | "warning" | "error" | "brand";

interface ToastInput {
  title: string;
  message?: string;
  tone?: Tone;
  duration?: number;
}

interface ToastItem extends Required<Omit<ToastInput, "message">> {
  id: number;
  message?: string;
}

const ToastContext = createContext<{ push: (t: ToastInput) => void } | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const ICONS: Record<Tone, ReactNode> = {
  success: <IconCheck size={18} />,
  info: <IconInfo size={18} />,
  warning: <IconWarning size={18} />,
  error: <IconWarning size={18} />,
  brand: <IconBell size={18} />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = ++seq.current;
      const toast: ToastItem = { id, title: input.title, message: input.message, tone: input.tone ?? "info", duration: input.duration ?? 5000 };
      setToasts((t) => [...t.slice(-3), toast]);
      setTimeout(() => dismiss(id), toast.duration);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="region" aria-live="polite" aria-label="Notifications">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`} style={{ ["--dur" as string]: `${t.duration}ms` }}>
            <span className="toast__icon">{ICONS[t.tone]}</span>
            <div className="toast__body">
              <strong>{t.title}</strong>
              {t.message && <span>{t.message}</span>}
            </div>
            <button className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <IconX size={16} />
            </button>
            <i className="toast__bar" />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
