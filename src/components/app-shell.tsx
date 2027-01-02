"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Toaster } from "react-hot-toast";
import {
  CalendarDays,
  ChartBar,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAppRouter } from "@/lib/api-client";
import { m } from "framer-motion";
import { PageTransition } from "@/components/motion";
import { PwaInstallBanner, PwaInstallSidebarButton } from "@/components/pwa-install-banner";
import { ThemeToggle } from "@/components/theme-toggle";

type ShellRole = "admin" | "guru" | "siswa";
type Item = { label: string; path: string; icon: LucideIcon; roles: ShellRole[] };

const menuUtama: Item[] = [
  { label: "Dashboard", path: "/", icon: Home, roles: ["admin", "guru", "siswa"] },
  { label: "QR Code", path: "/qr", icon: QrCode, roles: ["admin", "guru", "siswa"] },
  { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck, roles: ["admin", "guru", "siswa"] },
  { label: "Timeline", path: "/timeline", icon: CalendarDays, roles: ["admin", "guru", "siswa"] },
];

const menuData: Item[] = [
  { label: "Siswa", path: "/siswa", icon: GraduationCap, roles: ["admin"] },
  { label: "Guru", path: "/guru", icon: Users, roles: ["admin"] },
  { label: "Modul Ajar", path: "/rpp", icon: FileText, roles: ["admin", "guru"] },
];

const menuKeuangan: Item[] = [
  { label: "Pembayaran", path: "/pembayaran", icon: Wallet, roles: ["admin"] },
  { label: "Rekap", path: "/rekap", icon: ChartBar, roles: ["admin"] },
];

const menuLainnya: Item[] = [
  { label: "Profil", path: "/profil", icon: User, roles: ["admin", "guru", "siswa"] },
];

