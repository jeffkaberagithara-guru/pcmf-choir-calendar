"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, WifiOff, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useApp } from "@/components/providers/app-provider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type SyncRegistration = ServiceWorkerRegistration & {
  sync?: { register: (tag: string) => Promise<void> };
};

const INSTALL_DISMISSED_KEY = "pcmf-install-dismissed";

export function ServiceWorkerRegistrar() {
  const { toast, refreshSync, online, toasts } = useApp();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(INSTALL_DISMISSED_KEY) === "true");
    } catch {
      return;
    }
  }, []);

  const requestBackgroundSync = useCallback(async () => {
    if (!("serviceWorker" in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      const sync = (registration as SyncRegistration).sync;
      if (sync) await sync.register("pcmf-sync");
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => requestBackgroundSync())
      .catch(() => {
        toast("Offline support could not be enabled on this device", "info");
      });
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "PCMF_SYNC_REQUEST") {
        void import("@/lib/sync/engine")
          .then(({ syncNow }) => syncNow().then(refreshSync))
          .catch(() => undefined);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [refreshSync, toast, requestBackgroundSync]);

  useEffect(() => {
    void requestBackgroundSync();
  }, [online, requestBackgroundSync]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    if (isIos && !standalone) setShowIosHint(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
    } catch {
      toast("Install is unavailable here. Use your browser menu to add this app.", "info");
    } finally {
      setInstallEvent(null);
    }
  };

  const dismissInstall = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, "true");
    } catch {
      return;
    }
  };

  if (!online) {
    return (
      <div
        role="status"
        className="pointer-events-none fixed left-1/2 top-[7.5rem] z-40 flex w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-center text-xs font-semibold text-ink shadow-panel sm:top-3 sm:w-auto sm:rounded-full"
      >
        <WifiOff size={14} aria-hidden="true" /> Working offline — changes are saved on this device
      </div>
    );
  }

  if (dismissed || toasts.length > 0 || (!installEvent && !showIosHint)) return null;

  return (
    <div data-no-print className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-4 shadow-modal sm:bottom-6">
      <BrandLogo size={36} className="mb-2 h-9 w-9" />
      <button type="button" className="btn-icon absolute right-2 top-2 h-11 w-11" onClick={dismissInstall} aria-label="Dismiss install hint">
        <X size={14} aria-hidden="true" />
      </button>
      <p className="eyebrow">Install the calendar</p>
      <p className="mt-1 pr-10 text-sm text-muted">
        {showIosHint
          ? "Add the choir calendar to your home screen to use it offline."
          : "Keep PCMF Choir on your home screen for offline access."}
      </p>
      {installEvent ? (
        <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void install()}>
          <Download size={15} aria-hidden="true" /> Install app
        </button>
      ) : null}
      {!installEvent ? (
        <div className="mt-3 rounded-lg border border-line bg-surface-2/60 p-3 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-ink">{showIosHint ? "On iPhone or iPad" : "Install from your browser"}</p>
          <ol className="mt-1 list-inside list-decimal space-y-0.5">
            {showIosHint ? (
              <>
                <li>Tap the Share button.</li>
                <li>Choose “Add to Home Screen”.</li>
                <li>Open the home screen icon to use the calendar offline.</li>
              </>
            ) : (
              <>
                <li>Open your browser menu.</li>
                <li>Choose “Install app” or “Add to Home Screen”.</li>
                <li>Open the installed app to use it offline.</li>
              </>
            )}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
