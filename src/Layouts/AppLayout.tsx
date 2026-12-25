import type { ReactNode } from "react";
import type { AuthProps } from "@/lib/screen-data";
import type { LucideIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { usePage, Link, router } from "@/lib/navigation";
import { Toaster } from "react-hot-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import {
    Home,
    QrCode,
    CalendarDays,
    GraduationCap,
    Users,
    Wallet,
    ChartBar,
    ClipboardCheck,
    User,
    LogOut,
    Menu,
    X,
    PanelLeftClose,
    PanelLeftOpen,
    FileText,
} from "lucide-react";

export default function AppLayout({ children }: { children: ReactNode }) {
    const { props: { auth }, url: currentPath } = usePage<AuthProps>();
    const user = auth.user;
    const profil = user.guru || user.siswa;
    const initial = profil?.nama_lengkap?.charAt(0) || "A";

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    useEffect(() => {
        setSidebarCollapsed(localStorage.getItem("sman:sidebarCollapsed") === "true");
    }, []);

    const toggleSidebar = () => {
        const newState = !sidebarCollapsed;
        setSidebarCollapsed(newState);
        localStorage.setItem("sman:sidebarCollapsed", String(newState));
    };

    type Item = { label: string; path: string; icon: LucideIcon; roles: string[] };

    const menuUtama = [
        {
            label: "Dashboard",
            path: "/",
            icon: Home,
            roles: ["admin", "guru", "siswa"],
        },
        {
            label: "QR Code",
            path: "/qr",
            icon: QrCode,
            roles: ["admin", "guru", "siswa"],
        },
        {
            label: "Timeline",
            path: "/timeline",
            icon: CalendarDays,
            roles: ["admin", "guru", "siswa"],
        },
        {
            label: "Presensi Siswa",
            path: "/presensi-siswa",
            icon: ClipboardCheck,
            roles: ["admin", "guru"],
        },
    ];

    const menuData = [
        {
            label: "Siswa",
            path: "/siswa",
            icon: GraduationCap,
            roles: ["admin"],
        },
        { label: "Guru", path: "/guru", icon: Users, roles: ["admin"] },
        {
            label: "Modul Ajar",
            path: "/rpp",
            icon: FileText,
            roles: ["admin", "guru"],
        },
    ];

    const menuKeuangan = [
        {
            label: "Pembayaran",
            path: "/pembayaran",
            icon: Wallet,
            roles: ["admin"],
        },
        { label: "Rekap", path: "/rekap", icon: ChartBar, roles: ["admin"] },
    ];

    const menuLainnya = [
        {
            label: "Profil",
            path: "/profil",
            icon: User,
            roles: ["admin", "guru", "siswa"],
        },
    ];

    const filterMenu = (menu: Item[]) =>
        menu.filter((m) => m.roles.includes(user.role));

    const menuGroups = [
        { title: "Utama", items: filterMenu(menuUtama) },
        { title: "Data", items: filterMenu(menuData) },
        { title: "Keuangan", items: filterMenu(menuKeuangan) },
        { title: "Lainnya", items: filterMenu(menuLainnya) },
    ].filter((group) => group.items.length > 0);

    const bottomNavByRole: Record<typeof user.role, (Omit<Item, "roles"> & { isCenter?: boolean })[]> = {
        admin: [
            { label: "Beranda", path: "/", icon: Home },
            { label: "Bayar", path: "/pembayaran", icon: Wallet },
            { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
            { label: "Rekap", path: "/rekap", icon: ChartBar },
            { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck },
        ],
        guru: [
            { label: "Beranda", path: "/", icon: Home },
            { label: "Timeline", path: "/timeline", icon: CalendarDays },
            { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
            { label: "Presensi", path: "/presensi-siswa", icon: ClipboardCheck },
            { label: "Profil", path: "/profil", icon: User },
        ],
        siswa: [
            { label: "Beranda", path: "/", icon: Home },
            { label: "Timeline", path: "/timeline", icon: CalendarDays },
            { label: "QR", path: "/qr", icon: QrCode, isCenter: true },
            {
                label: "Presensi",
                path: "/presensi-siswa",
                icon: ClipboardCheck,
            },
            { label: "Profil", path: "/profil", icon: User },
        ],
    };

    const bottomNav = bottomNavByRole[user.role] || [];
    const handleLogout = () => {
        router.post("/logout");
    };
    const isActive = (path: string) => currentPath === path;
    const activeClass = "bg-brand/10 text-brand font-semibold";
    const inactiveClass = "text-slate-600 font-medium hover:bg-brand/5";

    return (
        <div className="min-h-screen bg-brand-canvas">
            <Toaster position="top-right" />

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
                    <img
                        src="/images/icon.webp"
                        alt="Logo"
                        className="h-10 w-auto"
                    />
                    <span className="text-[11px] font-semibold text-white/90 mt-0.5 tracking-wide">
                        SMAN 13 Semarang
                    </span>
                    <ThemeToggle variant="mobile-header" />
                </div>
            </header>

            {/* Sidebar Mobile */}
            <div
                className={`fixed inset-0 z-40 md:hidden transition-all duration-300 ${sidebarOpen ? "visible" : "invisible"}`}
            >
                <div
                    className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                    onClick={() => setSidebarOpen(false)}
                ></div>
                <div
                    className={`absolute left-0 top-0 bottom-0 w-64 bg-white shadow-xl rounded-r-2xl transition-transform duration-300 flex flex-col ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
                >
                    <div className="p-4 flex items-center gap-3 shrink-0">
                        <img
                            src="/images/icon.webp"
                            alt="Logo"
                            className="h-8 w-auto"
                        />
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
                    <img
                        src="/images/icon.webp"
                        alt="Logo"
                        className="h-7 w-auto"
                    />
                </div>
                <button
                    onClick={toggleSidebar}
                    className="absolute -right-3 top-[22px] w-6 h-6 bg-white border border-slate-200 dark:border-[#2e2849] shadow-md rounded-full flex items-center justify-center text-xs text-slate-400 hover:text-brand transition-colors"
                    aria-label="Toggle sidebar"
                >
                    {sidebarCollapsed ? (
                        <PanelLeftOpen className="w-3.5 h-3.5" />
                    ) : (
                        <PanelLeftClose className="w-3.5 h-3.5" />
                    )}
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
            <main
                className={`pb-24 md:pb-6 transition-all duration-300 ${sidebarCollapsed ? "md:ml-20" : "md:ml-60"}`}
            >
                <div className="p-4 md:p-6">{children}</div>
            </main>

            {/* Bottom Nav Mobile */}
            <nav className="fixed bottom-3 left-4 right-4 bg-white/90 backdrop-blur-xl rounded-full shadow-2xl border border-white/50 z-30 md:hidden">
                <div className="flex items-end justify-around px-2 py-1.5 relative">
                    {bottomNav.map((b) =>
                        b.isCenter ? (
                            <Link
                                key={b.path}
                                href={b.path}
                                className="flex flex-col items-center -mt-7 relative z-10"
                            >
                                <div
                                    className={`w-16 h-16 rounded-full flex items-center justify-center shadow-2xl border-4 border-white transition-all bg-gradient-to-r from-brand to-brand-highlight ${isActive(b.path) ? "scale-110" : ""}`}
                                >
                                    <b.icon className="w-6 h-6 text-white" />
                                </div>
                                <span
                                    className={`text-[10px] font-bold mt-0.5 ${isActive(b.path) ? "text-brand" : "text-slate-400"}`}
                                >
                                    {b.label}
                                </span>
                            </Link>
                        ) : (
                            <Link
                                key={b.path}
                                href={b.path}
                                className={`flex flex-col items-center py-1.5 px-1 min-w-[52px] transition-all ${isActive(b.path) ? "text-brand scale-110" : "text-slate-400 hover:text-brand-highlight"}`}
                            >
                                <div
                                    className={`p-1.5 rounded-full transition-all ${isActive(b.path) ? "bg-brand/10" : ""}`}
                                >
                                    <b.icon className="w-5 h-5" />
                                </div>
                                <span className="text-[10px] font-bold mt-0.5">
                                    {b.label}
                                </span>
                            </Link>
                        ),
                    )}
                </div>
            </nav>
        </div>
    );
}

