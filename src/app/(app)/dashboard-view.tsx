"use client";

import type { DashboardProps, AuthProps } from "@/lib/screen-data";
import { useState, useEffect } from "react";
import Link from "next/link";
import { FadeUp } from "@/components/motion";
import { useAppRouter } from "@/lib/api-client";
import { orderedActivities } from "@/lib/attendance-activities";
import {
    BarChart,
    Bar,
    XAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts";

const HIJRI_MONTHS = [
    "Muharram",
    "Safar",
    "Rabiul Awal",
    "Rabiul Akhir",
    "Jumadil Awal",
    "Jumadil Akhir",
    "Rajab",
    "Syaban",
    "Ramadhan",
    "Syawal",
    "Dzulqadah",
    "Dzulhijjah",
];

function formatHijri(date: Date) {
    try {
        // Pakai formatToParts dengan angka (numeric) agar kebal bug ICU Android (mis. "Juli SM")
        const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            day: "numeric",
            month: "numeric",
            year: "numeric",
            timeZone: "Asia/Jakarta",
        }).formatToParts(date);
        const day = parts.find((p) => p.type === "day")?.value;
        const monthNum = Number(parts.find((p) => p.type === "month")?.value);
        const year = parts.find((p) => p.type === "year")?.value;
        const monthName = HIJRI_MONTHS[monthNum - 1];
        if (!day || !monthName || !year) return "";
        return `${day} ${monthName} ${year} H`;
    } catch {
        return "";
    }
}

function LiveClock() {
    const [time, setTime] = useState<Date | null>(null);
    useEffect(() => {
        const init = setTimeout(() => setTime(new Date()), 0);
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => {
            clearTimeout(init);
            clearInterval(timer);
        };
    }, []);
    if (!time) {
        return (
            <>
                <p className="text-xs text-white/90">--:--:-- WIB</p>
                <p className="text-xs text-white/90">&nbsp;</p>
                <p className="text-xs text-white/90">&nbsp;</p>
            </>
        );
    }
    const hijri = formatHijri(time);
    return (
        <>
            <p className="text-xs text-white/90">
                {time.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                    timeZone: "Asia/Jakarta",
                })}{" "}
                WIB
            </p>
            <p className="text-xs text-white/90">
                {time.toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "Asia/Jakarta",
                })}
            </p>
            {hijri && <p className="text-xs text-white/90">{hijri}</p>}
        </>
    );
}

