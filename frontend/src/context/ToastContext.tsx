import React, { createContext, useCallback, useContext, useState } from "react";

export interface ToastItem {
  id: number;
  kind: "info" | "success" | "error" | "urgent";
  title: string;
  detail?: string;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { ...toast, id }]);
      const duration = toast.kind === "urgent" ? 9000 : 5200;
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={`toast ${item.kind}`}>
            <div>
              {item.kind === "urgent" && (
                <span className="tag tag-high" style={{ marginBottom: "0.3rem", fontSize: "0.68rem" }}>
                  <span className="tag-dot" />
                  High Priority Alert
                </span>
              )}
              <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>{item.title}</div>
              {item.detail && (
                <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                  {item.detail}
                </div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Dismiss notification"
              onClick={() => dismiss(item.id)}
              style={{ minHeight: "28px", padding: "0.15rem 0.45rem" }}
            >
              Close
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
