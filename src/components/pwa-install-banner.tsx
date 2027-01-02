"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { m } from "framer-motion";
import { Download, Share, X } from "lucide-react";
import toast from "react-hot-toast";
import { smoothEase } from "@/components/motion";

const DISMISS_KEY = "sman:pwa-dismissed";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type PwaState = {
  deferredPrompt: BeforeInstallPromptEvent | null;
  iosSafari: boolean;
  installed: boolean;
  bannerDismissed: boolean;
};

let state: PwaState = {
  deferredPrompt: null,
  iosSafari: false,
  installed: false,
  bannerDismissed: false,
};
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function detectIosSafari() {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

function isDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < SNOOZE_MS;
  } catch {
    return false;
  }
}

function initPwaListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  state = {
    ...state,
    installed: isStandaloneMode(),
    iosSafari: !isStandaloneMode() && detectIosSafari(),
    bannerDismissed: isDismissed(),
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state = {
      ...state,
      deferredPrompt: event as BeforeInstallPromptEvent,
      installed: false,
    };
    emit();
  });

  window.addEventListener("appinstalled", () => {
    state = {
      ...state,
      deferredPrompt: null,
      iosSafari: false,
      installed: true,
    };
    emit();
  });
}

function usePwaInstall() {
  const [snapshot, setSnapshot] = useState<PwaState>({
    deferredPrompt: null,
    iosSafari: false,
    installed: false,
    bannerDismissed: true,
  });

  useEffect(() => {
    initPwaListeners();
    const sync = () => setSnapshot(state);
    listeners.add(sync);
    const timer = window.setTimeout(sync, 0);
    return () => {
      window.clearTimeout(timer);
      listeners.delete(sync);
    };
  }, []);

  const dismissBanner = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Abaikan jika storage diblokir
    }
    state = { ...state, bannerDismissed: true };
    emit();
  };

  const triggerInstall = async () => {
    if (state.deferredPrompt) {
      const promptEvent = state.deferredPrompt;
      state = { ...state, deferredPrompt: null };
      emit();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          state = { ...state, installed: true };
          emit();
        } else {
          dismissBanner();
        }
      } catch {
        // Abaikan jika event prompt sudah tidak berlaku
      }
      return;
    }
    if (state.iosSafari) {
      toast("Ketuk ikon Share di browser, lalu pilih Tambah ke Layar Utama.");
    }
  };

  return {
    ...snapshot,
    canInstall: !snapshot.installed && (Boolean(snapshot.deferredPrompt) || snapshot.iosSafari),
    dismissBanner,
    triggerInstall,
  };
}

export function PwaInstallSidebarButton({
  collapsed = false,
  onAfterClick,
}: {
  collapsed?: boolean;
  onAfterClick?: () => void;
}) {
  const { canInstall, triggerInstall } = usePwaInstall();

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        onAfterClick?.();
        void triggerInstall();
      }}
      title={collapsed ? "Install Aplikasi" : undefined}
      className={`w-full text-slate-600 text-sm font-medium hover:bg-brand/5 hover:text-brand rounded-xl px-3 py-1.5 transition-colors flex items-center gap-3 ${
        collapsed ? "justify-center" : "text-left"
      }`}
    >
      <Download className="w-4 h-4 shrink-0 text-brand" />
      {!collapsed && <span>Install Aplikasi</span>}
    </button>
  );
}

export function PwaInstallBanner() {
  const { deferredPrompt, iosSafari, installed, bannerDismissed, dismissBanner, triggerInstall } =
    usePwaInstall();

  if (installed || bannerDismissed || (!deferredPrompt && !iosSafari)) return null;

  return (
    <m.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: smoothEase }}
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-80 z-30 rounded-2xl border border-violet-200 bg-white px-3.5 py-2.5 shadow-xl"
    >
      <div className="flex items-center gap-3">
        <Image
          src="/images/icon.webp"
          alt="SMAN 13 Semarang"
          width={447}
          height={447}
          className="h-9 w-9 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-800 truncate">
            Install SMAN 13 Semarang
          </p>
          {deferredPrompt ? (
            <p className="text-[11px] text-slate-500 leading-tight">
              Akses lebih cepat dari layar utama
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 leading-tight inline-flex items-center gap-1 flex-wrap">
              Ketuk <Share className="w-3 h-3 inline text-brand" /> lalu{" "}
              <span className="font-semibold text-slate-700">Tambah ke Layar Utama</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Tutup ajakan install"
          className="text-slate-400 hover:text-slate-600 p-1 rounded-full shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {deferredPrompt && (
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissBanner}
            className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 transition"
          >
            Nanti
          </button>
          <button
            type="button"
            onClick={() => void triggerInstall()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand to-brand-highlight px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>
        </div>
      )}
    </m.div>
  );
}
