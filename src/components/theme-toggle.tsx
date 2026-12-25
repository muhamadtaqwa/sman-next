"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getIsDarkSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerIsDarkSnapshot() {
  return false;
}

export function ThemeToggle({
  variant = "sidebar",
  collapsed = false,
}: {
  variant?: "sidebar" | "mobile-header" | "floating";
  collapsed?: boolean;
}) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getIsDarkSnapshot,
    getServerIsDarkSnapshot,
  );

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("sman:theme", next);
    for (const listener of themeListeners) listener();
  };

  const label = isDark ? "Mode Terang" : "Mode Gelap";
  const ariaLabel = isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap";

  if (variant === "mobile-header") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        title={label}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/90 hover:text-white p-1.5 rounded-full hover:bg-white/15 transition"
      >
        {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>
    );
  }

  if (variant === "floating") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        title={label}
        className="fixed top-4 right-4 z-30 w-10 h-10 rounded-full bg-white border border-violet-100 shadow-lg flex items-center justify-center text-brand hover:scale-105 active:scale-95 transition"
      >
        {isDark ? <Sun className="w-5 h-5 text-white" /> : <Moon className="w-5 h-5" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel}
      title={collapsed ? label : undefined}
      className={`w-full text-slate-600 text-sm font-medium hover:bg-brand/5 rounded-xl px-3 py-1.5 transition-colors flex items-center gap-3 ${
        collapsed ? "justify-center" : "text-left"
      }`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 shrink-0 text-white" />
      ) : (
        <Moon className="w-4 h-4 shrink-0" />
      )}
      {!collapsed && <span>{label}</span>}
    </button>
  );
}
