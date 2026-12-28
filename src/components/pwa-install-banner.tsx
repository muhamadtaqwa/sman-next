"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { m } from "framer-motion";
import { Download, Share, X } from "lucide-react";
import { smoothEase } from "@/components/motion";

const DISMISS_KEY = "sman:pwa-dismissed";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function isIosSafari() {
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

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (isStandaloneMode() || isDismissed()) return;

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    let iosTimer: number | undefined;
    if (isIosSafari()) {
      iosTimer = window.setTimeout(() => setShowIosHint(true), 1200);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Abaikan jika storage diblokir
    }
    setDeferredPrompt(null);
    setShowIosHint(false);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    } else {
      dismiss();
    }
  };

  if (!deferredPrompt && !showIosHint) return null;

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
          onClick={dismiss}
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
            onClick={dismiss}
            className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 transition"
          >
            Nanti
          </button>
          <button
            type="button"
            onClick={handleInstall}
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