export default function DashboardView({
    auth,
    serverDate,
    stats,
    filter,
    daftarKelas = [],
    rekapKegiatanHariIni = [],
    rekapKelasHariIni = [],
    aktivitas,
    presensiSiswa,
    presensiSiswaTerlambat = [],
    ringkasanSiswa,
    grafikPresensi,
    grafikPresensiSiswaUser,
    grafikSiswaAdmin,
}: DashboardProps & AuthProps) {
    const router = useAppRouter();
    const user = auth.user;
    const kegiatanOptions = orderedActivities();
    const [tingkatTab, setTingkatTab] = useState<"Semua" | "X" | "XI" | "XII">("Semua");
    const [sortLowest, setSortLowest] = useState(true);

    const nama =
        user.role === "admin"
            ? "Admin Sekolah"
            : user.siswa?.nama_lengkap || user.guru?.nama_lengkap || "User";

    const updateFilter = (next: { kegiatan?: string; kelas?: string }) => {
        router.get(
            "/",
            {
                kegiatan: next.kegiatan ?? filter.kegiatan,
                kelas: next.kelas ?? filter.kelas,
            },
            { preserveScroll: true, replace: true },
        );
    };

    const pctColor = (pct: number) =>
        pct >= 85
            ? { bar: "bg-emerald-500", text: "text-emerald-600", badge: "bg-emerald-50 text-emerald-700" }
            : pct >= 60
              ? { bar: "bg-amber-400", text: "text-amber-600", badge: "bg-amber-50 text-amber-700" }
              : { bar: "bg-red-500", text: "text-red-500", badge: "bg-red-50 text-red-600" };

    const visibleClasses = rekapKelasHariIni
        .filter((row) => {
            if (filter.kelas === "X" || filter.kelas === "XI" || filter.kelas === "XII") {
                return row.tingkat === filter.kelas;
            }
            if (filter.kelas) return row.kelas === filter.kelas;
            if (tingkatTab !== "Semua") return row.tingkat === tingkatTab;
            return true;
        })
        .slice()
        .sort((a, b) => (sortLowest ? a.persen - b.persen : 0));

    const renderStaffRecap = (chartData: DashboardProps["grafikSiswaAdmin"]) => (
        <>
            {/* 8 Kartu Statistik Utama */}
            <FadeUp delay={0.05} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Total Siswa</p>
                    <p className="mt-1 text-lg font-bold text-brand">
                        {stats?.totalSiswa || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Total Kelas</p>
                    <p className="mt-1 text-lg font-bold text-brand">
                        {stats?.totalKelas || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Hadir Hari Ini</p>
                    <div className="mt-1 flex items-baseline gap-1.5">
                        <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                            {stats?.hadirHariIni || 0}
                        </p>
                        <span className="text-[11px] font-semibold text-emerald-600/80 dark:text-emerald-400/80">
                            ({stats?.persenHadirHariIni || 0}%)
                        </span>
                    </div>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Terlambat Hari Ini</p>
                    <p className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400">
                        {stats?.terlambatHariIni || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">User Aktif</p>
                    <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {stats?.userAktif || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Total User</p>
                    <p className="mt-1 text-lg font-bold text-brand">
                        {stats?.totalUser || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Kunjungan Hari Ini</p>
                    <p className="mt-1 text-lg font-bold text-brand">
                        {stats?.kunjunganHariIni || 0}
                    </p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-slate-400">Total Kunjungan</p>
                    <p className="mt-1 text-lg font-bold text-brand">
                        {stats?.totalKunjungan || 0}
                    </p>
                </div>
            </FadeUp>

            {/* Rekap Kegiatan & Grafik Mingguan — Kanan-Kiri di Desktop */}
            <FadeUp delay={0.1} className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {/* Grid 8 Kegiatan Hari Ini */}
                <div className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-sm font-bold text-slate-700">
                            Rekap Kegiatan Hari Ini
                        </h2>
                        <Link
                            href={`/presensi-siswa?kegiatan=${filter.kegiatan}${filter.kelas ? `&kelas=${encodeURIComponent(filter.kelas)}` : ""}`}
                            className="text-[11px] font-semibold text-brand hover:underline"
                        >
                            Detail
                        </Link>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 flex-1">
                        {rekapKegiatanHariIni.map((item) => {
                        const isSelected = filter.kegiatan === item.code;
                        const color = pctColor(item.persen);
                        return (
                            <button
                                key={item.code}
                                type="button"
                                onClick={() => updateFilter({ kegiatan: item.code })}
                                className={`text-left rounded-2xl border px-3 py-2 transition hover:shadow-sm ${
                                    isSelected
                                        ? "border-brand bg-violet-50/70 ring-1 ring-brand/30"
                                        : "border-slate-100 bg-slate-50/60 hover:border-violet-200"
                                } ${!item.activeToday && item.hadir === 0 ? "opacity-60" : ""}`}
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <p className="text-[11px] font-semibold text-slate-700 truncate">
                                        {item.label}
                                    </p>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${color.badge}`}>
                                        {item.persen}%
                                    </span>
                                </div>
                                <p className="mt-1 text-xs font-bold text-slate-800 tabular-nums">
                                    {item.hadir}
                                    <span className="font-normal text-slate-400">
                                        {" "}/ {item.target}
                                    </span>
                                </p>
                                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all ${color.bar}`}
                                        style={{ width: `${Math.min(100, item.persen)}%` }}
                                    />
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

                {/* Filter Bar + Grafik Mingguan */}
                <div className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm flex flex-col">
                    <div className="flex flex-col gap-2 mb-3">
                        <h2 className="text-sm font-bold text-slate-700">
                            Grafik {filter.kegiatanLabel} Minggu Ini
                            {filter.kelas ? ` • ${filter.kelas === "X" || filter.kelas === "XI" || filter.kelas === "XII" ? `Kelas ${filter.kelas}` : filter.kelas}` : ""}
                        </h2>
                        <div className="grid grid-cols-2 gap-2 w-full">
                            <select
                                aria-label="Filter kegiatan grafik"
                                value={filter.kegiatan}
                                onChange={(e) => updateFilter({ kegiatan: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-brand"
                            >
                                {rekapKegiatanHariIni.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                            <select
                                aria-label="Filter kelas grafik"
                                value={filter.kelas}
                                onChange={(e) => updateFilter({ kelas: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-brand"
                            >
                                <option value="">Semua Kelas</option>
                                <option value="X">Semua Kelas X</option>
                                <option value="XI">Semua Kelas XI</option>
                                <option value="XII">Semua Kelas XII</option>
                                {daftarKelas.map((k) => (
                                    <option key={k} value={k}>
                                        {k}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="flex-1 min-h-[240px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                <XAxis dataKey="hari" tick={{ fontSize: 11 }} tickFormatter={(h) => String(h).slice(0, 3)} />
                                <Tooltip />
                                <Legend
                                    wrapperStyle={{ fontSize: "11px" }}
                                    iconSize={9}
                                    formatter={(value) => (
                                        <span style={{ fontSize: "11px", lineHeight: 1 }}>
                                            {value}
                                        </span>
                                    )}
                                />
                                <Bar dataKey="hadir" name="Hadir" fill="#10b981" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="tidak" name="Belum" fill="#ef4444" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </FadeUp>

            {/* Rekap Per Kelas Hari Ini */}
            <FadeUp delay={0.15} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm">
                <div className="flex flex-col gap-2 mb-3">
                    <h2 className="text-sm font-bold text-slate-700">
                        Rekap Per Kelas — {filter.kegiatanLabel}
                    </h2>
                    <div className="flex items-center justify-between gap-2 w-full flex-wrap">
                        {!filter.kelas && (
                            <div className="flex bg-slate-100 rounded-full p-0.5 text-[11px]">
                                {(["Semua", "X", "XI", "XII"] as const).map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setTingkatTab(t)}
                                        className={`px-2.5 py-1 rounded-full font-semibold transition ${
                                            tingkatTab === t
                                                ? "bg-brand text-white shadow-sm"
                                                : "text-slate-500 hover:text-slate-700"
                                        }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setSortLowest((v) => !v)}
                            className="ml-auto rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-violet-300"
                        >
                            {sortLowest ? "Urut: % Terendah" : "Urut: Nama Kelas"}
                        </button>
                    </div>
                </div>

                {visibleClasses.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-6">
                        Belum ada data kelas
                    </p>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {visibleClasses.map((row) => {
                            const color = pctColor(row.persen);
                            return (
                                <Link
                                    key={row.kelas}
                                    href={`/presensi-siswa?kegiatan=${filter.kegiatan}&kelas=${encodeURIComponent(row.kelas)}`}
                                    className="rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-violet-50/50 hover:border-violet-200 px-3.5 py-2 transition"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-800">
                                            {row.kelas}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {filter.hasLate && row.terlambat > 0 && (
                                                <span className="text-[10px] font-semibold bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded-full">
                                                    {row.terlambat} telat
                                                </span>
                                            )}
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${color.badge}`}>
                                                {row.persen}%
                                            </span>
                                        </div>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-2">
                                        <div className="h-1.5 flex-1 rounded-full bg-slate-200/80 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full ${color.bar}`}
                                                style={{ width: `${Math.min(100, row.persen)}%` }}
                                            />
                                        </div>
                                        <span className="text-[10px] font-medium text-slate-500 tabular-nums shrink-0">
                                            {row.hadir}/{row.total}
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </FadeUp>

            {/* Aktivitas Terbaru */}
            <FadeUp delay={0.2} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-700 mb-2">
                    Aktivitas Terbaru
                </h2>
                <div className="space-y-2">
                    {(!aktivitas || aktivitas.length === 0) && (
                        <p className="text-xs text-slate-400">
                            Belum ada aktivitas
                        </p>
                    )}
                    {aktivitas &&
                        aktivitas.map((item, i) => (
                            <div
                                key={i}
                                className="flex items-center justify-between text-xs text-slate-600"
                            >
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-brand shrink-0"></div>
                                    {item.teks}
                                </div>
                                <span className="text-slate-400 text-[10px] shrink-0 ml-2">
                                    {item.waktu}
                                </span>
                            </div>
                        ))}
                </div>
            </FadeUp>
        </>
    );

    return (
        <>
            <div className="space-y-4">
                {/* Header */}
                <div className="rounded-2xl bg-gradient-to-r from-brand to-brand-highlight px-4 py-3 text-white shadow-lg">
                    <h1 className="text-lg font-bold">
                        Halo, {nama}
                    </h1>
                    <p className="text-xs text-white/90 mt-0.5">
                        Selamat datang di SMAN 13 Semarang
                    </p>
                    <p className="text-xs text-white/80 mt-0.5 capitalize">
                        {user.role}
                    </p>
                    <div className="mt-3 pt-3 border-t border-white/20 space-y-0.5">
                        <LiveClock />
                    </div>
                </div>

                {/* ========== ADMIN & GURU ========== */}
                {user.role === "admin" && renderStaffRecap(grafikSiswaAdmin)}
                {user.role === "guru" && renderStaffRecap(grafikPresensi)}

                {/* ========== SISWA ========== */}
                {user.role === "siswa" && (
                    <>
                        <FadeUp delay={0.05} className="grid grid-cols-2 gap-2">
                            <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                                <p className="text-[11px] text-slate-400">
                                    NIS
                                </p>
                                <p className="mt-1 text-lg font-bold text-brand">
                                    {user.siswa?.nis}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-violet-100 bg-white px-3 py-2 shadow-sm">
                                <p className="text-[11px] text-slate-400">
                                    Status
                                </p>
                                <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                                    {user.siswa?.status
                                        ?.charAt(0)
                                        .toUpperCase() +
                                        user.siswa?.status?.slice(1)}
                                </p>
                            </div>
                        </FadeUp>

                        <FadeUp delay={0.08} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm">
                            <label
                                htmlFor="filter-kegiatan-siswa"
                                className="block text-[11px] font-semibold text-slate-500 mb-1.5"
                            >
                                Filter Kegiatan
                            </label>
                            <select
                                id="filter-kegiatan-siswa"
                                value={filter.kegiatan}
                                onChange={(e) => updateFilter({ kegiatan: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-brand"
                            >
                                {kegiatanOptions.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </FadeUp>

                        <FadeUp delay={0.12} className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                            <div className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm flex flex-col">
                                <div className="flex items-center justify-between gap-2 mb-3">
                                    <h2 className="text-sm font-bold text-slate-700">
                                        {filter.kegiatanLabel} Bulan Ini
                                    </h2>
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold tabular-nums shrink-0">
                                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:text-emerald-400">
                                            {ringkasanSiswa?.hadirBulanIni ?? 0} hadir
                                        </span>
                                        {filter.hasLate && (ringkasanSiswa?.terlambatBulanIni ?? 0) > 0 && (
                                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700 dark:text-amber-400">
                                                {ringkasanSiswa.terlambatBulanIni} telat
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <CalendarPresensi
                                    data={presensiSiswa || []}
                                    lateDates={presensiSiswaTerlambat}
                                    showLate={filter.hasLate}
                                    serverDate={serverDate}
                                />
                            </div>

                            <div className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm flex flex-col">
                                <h2 className="text-sm font-bold text-slate-700 mb-2">
                                    Grafik {filter.kegiatanLabel} Minggu Ini
                                </h2>
                                <div className="flex-1 min-h-[240px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={grafikPresensiSiswaUser}>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke="#e2e8f0"
                                            />
                                            <XAxis
                                                dataKey="hari"
                                                tick={{ fontSize: 11 }}
                                                tickFormatter={(h) => String(h).slice(0, 3)}
                                            />
                                            <Tooltip />
                                            <Legend
                                                wrapperStyle={{ fontSize: "11px" }}
                                                iconSize={9}
                                                formatter={(value) => (
                                                    <span style={{ fontSize: "11px", lineHeight: 1 }}>
                                                        {value}
                                                    </span>
                                                )}
                                            />
                                            <Bar
                                                dataKey="hadir"
                                                name="Hadir"
                                                fill="#10b981"
                                                radius={[4, 4, 0, 0]}
                                            />
                                            <Bar
                                                dataKey="tidak"
                                                name="Belum"
                                                fill="#ef4444"
                                                radius={[4, 4, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </FadeUp>
                    </>
                )}
            </div>
        </>
    );
}

function CalendarPresensi({
    data,
    lateDates = [],
    showLate = false,
    serverDate,
}: {
    data: string[];
    lateDates?: string[];
    showLate?: boolean;
    serverDate: string;
}) {
    const [yearStr, monthStr, dayStr] = serverDate.split("-");
    const tahun = Number(yearStr);
    const bulan = Number(monthStr) - 1;
    const todayDate = Number(dayStr);

    const firstDay = new Date(Date.UTC(tahun, bulan, 1));
    const lastDay = new Date(Date.UTC(tahun, bulan + 1, 0));
    const totalDays = lastDay.getUTCDate();
    const startOffset = firstDay.getUTCDay();

    const days = [];
    for (let i = 0; i < startOffset; i++) {
        days.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
        days.push(d);
    }

    const namaBulan = firstDay.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
    const namaHari = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

    return (
        <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">
                {namaBulan}
            </p>
            <div className="grid grid-cols-7 gap-1 mb-1">
                {namaHari.map((h) => (
                    <div
                        key={h}
                        className="text-center text-[10px] text-slate-400 font-medium"
                    >
                        {h}
                    </div>
                ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
                {days.map((day, i) => {
                    if (!day) return <div key={i}></div>;
                    const tglStr = `${tahun}-${String(bulan + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const terlambat = showLate && lateDates.includes(tglStr);
                    const hadir = data.includes(tglStr);
                    const isFuture = day > todayDate;
                    return (
                        <div
                            key={i}
                            className={`h-9 rounded-lg flex items-center justify-center text-xs font-medium ${
                                terlambat
                                    ? "bg-amber-500 text-white"
                                    : hadir
                                      ? "bg-emerald-500 text-white"
                                      : isFuture
                                        ? "bg-white text-slate-300"
                                        : "bg-slate-100 text-slate-400"
                            }`}
                        >
                            {day}
                        </div>
                    );
                })}
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Hadir
                </span>
                {showLate && (
                    <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                        Terlambat
                    </span>
                )}
                <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-200" />
                    Belum
                </span>
            </div>
        </div>
    );
}