const bottomNavByRole: Record<ShellRole, (Omit<Item, "roles"> & { isCenter?: boolean })[]> = {
  admin: [
    { label: "Beranda", path: "/", icon: Home },
    { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck },
    { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
    { label: "Bayar", path: "/pembayaran", icon: Wallet },
    { label: "Rekap", path: "/rekap", icon: ChartBar },
  ],
  guru: [
    { label: "Beranda", path: "/", icon: Home },
    { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck },
    { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
    { label: "Modul", path: "/rpp", icon: FileText },
    { label: "Profil", path: "/profil", icon: User },
  ],
  siswa: [
    { label: "Beranda", path: "/", icon: Home },
    { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck },
    { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
    { label: "Timeline", path: "/timeline", icon: CalendarDays },
    { label: "Profil", path: "/profil", icon: User },
  ],
};

function NavProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [status, setStatus] = useState<"idle" | "loading" | "finishing">("idle");
  const [width, setWidth] = useState(0);
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(false);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    const start = () => {
      clearTimers();
      setStatus("loading");
      setWidth(22);
      timersRef.current.push(
        window.setTimeout(() => setWidth(58), 120),
        window.setTimeout(() => setWidth(84), 600),
        window.setTimeout(() => setStatus("idle"), 10_000),
      );
    };

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = (event.target as Element | null)?.closest?.("a");
      if (!target) return;
      if (target.target && target.target !== "_self") return;
      if (target.hasAttribute("download")) return;
      const href = target.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      try {
        const nextUrl = new URL(href, location.origin);
        if (nextUrl.origin !== location.origin) return;
        if (nextUrl.pathname === location.pathname && nextUrl.search === location.search) return;
        if (nextUrl.pathname.startsWith("/storage/")) return;
        start();
      } catch {
        // Ignore invalid URLs
      }
    };

    window.addEventListener("sman13:nav-start", start);
    document.addEventListener("click", handleClick, true);
    return () => {
      clearTimers();
      window.removeEventListener("sman13:nav-start", start);
      document.removeEventListener("click", handleClick, true);
    };
  }, []);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setStatus((current) => {
      if (current !== "loading") return current;
      clearTimers();
      setWidth(100);
      timersRef.current.push(
        window.setTimeout(() => {
          setStatus("idle");
          setWidth(0);
        }, 200),
      );
      return "finishing";
    });
  }, [routeKey]);

  if (status === "idle") return null;
  return (
    <div aria-hidden="true" className="fixed top-0 left-0 right-0 z-[60] h-[3px] pointer-events-none">
      <div
        className={`h-full bg-gradient-to-r from-fuchsia-400 via-brand-highlight to-brand shadow-[0_0_8px_rgba(147,51,234,0.75)] transition-all ease-out ${
          status === "finishing" ? "duration-150 opacity-0" : "duration-300 opacity-100"
        }`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

const sidebarListeners = new Set<() => void>();

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getSidebarCollapsedSnapshot() {
  return localStorage.getItem("sman:sidebarCollapsed") === "true";
}

function getServerSidebarCollapsedSnapshot() {
  return false;
}

export function AppShell({ role, children }: { role: ShellRole; children: ReactNode }) {
  const appRouter = useAppRouter();
  const currentPath = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarCollapsedSnapshot,
    getServerSidebarCollapsedSnapshot,
  );

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    localStorage.setItem("sman:sidebarCollapsed", String(next));
    for (const listener of sidebarListeners) listener();
  };

  const filterMenu = (menu: Item[]) => menu.filter((m) => m.roles.includes(role));
  const menuGroups = [
    { title: "Utama", items: filterMenu(menuUtama) },
    { title: "Data", items: filterMenu(menuData) },
    { title: "Keuangan", items: filterMenu(menuKeuangan) },
    { title: "Lainnya", items: filterMenu(menuLainnya) },
  ].filter((group) => group.items.length > 0);

  const bottomNav = bottomNavByRole[role] || [];
  const handleLogout = () => appRouter.post("/logout");
  const isActive = (path: string) => currentPath === path;
  const activeClass = "bg-brand/10 text-brand font-semibold";
  const inactiveClass = "text-slate-600 font-medium hover:bg-brand/5";

  return (
    <div className="min-h-screen bg-brand-canvas">
      <Suspense fallback={null}>
        <NavProgressBar />
      </Suspense>
      <Toaster position="top-right" />
      <PwaInstallBanner />

      {/* Header Mobile */}
      <header className="bg-gradient-to-r from-brand to-brand-highlight sticky top-0 z-30 shadow-lg md:hidden">
        <div className="flex flex-col items-center py-2 relative">
          <button
            onClick={() => setSidebarOpen(true)}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white"
            aria-label="Buka menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Image src="/images/icon.webp" alt="Logo" width={447} height={447} priority className="h-10 w-10 object-contain" />
          <span className="text-[11px] font-semibold text-white/90 mt-0.5 tracking-wide">
            SMAN 13 Semarang
          </span>
          <ThemeToggle variant="mobile-header" />
        </div>
      </header>

      {/* Sidebar Mobile */}
      <div className={`fixed inset-0 z-40 md:hidden transition-all duration-300 ${sidebarOpen ? "visible" : "invisible"}`}>
        <div
          className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => setSidebarOpen(false)}
        />
        <div
          className={`absolute left-0 top-0 bottom-0 w-64 bg-white shadow-xl rounded-r-2xl transition-transform duration-300 flex flex-col ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="p-4 flex items-center gap-3 shrink-0">
            <Image src="/images/icon.webp" alt="Logo" width={447} height={447} className="h-8 w-8 object-contain" />
            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-auto text-slate-400"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="p-1.5 flex-1 overflow-y-auto">
            {menuGroups.map((group, index) => (
              <div key={group.title}>
                <p className={`px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 ${index === 0 ? "mt-1" : "mt-2"}`}>
                  {group.title}
                </p>
                {group.items.map((m) => (
                  <Link
                    key={m.path}
                    href={m.path}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-1.5 rounded-xl text-sm transition-colors ${isActive(m.path) ? activeClass : inactiveClass}`}
                  >
                    <m.icon className="w-4 h-4 shrink-0" />
                    {m.label}
                  </Link>
                ))}
              </div>
            ))}
            <PwaInstallSidebarButton onAfterClick={() => setSidebarOpen(false)} />
            <ThemeToggle variant="sidebar" />
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-sm text-red-500 font-medium hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              Logout
            </button>
          </nav>
        </div>
      </div>

      {/* Sidebar Desktop */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:left-0 md:top-0 md:h-full md:bg-white md:shadow-xl dark:md:border-r dark:md:border-[#2e2849] z-20 transition-all duration-300 rounded-r-3xl ${sidebarCollapsed ? "w-20" : "w-60"}`}
      >
        <div className="px-4 py-5 flex items-center justify-center shrink-0">
          <Image src="/images/icon.webp" alt="Logo" width={447} height={447} priority className="h-7 w-7 object-contain" />
        </div>
        <button
          onClick={toggleSidebar}
          className="absolute -right-3 top-[22px] w-6 h-6 bg-white border border-slate-200 dark:border-[#2e2849] shadow-md rounded-full flex items-center justify-center text-xs text-slate-400 hover:text-brand transition-colors"
          aria-label="Toggle sidebar"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
        </button>
        <nav className="px-2 flex-1 space-y-0 overflow-y-auto">
          {menuGroups.map((group, index) => (
            <div key={group.title}>
              {!sidebarCollapsed && (
                <p className={`px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 ${index === 0 ? "mt-1" : "mt-2"}`}>
                  {group.title}
                </p>
              )}
              {group.items.map((m) => (
                <Link
                  key={m.path}
                  href={m.path}
                  className={`flex items-center gap-3 px-3 py-1.5 rounded-xl text-sm cursor-pointer transition-colors ${sidebarCollapsed ? "justify-center" : ""} ${isActive(m.path) ? activeClass : inactiveClass}`}
                  title={sidebarCollapsed ? m.label : ""}
                >
                  <m.icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && m.label}
                </Link>
              ))}
            </div>
          ))}
          <PwaInstallSidebarButton collapsed={sidebarCollapsed} />
          <ThemeToggle variant="sidebar" collapsed={sidebarCollapsed} />
          <button
            onClick={handleLogout}
            className={`w-full text-red-500 text-sm font-medium hover:bg-red-50 rounded-xl px-3 py-1.5 transition-colors ${sidebarCollapsed ? "justify-center flex" : "text-left flex items-center gap-3"}`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className={`pb-24 md:pb-6 transition-all duration-300 ${sidebarCollapsed ? "md:ml-20" : "md:ml-60"}`}>
        <div className="p-4 md:p-6">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      {/* Bottom Nav Mobile */}
      <nav className="fixed bottom-3 left-4 right-4 bg-white/90 backdrop-blur-xl rounded-full shadow-2xl border border-white/50 z-30 md:hidden">
        <div className="flex items-end justify-around px-2 py-1.5 relative">
          {bottomNav.map((b) =>
            b.isCenter ? (
              <Link key={b.path} href={b.path} className="flex flex-col items-center -mt-7 relative z-10">
                <m.div
                  whileTap={{ scale: 0.9 }}
                  className={`w-16 h-16 rounded-full flex items-center justify-center shadow-2xl border-4 border-white transition-all bg-gradient-to-r from-brand to-brand-highlight ${isActive(b.path) ? "scale-110" : ""}`}
                >
                  <b.icon className="w-6 h-6 text-white" />
                </m.div>
                <span className={`text-[10px] font-bold mt-0.5 ${isActive(b.path) ? "text-brand" : "text-slate-400"}`}>
                  {b.label}
                </span>
              </Link>
            ) : (
              <Link
                key={b.path}
                href={b.path}
                className={`flex flex-col items-center py-1.5 px-1 min-w-[52px] transition-all ${isActive(b.path) ? "text-brand scale-110" : "text-slate-400 hover:text-brand-highlight"}`}
              >
                <div className={`p-1.5 rounded-full transition-all ${isActive(b.path) ? "bg-brand/10" : ""}`}>
                  <b.icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold mt-0.5">{b.label}</span>
              </Link>
            ),
          )}
        </div>
      </nav>
    </div>
  );
}
