"use client";

import type { FormEvent, ReactNode } from "react";
import type { Bill, BillingProps, AuthProps } from "@/lib/screen-data";
import { useState, useEffect, useRef } from "react";
import { useActionForm, useAppRouter } from "@/lib/api-client";
import toast from "react-hot-toast";

const jakartaYear = () =>
    new Date().toLocaleDateString("en-CA", {
        year: "numeric",
        timeZone: "Asia/Jakarta",
    });

export default function PembayaranView({ pembayaran, siswas, jenisPembayaran, filters, auth }: BillingProps & AuthProps) {
    const router = useAppRouter();
    const isAdmin = auth.user.role === "admin";

    const [showModal, setShowModal] = useState(false);
    const [showGenerate, setShowGenerate] = useState(false);
    const [showKategori, setShowKategori] = useState(false);
    const [showCicilan, setShowCicilan] = useState<string | null>(null);
    const [nominalCicilan, setNominalCicilan] = useState("");
    const [cicilanError, setCicilanError] = useState("");
    const [editData, setEditData] = useState<Bill | null>(null);
    const [search, setSearch] = useState(filters.search || "");
    const [cicilanSubmitting, setCicilanSubmitting] = useState(false);
    const [lunasiSubmitting, setLunasiSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deletingKategoriId, setDeletingKategoriId] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{ id: string; nama: string } | null>(null);
    const [deleteKategoriTarget, setDeleteKategoriTarget] = useState<{ id: string; nama: string } | null>(null);
    const [statusFilter, setStatusFilter] = useState(filters.status || "semua");
    const firstFieldRef = useRef<HTMLInputElement>(null);

    const { data, setData, reset, processing, clearErrors } = useActionForm({
        nis: "",
        jenis: jenisPembayaran[0]?.nama || "SPP",
        nama_pembayaran: "",
        nominal: "" as string | number,
        tgl_jatuh_tempo: "",
        semester: "Semester Gasal",
        tahun: String(jakartaYear()),
    });

    const generateForm = useActionForm({
        jenis: jenisPembayaran[0]?.nama || "SPP",
        nama_pembayaran: "",
        nominal: "",
        semester: "Semester Gasal",
        tahun: String(jakartaYear()),
        kecualikan: "",
    });

    const tahunList = ["2025", "2026", "2027"];

    const getNamaOtomatis = (jenis: string, semester: string, tahun: string) => {
        if (jenis === "SPP") return `${semester} ${tahun}`;
        return "";
    };

    useEffect(() => {
        if (showModal) firstFieldRef.current?.focus();
    }, [showModal]);

    const openCreate = () => {
        reset();
        clearErrors();
        setEditData(null);
        setShowModal(true);
    };

    const openEdit = (p: Bill) => {
        setEditData(p);
        clearErrors();
        setData({
            nis: p.nis,
            jenis: p.jenis,
            nama_pembayaran: p.nama_pembayaran,
            nominal: p.nominal,
            tgl_jatuh_tempo: p.tgl_jatuh_tempo || "",
            semester: "Semester Gasal",
            tahun: String(jakartaYear()),
        });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditData(null);
        clearErrors();
    };

    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const finalData = { ...data };
        if (!editData) {
            const namaOtomatis = getNamaOtomatis(
                data.jenis,
                data.semester,
                data.tahun,
            );
            if (namaOtomatis) {
                finalData.nama_pembayaran = namaOtomatis;
            }
        }

        if (editData) {
            router.put(`/pembayaran/${editData.id}`, finalData, {
                onSuccess: () => {
                    toast.success("Pembayaran diupdate!");
                    setShowModal(false);
                    setEditData(null);
                },
                onError: () => toast.error("Gagal mengupdate."),
            });
        } else {
            router.post("/pembayaran", finalData, {
                onSuccess: () => {
                    toast.success("Pembayaran ditambah!");
                    setShowModal(false);
                },
                onError: () => toast.error("Gagal menambah."),
            });
        }
    };

    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => {
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    }, []);

    const handleSearch = (value: string) => {
        setSearch(value);
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => {
            router.get(
                "/pembayaran",
                { search: value, jenis: filters.jenis || "", status: statusFilter },
                { preserveState: true, replace: true },
            );
        }, 300);
    };

    const handleStatusFilter = (value: string) => {
        setStatusFilter(value);
        router.get(
            "/pembayaran",
            { status: value, jenis: filters.jenis || "", search: search },
            { preserveState: true, replace: true },
        );
    };

    const confirmDeletePembayaran = (id: string, nama: string) => setDeleteTarget({ id, nama });
    const handleDelete = () => {
        if (!deleteTarget) return;
        setDeletingId(deleteTarget.id);
        router.delete(`/pembayaran/${deleteTarget.id}`, {
            onSuccess: () => toast.success("Pembayaran dihapus!"),
            onError: () => toast.error("Gagal menghapus."),
            onFinish: () => {
                setDeletingId(null);
                setDeleteTarget(null);
            },
        });
    };

    const openCicilan = (id: string) => {
        setShowCicilan(id);
        setNominalCicilan("");
        setCicilanError("");
    };

    const handleCicilan = (p: Bill) => {
        const value = Number(nominalCicilan);
        if (!nominalCicilan || value <= 0) {
            setCicilanError("Masukkan nominal yang valid.");
            return;
        }
        if (typeof p.sisa === "number" && value > p.sisa) {
            setCicilanError("Nominal melebihi sisa tagihan.");
            return;
        }
        setCicilanError("");
        setCicilanSubmitting(true);
        router.post(
            `/pembayaran/${p.id}/cicilan`,
            { nominal: nominalCicilan },
            {
                onSuccess: () => {
                    setShowCicilan(null);
                    setNominalCicilan("");
                    toast.success("Cicilan berhasil!");
                },
                onError: (errs) => {
                    setCicilanError(Object.values(errs)[0] || "Gagal.");
                    toast.error("Gagal menyimpan cicilan.");
                },
                onFinish: () => setCicilanSubmitting(false),
            },
        );
    };

    const handleLunasi = (p: Bill) => {
        const sisa = p.sisa || p.nominal;
        if (!confirm(`Lunasi tagihan ini? (Rp ${sisa.toLocaleString()})`))
            return;
        setLunasiSubmitting(true);
        router.post(
            `/pembayaran/${p.id}/cicilan`,
            { nominal: sisa },
            {
                onSuccess: () => toast.success("Tagihan dilunasi!"),
                onError: () => toast.error("Gagal melunasi."),
                onFinish: () => setLunasiSubmitting(false),
            },
        );
    };

    const handleGenerate = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        generateForm.post("/pembayaran/generate", {
            onSuccess: () => {
                setShowGenerate(false);
                toast.success("Tagihan digenerate!");
            },
            onError: () => toast.error("Gagal generate."),
        });
    };

    const confirmDeleteKategori = (id: string, nama: string) =>
        setDeleteKategoriTarget({ id, nama });
    const handleDeleteKategori = () => {
        if (!deleteKategoriTarget) return;
        setDeletingKategoriId(deleteKategoriTarget.id);
        router.delete(`/jenis-pembayaran/${deleteKategoriTarget.id}`, {
            onSuccess: () => {
                toast.success("Kategori dihapus!");
                setDeleteKategoriTarget(null);
                setShowKategori(false);
            },
            onError: () => toast.error("Gagal menghapus kategori."),
            onFinish: () => setDeletingKategoriId(null),
        });
    };

    const statusColor = (s: Bill["status"]) =>
        s === "lunas"
            ? "bg-emerald-50 text-emerald-600"
            : s === "dicicil"
              ? "bg-amber-50 text-amber-600"
              : "bg-slate-100 text-slate-500";

    const statusLabel = (s: Bill["status"]) =>
        s === "lunas" ? "Lunas" : s === "dicicil" ? "Dicicil" : "Menunggu";

    return (
        <>
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-bold text-slate-800">
                        Pembayaran
                    </h2>
                </div>

                {isAdmin && (
                    <div className="grid grid-cols-3 gap-2 mb-4">
                        <button
                            onClick={() => setShowKategori(true)}
                            className="bg-white border border-slate-200 text-slate-600 py-2.5 rounded-2xl text-xs font-medium hover:bg-slate-50 transition"
                        >
                            Kategori
                        </button>
                        <button
                            onClick={() => setShowGenerate(true)}
                            className="bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-xs font-semibold shadow-lg"
                        >
                            Generate
                        </button>
                        <button
                            onClick={openCreate}
                            className="bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-xs font-semibold shadow-lg"
                        >
                            + Tambah
                        </button>
                    </div>
                )}

                <div className="mb-4">
                    <input
                        type="text"
                        placeholder="Cari NISN, nama siswa, atau pembayaran..."
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full border border-slate-200 rounded-2xl px-5 py-3 text-sm focus:border-brand focus:ring-4 focus:ring-violet-100 outline-none"
                    />
                </div>

                {/* Filter */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                    <select
                        value={filters.jenis || "semua"}
                        onChange={(e) => {
                            const val = e.target.value;
                            router.get(
                                "/pembayaran",
                                {
                                    jenis: val === "semua" ? "" : val,
                                    status: statusFilter,
                                    search: search,
                                },
                                { preserveState: true, replace: true },
                            );
                        }}
                        className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                    >
                        <option value="semua">Semua Kategori</option>
                        {jenisPembayaran?.map((j) => (
                            <option key={j.id} value={j.nama}>
                                {j.nama}
                            </option>
                        ))}
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => handleStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                    >
                        <option value="semua">Semua Status</option>
                        <option value="belum">Belum</option>
                        <option value="dicicil">Dicicil</option>
                        <option value="lunas">Lunas</option>
                    </select>
                </div>

                {/* Kategori Modal */}
                {showKategori && isAdmin && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            onClick={() => setShowKategori(false)}
                        ></div>
                        <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-md p-6 border border-violet-100">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-lg">
                                    Kategori Tagihan
                                </h3>
                                <button
                                    onClick={() => setShowKategori(false)}
                                    className="text-slate-400 hover:text-slate-600 text-lg"
                                >
                                    &times;
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-2 mb-4">
                                {jenisPembayaran?.map((j) => (
                                    <span
                                        key={j.id}
                                        className="text-xs bg-brand/10 text-brand px-3 py-1.5 rounded-full flex items-center gap-2"
                                    >
                                        {j.nama}
                                        <button
                                            onClick={() =>
                                                confirmDeleteKategori(
                                                    j.id,
                                                    j.nama,
                                                )
                                            }
                                            className="text-red-400 hover:text-red-600 ml-1"
                                        >
                                            &times;
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    const input = e.currentTarget.elements.namedItem("nama") as HTMLInputElement;
                                    router.post(
                                        "/jenis-pembayaran",
                                        { nama: input.value },
                                        {
                                            onSuccess: () => {
                                                input.value = "";
                                                toast.success(
                                                    "Kategori ditambah!",
                                                );
                                                setShowKategori(false);
                                            },
                                            onError: () =>
                                                toast.error(
                                                    "Gagal menambah kategori.",
                                                ),
                                        },
                                    );
                                }}
                                className="flex gap-2"
                            >
                                <input
                                    type="text"
                                    name="nama"
                                    placeholder="Nama kategori baru..."
                                    className="flex-1 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                    required
                                />
                                <button
                                    type="submit"
                                    className="bg-gradient-to-r from-brand to-brand-highlight text-white px-5 py-2.5 rounded-2xl text-sm font-semibold"
                                >
                                    Tambah
                                </button>
                            </form>
                        </div>
                    </div>
                )}

                {/* Generate Modal */}
                {showGenerate && isAdmin && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            onClick={() => setShowGenerate(false)}
                        ></div>
                        <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-md p-6 border border-violet-100">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-lg">
                                    Generate Tagihan
                                </h3>
                                <button
                                    onClick={() => setShowGenerate(false)}
                                    className="text-slate-400 hover:text-slate-600 text-lg"
                                >
                                    &times;
                                </button>
                            </div>
                            <form
                                onSubmit={handleGenerate}
                                className="space-y-3"
                            >
                                <select
                                    value={generateForm.data.jenis}
                                    onChange={(e) =>
                                        generateForm.setData(
                                            "jenis",
                                            e.target.value,
                                        )
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                >
                                    {jenisPembayaran?.map((j) => (
                                        <option key={j.id} value={j.nama}>
                                            {j.nama}
                                        </option>
                                    ))}
                                </select>

                                {generateForm.data.jenis === "SPP" && (
                                    <>
                                        <select
                                            value={generateForm.data.semester}
                                            onChange={(e) =>
                                                generateForm.setData(
                                                    "semester",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                        >
                                            <option value="Semester Gasal">
                                                Semester Gasal
                                            </option>
                                            <option value="Semester Genap">
                                                Semester Genap
                                            </option>
                                        </select>
                                        <select
                                            value={generateForm.data.tahun}
                                            onChange={(e) =>
                                                generateForm.setData(
                                                    "tahun",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                        >
                                            {tahunList.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>
                                    </>
                                )}

                                {!["SPP"].includes(generateForm.data.jenis) && (
                                    <input
                                        type="text"
                                        placeholder="Nama Pembayaran"
                                        value={
                                            generateForm.data.nama_pembayaran
                                        }
                                        onChange={(e) =>
                                            generateForm.setData(
                                                "nama_pembayaran",
                                                e.target.value,
                                            )
                                        }
                                        className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                        required
                                    />
                                )}

                                <input
                                    type="number"
                                    placeholder="Nominal"
                                    value={generateForm.data.nominal}
                                    onChange={(e) =>
                                        generateForm.setData(
                                            "nominal",
                                            e.target.value,
                                        )
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                    required
                                />
                                <input
                                    type="text"
                                    placeholder="Kecualikan NISN (pisah koma)"
                                    value={generateForm.data.kecualikan}
                                    onChange={(e) =>
                                        generateForm.setData(
                                            "kecualikan",
                                            e.target.value,
                                        )
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                />
                                <div className="flex gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowGenerate(false)}
                                        className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={generateForm.processing}
                                        className="flex-1 bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-sm font-semibold"
                                    >
                                        Generate
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Card List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pembayaran.data.length === 0 && (
                        <p className="text-center text-slate-400 py-10 sm:col-span-2">
                            Tidak ada data
                        </p>
                    )}
                    {pembayaran.data.map((p) => {
                        const nominal = Number(p.nominal) || 0;
                        const dibayar = Number(p.total_dibayar) || 0;
                        const percent =
                            nominal > 0
                                ? Math.min(
                                      100,
                                      Math.max(0, (dibayar / nominal) * 100),
                                  )
                                : 0;
                        return (
                            <div
                                key={p.id}
                                className="rounded-[30px] border border-violet-100 bg-white p-4 shadow-2xl"
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs bg-slate-100 px-2.5 py-1 rounded-full font-medium">
                                            {p.jenis}
                                        </span>
                                        <span
                                            className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor(p.status)}`}
                                        >
                                            {statusLabel(p.status)}
                                        </span>
                                    </div>
                                    {isAdmin && (
                                        <div className="flex gap-1">
                                            <button
                                                onClick={() => openEdit(p)}
                                                className="bg-slate-100 px-2.5 py-1 rounded-lg text-xs hover:bg-brand/10 hover:text-brand transition"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() =>
                                                    confirmDeletePembayaran(
                                                        p.id,
                                                        p.nama_pembayaran,
                                                    )
                                                }
                                                className="bg-red-50 text-red-500 px-2.5 py-1 rounded-lg text-xs hover:bg-red-100 transition"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <h3 className="font-semibold text-sm truncate mb-2">
                                    {p.nama_pembayaran}
                                </h3>
                                <div className="text-[11px] text-slate-500 space-y-0.5 mb-2">
                                    <Row label="NISN" value={p.nis} />
                                    <Row
                                        label="Siswa"
                                        value={p.siswa?.nama_lengkap}
                                    />
                                    <Row
                                        label="Nominal"
                                        value={`Rp ${nominal.toLocaleString()}`}
                                    />
                                    {dibayar > 0 && (
                                        <>
                                            <Row
                                                label="Dibayar"
                                                value={`Rp ${dibayar.toLocaleString()}`}
                                            />
                                            <Row
                                                label="Sisa"
                                                value={`Rp ${Math.max(0, nominal - dibayar).toLocaleString()}`}
                                            />
                                        </>
                                    )}
                                </div>
                                {dibayar > 0 && (
                                    <div className="w-full bg-slate-200 rounded-full h-1.5 mb-3">
                                        <div
                                            className="bg-emerald-500 h-1.5 rounded-full"
                                            style={{ width: `${percent}%` }}
                                        ></div>
                                    </div>
                                )}
                                {isAdmin && (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {p.status !== "lunas" && (
                                            <>
                                                <button
                                                    onClick={() =>
                                                        openCicilan(p.id)
                                                    }
                                                    className="text-[10px] bg-amber-100 text-amber-700 px-2.5 py-1 rounded-lg"
                                                >
                                                    Cicilan
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        handleLunasi(p)
                                                    }
                                                    disabled={lunasiSubmitting}
                                                    className="text-[10px] bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-lg"
                                                >
                                                    {lunasiSubmitting
                                                        ? "..."
                                                        : "Lunasi"}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                                {showCicilan === p.id && isAdmin && (
                                    <div className="mt-3 pt-3 border-t">
                                        <div className="flex gap-2">
                                            <input
                                                type="number"
                                                placeholder="Nominal"
                                                value={nominalCicilan}
                                                onChange={(e) => {
                                                    setNominalCicilan(
                                                        e.target.value,
                                                    );
                                                    setCicilanError("");
                                                }}
                                                className="flex-1 border border-slate-200 rounded-2xl px-4 py-2 text-sm"
                                            />
                                            <button
                                                onClick={() => handleCicilan(p)}
                                                disabled={cicilanSubmitting}
                                                className="bg-amber-500 text-white px-4 py-2 rounded-2xl text-sm"
                                            >
                                                Bayar
                                            </button>
                                            <button
                                                onClick={() => setShowCicilan(null)}
                                                className="text-slate-400"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                        {cicilanError && (
                                            <p className="mt-1.5 text-xs text-red-500">
                                                {cicilanError}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Pagination */}
                {pembayaran.last_page > 1 && (
                    <div className="flex items-center justify-between mt-4">
                        <button
                            onClick={() =>
                                router.get(
                                    pembayaran.prev_page_url,
                                    {},
                                    { preserveState: true },
                                )
                            }
                            disabled={!pembayaran.prev_page_url}
                            className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-brand to-brand-highlight text-white shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Prev
                        </button>
                        <span className="text-xs text-slate-400">
                            Halaman {pembayaran.current_page} dari{" "}
                            {pembayaran.last_page}
                        </span>
                        <button
                            onClick={() =>
                                router.get(
                                    pembayaran.next_page_url,
                                    {},
                                    { preserveState: true },
                                )
                            }
                            disabled={!pembayaran.next_page_url}
                            className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-brand to-brand-highlight text-white shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </div>
                )}

                {/* Tambah/Edit Modal */}
                {showModal && isAdmin && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            onClick={closeModal}
                        ></div>
                        <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-md p-6 border border-violet-100">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-lg">
                                    {editData ? "Edit" : "Tambah"} Pembayaran
                                </h3>
                                <button
                                    onClick={closeModal}
                                    className="text-slate-400 hover:text-slate-600 text-lg"
                                >
                                    &times;
                                </button>
                            </div>
                            <form onSubmit={submit} className="space-y-3">
                                {!editData ? (
                                    <select
                                        value={data.nis}
                                        onChange={(e) =>
                                            setData("nis", e.target.value)
                                        }
                                        className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                        required
                                    >
                                        <option value="">Pilih Siswa</option>
                                        {siswas.map((s) => (
                                            <option key={s.nis} value={s.nis}>
                                                {s.nama_lengkap} ({s.nis})
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={data.nis}
                                        disabled
                                        className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm disabled:bg-slate-50"
                                    />
                                )}

                                <select
                                    value={data.jenis}
                                    onChange={(e) =>
                                        setData("jenis", e.target.value)
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                >
                                    {jenisPembayaran?.map((j) => (
                                        <option key={j.id} value={j.nama}>
                                            {j.nama}
                                        </option>
                                    ))}
                                </select>

                                {data.jenis === "SPP" && (
                                    <>
                                        <select
                                            value={data.semester}
                                            onChange={(e) =>
                                                setData(
                                                    "semester",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                        >
                                            <option value="Semester Gasal">
                                                Semester Gasal
                                            </option>
                                            <option value="Semester Genap">
                                                Semester Genap
                                            </option>
                                        </select>
                                        <select
                                            value={data.tahun}
                                            onChange={(e) =>
                                                setData("tahun", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white"
                                        >
                                            {tahunList.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>
                                    </>
                                )}

                                {!["SPP"].includes(data.jenis) && (
                                    <input
                                        type="text"
                                        placeholder="Nama Pembayaran"
                                        value={data.nama_pembayaran}
                                        onChange={(e) =>
                                            setData(
                                                "nama_pembayaran",
                                                e.target.value,
                                            )
                                        }
                                        className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                        required
                                    />
                                )}

                                <input
                                    type="number"
                                    placeholder="Nominal"
                                    value={data.nominal}
                                    onChange={(e) =>
                                        setData("nominal", e.target.value)
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                    required
                                />
                                <input
                                    type="date"
                                    value={data.tgl_jatuh_tempo}
                                    onChange={(e) =>
                                        setData(
                                            "tgl_jatuh_tempo",
                                            e.target.value,
                                        )
                                    }
                                    className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm"
                                />
                                <div className="flex gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="flex-1 bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-sm font-semibold"
                                    >
                                        {editData ? "Update" : "Simpan"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Delete Pembayaran Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            onClick={() => setDeleteTarget(null)}
                        ></div>
                        <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-sm p-6 border border-violet-100 text-center">
                            <h3 className="font-semibold text-lg">
                                Hapus Pembayaran?
                            </h3>
                            <p className="text-sm text-slate-500 mt-2">
                                Data ini akan dihapus permanen.
                            </p>
                            <div className="flex gap-2 pt-4">
                                <button
                                    onClick={() => setDeleteTarget(null)}
                                    className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={handleDelete}
                                    disabled={!!deletingId}
                                    className="flex-1 bg-red-500 text-white py-2.5 rounded-2xl text-sm font-semibold"
                                >
                                    {deletingId ? "Menghapus..." : "Hapus"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Delete Kategori Modal */}
                {deleteKategoriTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            onClick={() => setDeleteKategoriTarget(null)}
                        ></div>
                        <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-sm p-6 border border-violet-100 text-center">
                            <h3 className="font-semibold text-lg">
                                Hapus Kategori?
                            </h3>
                            <p className="text-sm text-slate-500 mt-2">
                                Kategori{" "}
                                <strong>{deleteKategoriTarget.nama}</strong>{" "}
                                akan dihapus permanen.
                            </p>
                            <div className="flex gap-2 pt-4">
                                <button
                                    onClick={() =>
                                        setDeleteKategoriTarget(null)
                                    }
                                    className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={handleDeleteKategori}
                                    disabled={!!deletingKategoriId}
                                    className="flex-1 bg-red-500 text-white py-2.5 rounded-2xl text-sm font-semibold"
                                >
                                    {deletingKategoriId
                                        ? "Menghapus..."
                                        : "Hapus"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="flex justify-between">
        <span className="text-slate-400">{label}</span>
        <span className="font-medium text-slate-600 text-right ml-4">
            {value || "-"}
        </span>
    </div>
);

