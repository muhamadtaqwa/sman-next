"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";

export function ThemeToggle({
  variant = "sidebar",
  collapsed = false,
}: {
  variant?: "sidebar" | "mobile-header" | "floating";
  collapsed?: boolean;
}) {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("sman:theme", next);
  };

  const isDark = mounted && theme === "dark";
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
        {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel}
      title={collapsed ? label : undefined}
      className={`w-full text-slate-600 text-xs font-medium hover:bg-brand/5 rounded-xl px-3 py-1 transition-colors flex items-center gap-3 ${
        collapsed ? "justify-center" : "text-left"
      }`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 shrink-0 text-amber-400" />
      ) : (
        <Moon className="w-4 h-4 shrink-0" />
      )}
      {!collapsed && <span>{label}</span>}
    </button>
  );
}
