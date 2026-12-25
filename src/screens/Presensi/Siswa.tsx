import type { ChangeEvent } from "react";
import type { StudentAttendanceProps, AuthProps } from "@/lib/screen-data";
import { useEffect, useState } from "react";
import { usePage, router } from "@/lib/navigation";
import toast from "react-hot-toast";
import AppLayout from "@/Layouts/AppLayout";
import { getActivity, orderedActivities } from "@/lib/attendance-activities";

export default function Siswa() {
    const {
        auth,
        tanggal,
        mode,
        kegiatan,
        kelas,
        kelasList = [],
        hadir,
        tidakHadir,
        rekap,
        bulan,
        tahun,
    } = usePage<StudentAttendanceProps & AuthProps>().props;
    const isAdmin = auth.user.role === "admin";
    const isSiswa = auth.user.role === "siswa";
    const [selectedDate, setSelectedDate] = useState(tanggal);
    const [activeMode, setActiveMode] = useState(mode || "harian");
    const [selectedKegiatan, setSelectedKegiatan] = useState(kegiatan || "kehadiran");
    const [selectedKelas, setSelectedKelas] = useState(kelas || "");
    const [activeTab, setActiveTab] = useState("hadir");
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState<"" | "tepat_waktu" | "terlambat">("");

    useEffect(() => {
        setSelectedDate(tanggal);
    }, [tanggal]);

    useEffect(() => {
        setActiveMode(mode || "harian");
    }, [mode]);

    useEffect(() => {
        setSelectedKegiatan(kegiatan || "kehadiran");
    }, [kegiatan]);

    useEffect(() => {
        setSelectedKelas(kelas || "");
    }, [kelas]);

    const kegiatanList = orderedActivities();
    const isKehadiran = selectedKegiatan === "kehadiran";
    const currentKegiatanLabel = getActivity(selectedKegiatan).label;
    const queryLower = searchText.trim().toLowerCase();
    const matchesSearch = (nama: string, nis: string) =>
        !queryLower || nama.toLowerCase().includes(queryLower) || nis.toLowerCase().includes(queryLower);

    const filteredHadir = hadir.filter((p) => {
        if (!matchesSearch(p.nama, p.nis)) return false;
        if (isKehadiran && statusFilter && p.status !== statusFilter) return false;
        return true;
    });
    const filteredTidakHadir = tidakHadir.filter((p) => matchesSearch(p.nama, p.nis));
    const filteredRekap = rekap.filter((r) => {
        if (!matchesSearch(r.nama, r.nis)) return false;
        if (isKehadiran && statusFilter === "terlambat" && (r.total_terlambat || 0) === 0) return false;
        return true;
    });

    const handleKegiatanChange = (e: ChangeEvent<HTMLSelectElement>) => {
        const nextKegiatan = e.target.value;
        setSelectedKegiatan(nextKegiatan);
        if (nextKegiatan !== "kehadiran") setStatusFilter("");
        router.get(
            "/presensi-siswa",
            { tanggal: selectedDate, mode: activeMode, bulan, tahun, kegiatan: nextKegiatan, kelas: selectedKelas },
            { preserveState: true },
        );
    };

    const handleKelasChange = (e: ChangeEvent<HTMLSelectElement>) => {
        const nextKelas = e.target.value;
        setSelectedKelas(nextKelas);
        router.get(
            "/presensi-siswa",
            { tanggal: selectedDate, mode: activeMode, bulan, tahun, kegiatan: selectedKegiatan, kelas: nextKelas },
            { preserveState: true },
        );
    };

    const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => {
        setSelectedDate(e.target.value);
        router.get(
            "/presensi-siswa",
            { tanggal: e.target.value, mode: activeMode, kegiatan: selectedKegiatan, kelas: selectedKelas },
            { preserveState: true },
        );
    };

    const handleModeChange = (m: string) => {
        setActiveMode(m);
        router.get(
            "/presensi-siswa",
            { mode: m, tanggal: selectedDate, bulan, tahun, kegiatan: selectedKegiatan, kelas: selectedKelas },
            { preserveState: true },
        );
    };

    const handleBulanChange = (e: ChangeEvent<HTMLSelectElement>) => {
        router.get(
            "/presensi-siswa",
            { mode: "bulanan", bulan: e.target.value, tahun, kegiatan: selectedKegiatan, kelas: selectedKelas },
            { preserveState: true },
        );
    };

    const handleTahunChange = (e: ChangeEvent<HTMLSelectElement>) => {
        router.get(
            "/presensi-siswa",
            { mode: "bulanan", bulan, tahun: e.target.value, kegiatan: selectedKegiatan, kelas: selectedKelas },
            { preserveState: true },
        );
    };

    const handleBatalkan = (id: string) => {
        if (!confirm("Batalkan presensi ini?")) return;
        router.delete(`/presensi-siswa/${id}`, {
            onSuccess: () => toast.success("Presensi dibatalkan."),
            onError: () => toast.error("Gagal membatalkan."),
        });
    };

    const formatJam = (jam: string | null) => jam?.slice(0, 5);

    const formatTgl = (tgl: string | null | undefined) => {
        if (!tgl) return "-";
        const parsed = new Date(tgl.includes("T") ? tgl : tgl + "T12:00:00Z");
        if (Number.isNaN(parsed.getTime())) return "-";
        return parsed.toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Jakarta",
        });
    };

    return (
        <AppLayout>
            <div>
                <h2 className="text-lg font-bold text-slate-800 mb-4">
                    Presensi Siswa
                </h2>

                {/* Tab Mode */}
                <div className="grid grid-cols-3 gap-2 mb-3">
                    {["harian", "mingguan", "bulanan"].map((m) => (
                        <button
                            key={m}
                            onClick={() => handleModeChange(m)}
                            className={`py-2 rounded-full text-xs font-semibold transition ${activeMode === m ? "bg-gradient-to-r from-brand to-brand-highlight text-white shadow-lg" : "bg-white text-slate-500"}`}
                        >
                            {m.charAt(0).toUpperCase() + m.slice(1)}
                        </button>
                    ))}
                </div>

                {/* Filter Kegiatan & Kelas */}
                <div className={`grid gap-2 mb-3 ${isSiswa ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
                    <select
                        value={selectedKegiatan}
                        onChange={handleKegiatanChange}
                        aria-label="Filter kegiatan presensi"
                        className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                    >
                        {kegiatanList.map((item) => (
                            <option key={item.code} value={item.code}>
                                {item.label} ({item.start}–{item.end}
                                {item.fridayOnly ? ", Jumat" : ""})
                            </option>
                        ))}
                    </select>
                    {!isSiswa && (
                        <select
                            value={selectedKelas}
                            onChange={handleKelasChange}
                            aria-label="Filter kelas"
                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                        >
                            <option value="">Semua Kelas</option>
                            <option value="X">Semua Kelas X</option>
                            <option value="XI">Semua Kelas XI</option>
                            <option value="XII">Semua Kelas XII</option>
                            {kelasList.map((k) => (
                                <option key={k} value={k}>
                                    {k}
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                {/* Pencarian & Filter Status */}
                {!isSiswa && (
                    <div className={`grid gap-2 mb-3 ${isKehadiran ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"}`}>
                        <input
                            type="text"
                            placeholder="Cari nama atau NISN..."
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            className={`border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand focus:ring-2 focus:ring-violet-100 ${isKehadiran ? "sm:col-span-2" : ""}`}
                        />
                        {isKehadiran && (
                            <select
                                aria-label="Filter status kehadiran"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as "" | "tepat_waktu" | "terlambat")}
                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                            >
                                <option value="">Semua Status</option>
                                <option value="tepat_waktu">Tepat Waktu</option>
                                <option value="terlambat">Terlambat</option>
                            </select>
                        )}
                    </div>
                )}

                {/* Tanggal - hanya harian */}
                {activeMode === "harian" && (
                    <div className="mb-3">
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={handleDateChange}
                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                        />
                    </div>
                )}

                {/* HARIAN */}
                {activeMode === "harian" && (
                    <>
                        {/* Sub Tab Hadir / Tidak */}
                        <div className="grid grid-cols-2 gap-2 mb-3">
                            <button
                                onClick={() => setActiveTab("hadir")}
                                className={`py-2 rounded-full text-xs font-semibold transition ${activeTab === "hadir" ? "bg-emerald-500 text-white" : "bg-white text-slate-500"}`}
                            >
                                Hadir ({filteredHadir.length})
                            </button>
                            <button
                                onClick={() => setActiveTab("tidak")}
                                className={`py-2 rounded-full text-xs font-semibold transition ${activeTab === "tidak" ? "bg-red-500 text-white" : "bg-white text-slate-500"}`}
                            >
                                Tidak Hadir ({filteredTidakHadir.length})
                            </button>
                        </div>

                        <p className="text-sm text-slate-500 mb-3">
                            {formatTgl(selectedDate)}
                        </p>

                        {activeTab === "hadir" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {filteredHadir.length === 0 && (
                                    <p className="text-center text-slate-400 py-10 md:col-span-2">
                                        {hadir.length === 0 ? "Belum ada siswa hadir" : "Tidak ada siswa sesuai filter"}
                                    </p>
                                )}
                                {filteredHadir.map((p) => (
                                    <div
                                        key={p.id}
                                        className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm"
                                    >
                                        <div className="flex items-center justify-between mb-2 gap-2">
                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                                <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0">
                                                    {p.nama?.charAt(0)}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-semibold text-sm text-slate-800 truncate" title={p.nama}>
                                                        {p.nama}
                                                    </p>
                                                    <p className="text-xs text-slate-400 truncate">
                                                        {p.nis}
                                                        {!selectedKelas && p.kelas ? ` • ${p.kelas}` : ""}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                {isKehadiran && p.status === "terlambat" && (
                                                    <span className="text-[10px] bg-red-50 text-red-500 px-2 py-0.5 rounded-full shrink-0">
                                                        Terlambat
                                                    </span>
                                                )}
                                                {isAdmin && (
                                                    <button
                                                        onClick={() =>
                                                            handleBatalkan(p.id)
                                                        }
                                                        className="text-[11px] bg-red-50 text-red-500 hover:bg-red-500 hover:text-white border border-red-200 px-3 py-1 rounded-full font-semibold transition-all shrink-0"
                                                    >
                                                        Batal
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs text-slate-500">
                                                    Kegiatan
                                                </span>
                                                <span className="text-xs font-semibold text-brand">
                                                    {currentKegiatanLabel}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs text-slate-500">
                                                    Jam Presensi
                                                </span>
                                                <span className="text-sm font-medium text-slate-700">
                                                    {formatJam(p.jam_masuk)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === "tidak" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {filteredTidakHadir.length === 0 && (
                                    <p className="text-center text-slate-400 py-10 md:col-span-2">
                                        {tidakHadir.length === 0 ? "Semua siswa hadir" : "Tidak ada siswa sesuai filter"}
                                    </p>
                                )}
                                {filteredTidakHadir.map((p) => (
                                    <div
                                        key={p.nis}
                                        className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0">
                                                {p.nama?.charAt(0)}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold text-sm text-slate-800 truncate" title={p.nama}>
                                                    {p.nama}
                                                </p>
                                                <p className="text-xs text-slate-400 truncate">
                                                    {p.nis}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {/* MINGGUAN */}
                {activeMode === "mingguan" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <p className="text-sm text-slate-500 mb-3">
                            Minggu ini
                        </p>
                        {filteredRekap.length === 0 && (
                            <p className="text-center text-slate-400 py-10 md:col-span-2">
                                {rekap.length === 0 ? "Belum ada data" : "Tidak ada siswa sesuai filter"}
                            </p>
                        )}
                        {filteredRekap.map((r) => (
                            <div
                                key={r.nis}
                                className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <div className="w-8 h-8 bg-brand rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0">
                                            {r.nama?.charAt(0)}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold text-sm text-slate-800 truncate" title={r.nama}>
                                                {r.nama}
                                            </p>
                                            <p className="text-xs text-slate-400 truncate">
                                                {r.nis}
                                                {!selectedKelas && r.kelas ? ` • ${r.kelas}` : ""}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3 text-center shrink-0">
                                        <div>
                                            <p className="text-sm font-bold text-emerald-600">
                                                {r.total_hadir}
                                            </p>
                                            <p className="text-[10px] text-slate-400">
                                                Hadir
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-red-500">
                                                {r.total_tidak}
                                            </p>
                                            <p className="text-[10px] text-slate-400">
                                                Tidak
                                            </p>
                                        </div>
                                        {isKehadiran && (
                                            <div>
                                                <p className="text-sm font-bold text-amber-500">
                                                    {r.total_terlambat || 0}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                    Terlambat
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* BULANAN */}
                {activeMode === "bulanan" && (
                    <>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            <select
                                value={bulan}
                                onChange={handleBulanChange}
                                className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                            >
                                {Array.from(
                                    { length: 12 },
                                    (_, i) => i + 1,
                                ).map((b) => (
                                    <option key={b} value={b}>
                                        {new Date(
                                            2024,
                                            b - 1,
                                        ).toLocaleDateString("id-ID", {
                                            month: "long",
                                        })}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={tahun}
                                onChange={handleTahunChange}
                                className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                            >
                                {Array.from(
                                    { length: 5 },
                                    (_, i) => new Date().getFullYear() - i,
                                ).map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {filteredRekap.length === 0 && (
                                <p className="text-center text-slate-400 py-10 md:col-span-2">
                                    {rekap.length === 0 ? "Belum ada data" : "Tidak ada siswa sesuai filter"}
                                </p>
                            )}
                            {filteredRekap.map((r) => (
                                <div
                                    key={r.nis}
                                    className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 shadow-sm"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <div className="w-8 h-8 bg-brand rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0">
                                                {r.nama?.charAt(0)}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold text-sm text-slate-800 truncate" title={r.nama}>
                                                    {r.nama}
                                                </p>
                                                <p className="text-xs text-slate-400 truncate">
                                                    {r.nis}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-3 text-center shrink-0">
                                            <div>
                                                <p className="text-sm font-bold text-emerald-600">
                                                    {r.total_hadir}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                    Hadir
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-red-500">
                                                    {r.total_tidak}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                    Tidak
                                                </p>
                                            </div>
                                            {isKehadiran && (
                                                <div>
                                                    <p className="text-sm font-bold text-amber-500">
                                                        {r.total_terlambat || 0}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400">
                                                        Terlambat
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}

