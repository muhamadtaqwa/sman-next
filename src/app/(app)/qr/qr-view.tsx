"use client";

import type { FormEvent } from "react";
import type { QrProps, AuthProps } from "@/lib/screen-data";
import { useState, useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QRCodeSVG } from "qrcode.react";
import { Camera, CheckCircle2, ChevronDown, XCircle } from "lucide-react";
import { useAppRouter } from "@/lib/api-client";
import toast from "react-hot-toast";
import {
    detectActiveActivity,
    orderedActivities,
    type ActivityCode,
} from "@/lib/attendance-activities";

type StaffTab = "scan" | "manual";

function getJakartaClock() {
    const now = new Date();
    const date = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
    const time = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    }).format(now);
    return { date, time };
}

function stopStreamTracks(stream: MediaStream | null) {
    if (!stream) return;
    for (const track of stream.getTracks()) {
        try {
            track.stop();
        } catch {
            // Abaikan jika track sudah berhenti
        }
    }
}

function stopReaderVideos(container?: HTMLElement | null) {
    const root = container ?? document.getElementById("reader");
    const videos = root ? root.querySelectorAll("video") : [];
    videos.forEach((video) => {
        // Lepas handler onabort milik html5-qrcode agar tidak melempar Runtime Error
        video.onabort = null;
        video.onpause = null;
        const media = video.srcObject;
        if (media instanceof MediaStream) stopStreamTracks(media);
        video.srcObject = null;
    });
}

async function safeStopScanner(
    scanner: Html5Qrcode | null,
    stream: MediaStream | null,
    container?: HTMLElement | null,
) {
    // 1. Hentikan lewat API html5-qrcode terlebih dahulu agar handler video internalnya bersih
    if (scanner) {
        try {
            if (scanner.isScanning) {
                await scanner.stop();
            }
        } catch {
            // html5-qrcode dapat melempar error sinkron jika scanner belum berjalan/sudah berhenti
        }
        try {
            scanner.clear();
        } catch {
            // Abaikan jika elemen DOM sudah dilepas
        }
    }
    // 2. Jaring pengaman: pastikan semua MediaStreamTrack fisik benar-benar mati
    stopStreamTracks(stream);
    stopReaderVideos(container);
}

