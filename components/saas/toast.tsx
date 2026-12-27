"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const SHOWN_FOR_MS = 6000;
type Toast = { id: number; text: string };

const ToastContext = createContext<(text: string) => void>(() => undefined);

/** `const toast = useToast(); toast("Invitation revoked.")` Successes only: a failure stays next to what failed. */
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [held, setHeld] = useState(false);
  const show = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  useEffect(() => {
    if (!toast || held) return;
    const timer = window.setTimeout(() => setToast(null), SHOWN_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [toast, held]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6"
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {toast ? (
          <div key={toast.id} className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2 pl-4 pr-2 text-sm text-white shadow-lg">
            <span aria-hidden="true">✓</span>
            <p>{toast.text}</p>
            <button
              type="button"
              className="min-h-11 rounded-full px-3 font-semibold underline underline-offset-4 focus-visible:outline-white"
              onClick={() => {
                setToast(null);
                setHeld(false);
              }}
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}
