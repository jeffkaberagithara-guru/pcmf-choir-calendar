"use client";

import { useApp } from "@/components/providers/app-provider";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

export function ToastViewport() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div
      data-no-print
      role="region"
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-[80] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 sm:bottom-6"
    >
      {toasts.map((toast) => {
        const Icon = toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? TriangleAlert : Info;
        return (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            aria-atomic="true"
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-modal animate-fade-up"
          >
            <Icon
              size={18}
              className={toast.kind === "error" ? "mt-0.5 shrink-0 text-danger" : "mt-0.5 shrink-0 text-success"}
              aria-hidden="true"
            />
            <p className="flex-1 text-sm leading-snug text-ink">{toast.message}</p>
            <button
              type="button"
              className="btn-icon h-11 w-11 shrink-0 sm:h-9 sm:w-9"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