export default function QrView({
    auth,
    presensiKegiatanHariIni = [],
    daftarSiswa = [],
    serverDate,
    qrValue,
}: QrProps & AuthProps) {
    const router = useAppRouter();
    const user = auth.user;
    const isSiswa = user.role === "siswa";

    // Admin & Guru: tab "Scan QR" (default) | "Input Manual"
    const [activeTab, setActiveTab] = useState<StaffTab>("scan");
    const [scanning, setScanning] = useState(false);
    const [sending, setSending] = useState(false);
    const [manualNis, setManualNis] = useState("");
    const [selectedKelas, setSelectedKelas] = useState("");
    const [selectedActivity, setSelectedActivity] = useState<"auto" | ActivityCode>("auto");
    const [showActivityPicker, setShowActivityPicker] = useState(false);
    const [clock, setClock] = useState<{ date: string; time: string } | null>(null);
    const [lastResult, setLastResult] = useState<{ ok: boolean; text: string } | null>(null);
    const [scanFlash, setScanFlash] = useState<{ id: number; ok: boolean } | null>(null);

    const scannerRef = useRef<Html5Qrcode | null>(null);
    const readerRef = useRef<HTMLDivElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const scanSessionRef = useRef(0);
    const opQueueRef = useRef<Promise<void>>(Promise.resolve());
    const mountedRef = useRef(true);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scanCooldownRef = useRef<{ key: string; at: number } | null>(null);
    const qrRef = useRef<HTMLDivElement>(null);

    const selectedActivityRef = useRef<"auto" | ActivityCode>(selectedActivity);
    const activeTabRef = useRef<StaffTab>(activeTab);

    useEffect(() => {
        selectedActivityRef.current = selectedActivity;
    }, [selectedActivity]);

    useEffect(() => {
        activeTabRef.current = activeTab;
    }, [activeTab]);

    // Jam WIB untuk deteksi otomatis kegiatan (tanpa hydration mismatch)
    useEffect(() => {
        if (isSiswa) return;
        const init = setTimeout(() => setClock(getJakartaClock()), 0);
        const timer = setInterval(() => setClock(getJakartaClock()), 15_000);
        return () => {
            clearTimeout(init);
            clearInterval(timer);
        };
    }, [isSiswa]);

    const captureActiveStream = (container?: HTMLElement | null) => {
        const root = container ?? readerRef.current ?? document.getElementById("reader");
        const video = root?.querySelector("video");
        if (video?.srcObject instanceof MediaStream) {
            streamRef.current = video.srcObject;
        }
    };

    const stopScan = () => {
        scanSessionRef.current += 1;
        opQueueRef.current = opQueueRef.current
            .catch(() => {})
            .then(async () => {
                const scanner = scannerRef.current;
                const stream = streamRef.current;
                scannerRef.current = null;
                streamRef.current = null;
                await safeStopScanner(scanner, stream, readerRef.current);
                if (mountedRef.current) setScanning(false);
            });
        return opQueueRef.current;
    };

    useEffect(() => {
        mountedRef.current = true;
        const handlePageHide = () => {
            scanSessionRef.current += 1;
            const scanner = scannerRef.current;
            const stream = streamRef.current;
            scannerRef.current = null;
            streamRef.current = null;
            void safeStopScanner(scanner, stream, readerRef.current);
        };
        window.addEventListener("pagehide", handlePageHide);
        window.addEventListener("beforeunload", handlePageHide);
        return () => {
            mountedRef.current = false;
            scanSessionRef.current += 1;
            window.removeEventListener("pagehide", handlePageHide);
            window.removeEventListener("beforeunload", handlePageHide);
            if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
            if (audioCtxRef.current) {
                const ctx = audioCtxRef.current;
                audioCtxRef.current = null;
                void ctx.close().catch(() => {});
            }
            opQueueRef.current = opQueueRef.current
                .catch(() => {})
                .then(async () => {
                    const scanner = scannerRef.current;
                    const stream = streamRef.current;
                    scannerRef.current = null;
                    streamRef.current = null;
                    await safeStopScanner(scanner, stream, null);
                });
        };
    }, []);

    const playBeep = () => {
        try {
            const Audio = window.AudioContext ||
                (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Audio) return;
            if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
                audioCtxRef.current = new Audio();
            }
            const ctx = audioCtxRef.current;
            if (ctx.state === "suspended") void ctx.resume().catch(() => {});
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(1250, now);
            osc.frequency.setValueAtTime(1650, now + 0.11);
            gain.gain.setValueAtTime(0.9, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.32);
        } catch {
            // Audio tidak didukung
        }
    };

    const errorMessage = (errors: Record<string, string>, fallback: string) =>
        Object.values(errors ?? {}).filter(Boolean).join(" ") || fallback;

    const kirimPresensi = (kode: string) => {
        const trimmed = kode.trim();
        if (!trimmed) {
            toast.error("QR Code atau NIS siswa kosong.");
            return;
        }
        const kegiatan = selectedActivityRef.current;
        const cooldownKey = `${kegiatan}:${trimmed}`;
        const now = Date.now();
        if (scanCooldownRef.current && scanCooldownRef.current.key === cooldownKey && now - scanCooldownRef.current.at < 3000) {
            return;
        }
        scanCooldownRef.current = { key: cooldownKey, at: now };

        const triggerFlash = (ok: boolean) => {
            setScanFlash({ id: Date.now(), ok });
            if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
            flashTimerRef.current = setTimeout(() => {
                if (mountedRef.current) setScanFlash(null);
            }, 900);
        };

        setSending(true);
        router.post(
            "/presensi-siswa",
            { qr_code: trimmed, kegiatan },
            {
                refresh: false,
                onSuccess: (message) => {
                    playBeep();
                    triggerFlash(true);
                    const text = message || `Presensi (${trimmed}) berhasil dicatat.`;
                    toast.success(text);
                    setLastResult({ ok: true, text });
                    setManualNis("");
                    setSending(false);
                },
                onError: (errors) => {
                    triggerFlash(false);
                    const text = errorMessage(errors, "Presensi gagal.");
                    toast.error(text);
                    setLastResult({ ok: false, text });
                    setSending(false);
                },
            },
        );
    };

    const startScan = () => {
        const sessionId = ++scanSessionRef.current;
        opQueueRef.current = opQueueRef.current
            .catch(() => {})
            .then(async () => {
                if (
                    scannerRef.current ||
                    !mountedRef.current ||
                    activeTabRef.current !== "scan" ||
                    scanSessionRef.current !== sessionId
                ) {
                    return;
                }
                const container = readerRef.current ?? document.getElementById("reader");
                if (!container) return;
                setScanning(true);
                let scanner: Html5Qrcode | null = null;
                try {
                    scanner = new Html5Qrcode("reader");
                    scannerRef.current = scanner;
                    await scanner.start(
                        { facingMode: "environment" },
                        {
                            fps: 10,
                            qrbox: (viewfinderWidth, viewfinderHeight) => {
                                const min = Math.min(viewfinderWidth, viewfinderHeight);
                                const side = min >= 56 ? Math.floor(min * 0.9) : 50;
                                return { width: side, height: side };
                            },
                        },
                        (decodedText) => {
                            if (scannerRef.current !== scanner || activeTabRef.current !== "scan") return;
                            kirimPresensi(decodedText);
                        },
                        () => {},
                    );
                    captureActiveStream(container);
                    if (
                        !mountedRef.current ||
                        activeTabRef.current !== "scan" ||
                        scanSessionRef.current !== sessionId
                    ) {
                        const stream = streamRef.current;
                        if (scannerRef.current === scanner) scannerRef.current = null;
                        streamRef.current = null;
                        await safeStopScanner(scanner, stream, container);
                        if (mountedRef.current) setScanning(false);
                    }
                } catch (err) {
                    const isAbort = err instanceof Error && err.name === "AbortError";
                    const stream = streamRef.current;
                    if (scannerRef.current === scanner) scannerRef.current = null;
                    streamRef.current = null;
                    await safeStopScanner(scanner, stream, container);
                    if (
                        !isAbort &&
                        mountedRef.current &&
                        activeTabRef.current === "scan" &&
                        scanSessionRef.current === sessionId
                    ) {
                        console.error(err);
                        toast.error("Gagal mengakses kamera. Pastikan izin kamera aktif.");
                        setScanning(false);
                    }
                }
            });
        return opQueueRef.current;
    };

    const startScanRef = useRef(startScan);
    const stopScanRef = useRef(stopScan);
    useEffect(() => {
        startScanRef.current = startScan;
        stopScanRef.current = stopScan;
    });

    // Otomatis buka kamera saat admin/guru masuk tab Scan QR (jeda singkat mencegah race StrictMode),
    // matikan bersih saat pindah ke Input Manual
    useEffect(() => {
        if (isSiswa) return;
        if (activeTab === "scan") {
            const timer = window.setTimeout(() => {
                void startScanRef.current();
            }, 120);
            return () => window.clearTimeout(timer);
        }
        void stopScanRef.current();
    }, [isSiswa, activeTab]);

    const kelasOptions = [...new Set(daftarSiswa.map((s) => s.kelas ?? "").filter(Boolean))].sort(
        (a, b) => {
            const rank = (k: string) => (k.startsWith("XII ") ? 3 : k.startsWith("XI ") ? 2 : k.startsWith("X ") ? 1 : 4);
            const diff = rank(a) - rank(b);
            return diff !== 0 ? diff : a.localeCompare(b, "id", { numeric: true });
        },
    );
    const filteredSiswa = selectedKelas
        ? daftarSiswa.filter((s) => s.kelas === selectedKelas)
        : daftarSiswa;

    const handleManualSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!manualNis.trim() || sending) return;
        kirimPresensi(manualNis);
    };

    const downloadQRCode = (nama: string) => {
        const svg = qrRef.current?.querySelector("svg");
        if (!svg) {
            toast.error("QR Code tidak ditemukan");
            return;
        }
        try {
            const cloneSvg = svg.cloneNode(true);
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("Kanvas tidak tersedia.");

            const size = 400;
            canvas.width = size;
            canvas.height = size;

            const svgData = new XMLSerializer().serializeToString(cloneSvg);
            const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
            const url = URL.createObjectURL(svgBlob);

            const img = new Image();
            img.onload = () => {
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, size, size);
                ctx.drawImage(img, 0, 0, size, size);

                const link = document.createElement("a");
                link.download = `QR-${nama}.png`;
                link.href = canvas.toDataURL("image/png");
                link.click();

                URL.revokeObjectURL(url);
                toast.success("QR Code berhasil didownload!");
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                toast.error("Gagal membuat QR Code");
            };
            img.src = url;
        } catch (error) {
            console.error("Error downloading QR:", error);
            toast.error("Gagal mendownload QR Code");
        }
    };

    const activeInfo = clock ? detectActiveActivity(clock.date, clock.time) : null;
    const allActivities = orderedActivities();
    const isManualActivity = selectedActivity !== "auto";

    const renderActivityControl = () => {
        const selectedMeta = isManualActivity
            ? allActivities.find((item) => item.code === selectedActivity) ?? null
            : null;
        const displayMeta = isManualActivity ? selectedMeta : activeInfo?.active ?? null;
        const isOutside = !isManualActivity && activeInfo !== null && !activeInfo.active;

        const titleText = isManualActivity && selectedMeta
            ? selectedMeta.label
            : !activeInfo
              ? "Memuat..."
              : activeInfo.active
                ? activeInfo.fridayDual
                    ? "Dhuhur (L) / Keputrian (P)"
                    : activeInfo.active.label
                : "Di luar jadwal";

        const dotClass = isOutside
            ? "bg-amber-400"
            : isManualActivity
              ? "bg-brand"
              : "bg-emerald-500 animate-pulse";

        const pillClass = isOutside
            ? "bg-amber-50/90 border-amber-200 text-amber-800 hover:border-amber-300"
            : isManualActivity
              ? "bg-violet-50 border-violet-200 text-brand-deep hover:border-violet-300"
              : "bg-slate-50 border-slate-200 text-slate-700 hover:border-violet-200";

        return (
            <div className="mb-3 space-y-2 text-left">
                <button
                    type="button"
                    onClick={() => setShowActivityPicker((v) => !v)}
                    className={`w-full flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs transition ${pillClass}`}
                >
                    <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                    <span className="font-semibold truncate">{titleText}</span>
                    {displayMeta && (
                        <span className="text-[11px] opacity-65 shrink-0">
                            ({displayMeta.start}–{displayMeta.end})
                        </span>
                    )}
                    <ChevronDown
                        className={`w-3.5 h-3.5 opacity-60 shrink-0 transition-transform ${showActivityPicker ? "rotate-180" : ""}`}
                    />
                </button>

                {showActivityPicker && (
                    <div className="rounded-2xl border border-violet-100 bg-violet-50/70 px-2.5 py-2">
                        <select
                            id="pilih-kegiatan"
                            aria-label="Pilih mode kegiatan presensi"
                            value={selectedActivity}
                            onChange={(e) => {
                                setSelectedActivity(e.target.value as "auto" | ActivityCode);
                                setShowActivityPicker(false);
                            }}
                            className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                        >
                            <option value="auto">Otomatis sesuai waktu</option>
                            {allActivities.map((item) => (
                                <option key={item.code} value={item.code}>
                                    {item.label} ({item.start}–{item.end}
                                    {item.fridayOnly ? ", Jumat" : ""})
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>
        );
    };

    const renderLastResult = () =>
        lastResult && (
            <div
                className={`mt-4 rounded-2xl px-4 py-2 text-xs font-medium border ${
                    lastResult.ok
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-red-50 text-red-600 border-red-200"
                }`}
            >
                {lastResult.text}
            </div>
        );

    // Ringkasan kegiatan hari ini khusus siswa
    const studentByActivity = new Map(
        presensiKegiatanHariIni.map((row) => [row.kegiatan, row]),
    );
    const todayList = orderedActivities(serverDate).filter((item) => {
        if (studentByActivity.has(item.code)) return true;
        if (item.code === "keputrian" && user.siswa?.jenis_kelamin === "laki-laki") return false;
        return true;
    });

    return (
        <>
            <div className={`${isSiswa ? "max-w-4xl" : "max-w-md"} mx-auto text-center`}>
                {/* ========== SISWA: Menampilkan QR Code Pribadi ========== */}
                {isSiswa ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                        <div className="rounded-2xl border border-violet-100 bg-white px-6 py-4 shadow-sm flex flex-col items-center justify-center">
                            <h2 className="text-lg font-bold text-slate-800">
                                QR Code Saya
                            </h2>
                            <p className="text-xs text-slate-500 mt-1 mb-4">
                                Tunjukkan QR Code ini kepada Guru atau Admin untuk presensi
                            </p>

                            {qrValue ? (
                                <>
                                    <div
                                        ref={qrRef}
                                        className="qr-surface bg-white rounded-2xl p-4 inline-block border border-violet-100 shadow-lg"
                                    >
                                        <QRCodeSVG
                                            value={qrValue}
                                            size={220}
                                            level="H"
                                            includeMargin
                                        />
                                    </div>
                                    <div className="mt-4">
                                        <p className="font-bold text-sm text-slate-800">
                                            {user.siswa?.nama_lengkap}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            NIS: {user.siswa?.nis}
                                            {user.siswa?.kelas ? ` • ${user.siswa.kelas}` : ""}
                                        </p>
                                    </div>
                                    <div className="mt-5">
                                        <button
                                            type="button"
                                            onClick={() => downloadQRCode(user.siswa?.nis || "Siswa")}
                                            className="bg-gradient-to-r from-brand to-brand-highlight text-white px-6 py-2.5 rounded-full text-sm font-semibold shadow-lg hover:scale-105 active:scale-95 transition-all"
                                        >
                                            Download QR Code
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <p className="text-sm text-red-500 py-8">
                                    Data QR siswa belum tersedia. Hubungi admin.
                                </p>
                            )}
                        </div>

                        <div className="rounded-2xl border border-violet-100 bg-white px-6 py-4 shadow-sm text-left flex flex-col">
                            <h3 className="font-semibold text-sm text-slate-700 mb-3">
                                Presensi Kegiatan Hari Ini
                            </h3>
                            <div className="space-y-2">
                                {todayList.map((item) => {
                                    const row = studentByActivity.get(item.code);
                                    return (
                                        <div
                                            key={item.code}
                                            className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 gap-2"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-semibold text-slate-800 truncate">
                                                    {item.label}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                    {item.start}–{item.end} WIB
                                                </p>
                                            </div>
                                            {row ? (
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {item.hasLate && row.status && (
                                                        <span
                                                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                                                row.status === "terlambat"
                                                                    ? "bg-amber-50 text-amber-600 dark:text-amber-400"
                                                                    : "bg-emerald-50 text-emerald-600 dark:text-emerald-400"
                                                            }`}
                                                        >
                                                            {row.status === "terlambat"
                                                                ? "Terlambat"
                                                                : "Tepat Waktu"}
                                                        </span>
                                                    )}
                                                    <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                                                        {row.jam_masuk?.slice(0, 5)}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-[11px] font-medium text-slate-400 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full shrink-0">
                                                    Belum
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    /* ========== ADMIN & GURU: Scan QR | Input Manual ========== */
                    <>
                        <div className="flex gap-2 mb-4 bg-slate-100 rounded-full p-1">
                            <button
                                type="button"
                                onClick={() => setActiveTab("scan")}
                                className={`flex-1 py-2 rounded-full text-xs font-medium transition ${activeTab === "scan" ? "bg-gradient-to-r from-brand to-brand-highlight text-white shadow" : "text-slate-500"}`}
                            >
                                Scan QR
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("manual")}
                                className={`flex-1 py-2 rounded-full text-xs font-medium transition ${activeTab === "manual" ? "bg-gradient-to-r from-brand to-brand-highlight text-white shadow" : "text-slate-500"}`}
                            >
                                Input Manual
                            </button>
                        </div>

                        {activeTab === "scan" ? (
                            <div className="rounded-2xl border border-violet-100 bg-white px-6 py-4 shadow-2xl">
                                {renderActivityControl()}

                                {/* Viewport Kamera ala QRIS */}
                                <div className="relative mx-auto w-full max-w-[300px] aspect-square rounded-3xl overflow-hidden bg-slate-950 shadow-2xl mb-4 ring-1 ring-violet-200/60">
                                    <div id="reader" ref={readerRef} className="w-full h-full" />

                                    {/* Placeholder saat kamera mati */}
                                    {!scanning && (
                                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900 text-white/75">
                                            <Camera className="w-10 h-10 mb-2 opacity-70" />
                                            <span className="text-xs font-medium">Kamera nonaktif</span>
                                        </div>
                                    )}

                                    {/* Garis Laser Full Frame Naik-Turun */}
                                    {scanning && !sending && (
                                        <div className="pointer-events-none absolute inset-0 overflow-hidden">
                                            <div className="qris-laser absolute left-0 right-0 -translate-y-1/2">
                                                <div className="h-[3px] w-full bg-gradient-to-r from-violet-400/20 via-fuchsia-300 to-violet-400/20 shadow-[0_0_18px_5px_rgba(192,132,252,0.85)]" />
                                                <div className="h-10 w-full -mt-5 bg-gradient-to-b from-transparent via-violet-500/25 to-transparent" />
                                            </div>
                                        </div>
                                    )}

                                    {/* Efek Flash Sukses / Gagal Full Frame */}
                                    {scanFlash && (
                                        <div
                                            key={scanFlash.id}
                                            className={`pointer-events-none qris-flash absolute inset-0 flex items-center justify-center rounded-3xl border-[3px] ${
                                                scanFlash.ok
                                                    ? "border-emerald-400 bg-emerald-500/20"
                                                    : "border-red-400 bg-red-500/20"
                                            }`}
                                        >
                                            {scanFlash.ok ? (
                                                <CheckCircle2 className="w-14 h-14 text-emerald-400 drop-shadow-lg" />
                                            ) : (
                                                <XCircle className="w-14 h-14 text-red-400 drop-shadow-lg" />
                                            )}
                                        </div>
                                    )}

                                    {/* Badge Status saat memproses scan */}
                                    {scanning && sending && (
                                        <div className="pointer-events-none absolute bottom-3 left-0 right-0 flex justify-center">
                                            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-medium text-white shadow-lg">
                                                <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                                                Memproses...
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {!scanning ? (
                                    <button
                                        type="button"
                                        onClick={startScan}
                                        disabled={sending}
                                        className="bg-gradient-to-r from-brand to-brand-highlight text-white px-8 py-3 rounded-full text-sm font-semibold shadow-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                                    >
                                        Aktifkan
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={stopScan}
                                        className="bg-red-500 text-white px-8 py-3 rounded-full text-sm font-semibold shadow-xl hover:scale-105 active:scale-95 transition-all"
                                    >
                                        Matikan
                                    </button>
                                )}

                                {renderLastResult()}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-violet-100 bg-white px-6 py-4 shadow-2xl">
                                {renderActivityControl()}

                                <form onSubmit={handleManualSubmit} className="space-y-3 text-left">
                                    {daftarSiswa.length > 0 && (
                                        <>
                                            {kelasOptions.length > 0 && (
                                                <div>
                                                    <label
                                                        htmlFor="pilih-kelas-manual"
                                                        className="block text-[11px] font-medium text-slate-500 mb-1"
                                                    >
                                                        Pilih Kelas
                                                    </label>
                                                    <select
                                                        id="pilih-kelas-manual"
                                                        value={selectedKelas}
                                                        onChange={(e) => {
                                                            const next = e.target.value;
                                                            setSelectedKelas(next);
                                                            if (next && manualNis && !daftarSiswa.some((s) => s.nis === manualNis && s.kelas === next)) {
                                                                setManualNis("");
                                                            }
                                                        }}
                                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                                    >
                                                        <option value="">-- Semua Kelas --</option>
                                                        {kelasOptions.map((k) => (
                                                            <option key={k} value={k}>
                                                                {k}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            <div>
                                                <label
                                                    htmlFor="pilih-siswa-manual"
                                                    className="block text-[11px] font-medium text-slate-500 mb-1"
                                                >
                                                    Pilih Siswa
                                                    {selectedKelas ? ` (${filteredSiswa.length} siswa)` : ""}
                                                </label>
                                                <select
                                                    id="pilih-siswa-manual"
                                                    value={filteredSiswa.some((s) => s.nis === manualNis) ? manualNis : ""}
                                                    onChange={(e) => setManualNis(e.target.value)}
                                                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                                >
                                                    <option value="">-- Pilih siswa --</option>
                                                    {filteredSiswa.map((s) => (
                                                        <option key={s.nis} value={s.nis}>
                                                            {s.nama_lengkap} ({s.nis}
                                                            {!selectedKelas && s.kelas ? ` • ${s.kelas}` : ""})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </>
                                    )}

                                    <div>
                                        <label
                                            htmlFor="manual-nis"
                                            className="block text-[11px] font-medium text-slate-500 mb-1"
                                        >
                                            Atau Ketik NIS
                                        </label>
                                        <input
                                            id="manual-nis"
                                            type="text"
                                            value={manualNis}
                                            onChange={(e) => setManualNis(e.target.value)}
                                            placeholder="Masukkan NIS siswa..."
                                            className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={sending || !manualNis.trim()}
                                        className="w-full bg-gradient-to-r from-brand to-brand-highlight text-white py-3 rounded-full text-sm font-semibold shadow-lg hover:scale-[1.01] active:scale-[0.99] transition disabled:opacity-50"
                                    >
                                        {sending ? "Menyimpan..." : "Catat Presensi"}
                                    </button>
                                </form>

                                {renderLastResult()}
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
