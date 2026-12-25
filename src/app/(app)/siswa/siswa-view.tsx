"use client";

import type { FormEvent, ReactNode } from "react";
import type { StudentListProps, Student, AuthProps } from "@/lib/screen-data";
import type { Wilayah } from "@/lib/wilayah";
import { useState, useEffect, useRef } from "react";
import { Copy } from "lucide-react";
import { useActionForm, useAppRouter } from "@/lib/api-client";
import toast from "react-hot-toast";
import {
    getProvinsi,
    getKabupaten,
    getKecamatan,
    getDesa,
} from "@/lib/wilayah";

export default function SiswaView({ siswas, kelasList = [], filters, auth }: StudentListProps & AuthProps) {
    const router = useAppRouter();
    const isAdmin = auth.user.role === "admin";
    const [showModal, setShowModal] = useState(false);
    const [editData, setEditData] = useState<Student | null>(null);
    const [search, setSearch] = useState(filters.search || "");
    const [kelasFilter, setKelasFilter] = useState(filters.kelas || "");
    const [jkFilter, setJkFilter] = useState(filters.jk || "");
    const [statusFilter, setStatusFilter] = useState(filters.status || "");

    const [provinsiList, setProvinsiList] = useState<Wilayah[]>([]);
    const [kabupatenList, setKabupatenList] = useState<Wilayah[]>([]);
    const [kecamatanList, setKecamatanList] = useState<Wilayah[]>([]);
    const [desaList, setDesaList] = useState<Wilayah[]>([]);

    const salin = (teks: string | null) => {
        if (teks === null) return;
        navigator.clipboard
            .writeText(teks)
            .then(() => {
                toast.success("Tersalin!");
            })
            .catch(() => {
                toast.error("Gagal menyalin.");
            });
    };

    const prodiList = [
        "Rekayasa Perangkat Lunak",
        "Teknik Komputer dan Jaringan",
    ];

    const { data, setData, post, put, reset, processing } = useActionForm({
        nis: "",
        jenis_kelamin: "",
        nik: "",
        nama_lengkap: "",
        tempat_lahir: "",
        tanggal_lahir: "",
        alamat: "",
        desa: "",
        kecamatan: "",
        kabupaten: "",
        provinsi: "",
        program_studi: "",
        kelas: "",
        angkatan: "",
        tahun_masuk: "" as string | number,
        nomor_hp: "",
        status: "aktif",
        nama_ayah: "",
        nik_ayah: "",
        pekerjaan_ayah: "",
        nama_ibu: "",
        nik_ibu: "",
        pekerjaan_ibu: "",
        no_hp_orang_tua: "",
        password: "",
    });

    useEffect(() => {
        getProvinsi()
            .then(setProvinsiList)
            .catch(() => {});
    }, []);

    const handleProvinsiChange = (nama: string) => {
        setData("provinsi", nama);
        const prov = provinsiList.find((p) => p.name === nama);
        if (prov) {
            getKabupaten(prov.id)
                .then((res) => {
                    setKabupatenList(res);
                    setKecamatanList([]);
                    setDesaList([]);
                    setData((prev) => ({
                        ...prev,
                        kabupaten: "",
                        kecamatan: "",
                        desa: "",
                    }));
                })
                .catch(() => toast.error("Gagal memuat data kabupaten."));
        }
    };

    const handleKabupatenChange = (nama: string) => {
        setData("kabupaten", nama);
        const kab = kabupatenList.find((k) => k.name === nama);
        if (kab) {
            getKecamatan(kab.id)
                .then((res) => {
                    setKecamatanList(res);
                    setDesaList([]);
                    setData((prev) => ({ ...prev, kecamatan: "", desa: "" }));
                })
                .catch(() => toast.error("Gagal memuat data kecamatan."));
        }
    };

    const handleKecamatanChange = (nama: string) => {
        setData("kecamatan", nama);
        const kec = kecamatanList.find((k) => k.name === nama);
        if (kec) {
            getDesa(kec.id)
                .then(setDesaList)
                .catch(() => toast.error("Gagal memuat data desa."));
        }
    };

    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => {
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    }, []);

    const filtersKey = `${filters.search || ""}|${filters.kelas || ""}|${filters.jk || ""}|${filters.status || ""}`;
    const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey);
    if (prevFiltersKey !== filtersKey) {
        setPrevFiltersKey(filtersKey);
        setSearch(filters.search || "");
        setKelasFilter(filters.kelas || "");
        setJkFilter(filters.jk || "");
        setStatusFilter(filters.status || "");
    }

    const applyFilters = (next: { search?: string; kelas?: string; jk?: string; status?: string }) => {
        router.get(
            "/siswa",
            {
                search: next.search ?? search,
                kelas: next.kelas ?? kelasFilter,
                jk: next.jk ?? jkFilter,
                status: next.status ?? statusFilter,
            },
            { preserveState: true, replace: true },
        );
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => {
            applyFilters({ search: value });
        }, 300);
    };

    const openCreate = () => {
        reset();
        setEditData(null);
        setShowModal(true);
    };
    const openEdit = (siswa: Student) => {
        setEditData(siswa);
        setData({
            nis: siswa.nis || "",
            jenis_kelamin: siswa.jenis_kelamin || "",
            nik: siswa.nik || "",
            nama_lengkap: siswa.nama_lengkap,
            tempat_lahir: siswa.tempat_lahir || "",
            tanggal_lahir: siswa.tanggal_lahir || "",
            alamat: siswa.alamat || "",
            desa: siswa.desa || "",
            kecamatan: siswa.kecamatan || "",
            kabupaten: siswa.kabupaten || "",
            provinsi: siswa.provinsi || "",
            program_studi: siswa.program_studi || "",
            kelas: siswa.kelas || "",
            angkatan: siswa.angkatan || "",
            tahun_masuk: siswa.tahun_masuk || "",
            nomor_hp: siswa.nomor_hp || "",
            status: siswa.status || "aktif",
            nama_ayah: siswa.nama_ayah || "",
            nik_ayah: siswa.nik_ayah || "",
            pekerjaan_ayah: siswa.pekerjaan_ayah || "",
            nama_ibu: siswa.nama_ibu || "",
            nik_ibu: siswa.nik_ibu || "",
            pekerjaan_ibu: siswa.pekerjaan_ibu || "",
            no_hp_orang_tua: siswa.no_hp_orang_tua || "",
            password: "",
        });
        setShowModal(true);
    };
    const closeModal = () => {
        setShowModal(false);
        reset();
    };
    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (editData) {
            put(`/siswa/${editData.id}`, {
                onSuccess: () => {
                    closeModal();
                    toast.success("Siswa berhasil diupdate!");
                },
                onError: () => toast.error("Gagal mengupdate siswa."),
            });
        } else {
            post("/siswa", {
                onSuccess: () => {
                    closeModal();
                    toast.success("Siswa berhasil ditambah!");
                },
                onError: () => toast.error("Gagal menambah siswa."),
            });
        }
    };
    const handleDelete = (id: string, nama: string) => {
        if (confirm(`Hapus siswa "${nama}"?`)) {
            router.delete(`/siswa/${id}`, {
                onSuccess: () => toast.success("Siswa berhasil dihapus!"),
                onError: () => toast.error("Gagal menghapus siswa."),
            });
        }
    };

    const formatTgl = (tgl: string | null | undefined) => {
        if (!tgl) return null;
        return new Date(tgl).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };

    return (
        <>
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-slate-800">
                        Data Siswa
                    </h2>
                    {isAdmin && (
                        <button
                            onClick={openCreate}
                            className="bg-gradient-to-r from-brand to-brand-highlight text-white px-4 py-2 rounded-2xl text-sm font-semibold shadow-lg hover:scale-[1.02] hover:shadow-xl transition"
                        >
                            + Tambah
                        </button>
                    )}
                </div>

                <div className="space-y-2 mb-4">
                    <input
                        type="text"
                        placeholder="Cari nama atau NISN..."
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="w-full border border-slate-200 rounded-2xl px-5 py-3 text-sm focus:border-brand focus:ring-4 focus:ring-violet-100 outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                            aria-label="Filter kelas"
                            value={kelasFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setKelasFilter(val);
                                applyFilters({ kelas: val });
                            }}
                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand"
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
                        <select
                            aria-label="Filter jenis kelamin"
                            value={jkFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setJkFilter(val);
                                applyFilters({ jk: val });
                            }}
                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand"
                        >
                            <option value="">Semua JK</option>
                            <option value="laki-laki">Laki-laki</option>
                            <option value="perempuan">Perempuan</option>
                            <option value="kosong">Belum Diisi</option>
                        </select>
                        <select
                            aria-label="Filter status siswa"
                            value={statusFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setStatusFilter(val);
                                applyFilters({ status: val });
                            }}
                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none focus:border-brand"
                        >
                            <option value="">Semua Status</option>
                            <option value="aktif">Aktif</option>
                            <option value="tidak aktif">Tidak Aktif</option>
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {siswas.data.length === 0 && (
                        <p className="text-center text-slate-400 py-10 sm:col-span-2">
                            Tidak ada data siswa
                        </p>
                    )}
                    {siswas.data.map((siswa) => (
                        <div
                            key={siswa.id}
                            className="rounded-[30px] border border-violet-100 bg-white p-4 shadow-2xl hover:shadow-xl transition-shadow"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs bg-brand/10 text-brand px-2.5 py-1 rounded-full font-medium">
                                        {siswa.nis}
                                    </span>
                                    <span
                                        className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                                            siswa.status === "aktif"
                                                ? "bg-emerald-50 text-emerald-600"
                                                : "bg-red-50 text-red-500"
                                        }`}
                                    >
                                        {siswa.status?.charAt(0).toUpperCase() +
                                            siswa.status?.slice(1)}
                                    </span>
                                </div>
                                {isAdmin && (
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => openEdit(siswa)}
                                            className="bg-slate-100 px-2.5 py-1 rounded-lg text-xs hover:bg-brand/10 hover:text-brand transition"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() =>
                                                handleDelete(
                                                    siswa.id,
                                                    siswa.nama_lengkap,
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
                                {siswa.nama_lengkap}
                            </h3>
                            <div className="text-[11px] text-slate-500 space-y-0.5">
                                {siswa.kelas && (
                                    <Row label="Kelas" value={siswa.kelas} />
                                )}
                                {siswa.nik && (
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">
                                            NIK
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-600">
                                                {siswa.nik}
                                            </span>
                                            <button
                                                onClick={() => salin(siswa.nik)}
                                                className="text-slate-400 hover:text-brand"
                                                aria-label="Salin NIK"
                                            >
                                                <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {(siswa.tempat_lahir ||
                                    siswa.tanggal_lahir) && (
                                    <Row
                                        label="TTL"
                                        value={`${siswa.tempat_lahir || "-"}, ${formatTgl(siswa.tanggal_lahir) || "-"}`}
                                    />
                                )}
                                {siswa.jenis_kelamin && (
                                    <Row
                                        label="JK"
                                        value={
                                            siswa.jenis_kelamin === "laki-laki"
                                                ? "Laki-laki"
                                                : "Perempuan"
                                        }
                                    />
                                )}
                                {siswa.program_studi && (
                                    <Row
                                        label="Jurusan"
                                        value={siswa.program_studi}
                                    />
                                )}
                                {siswa.angkatan && (
                                    <Row
                                        label="Angkatan"
                                        value={siswa.angkatan}
                                    />
                                )}
                                {siswa.tahun_masuk && (
                                    <Row
                                        label="Tahun Masuk"
                                        value={siswa.tahun_masuk}
                                    />
                                )}
                                {siswa.nomor_hp && (
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">
                                            HP
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-600">
                                                {siswa.nomor_hp}
                                            </span>
                                            <button
                                                onClick={() =>
                                                    salin(siswa.nomor_hp)
                                                }
                                                className="text-slate-400 hover:text-brand"
                                                aria-label="Salin nomor HP"
                                            >
                                                <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Pagination */}
                {siswas.last_page > 1 && (
                    <div className="flex items-center justify-between mt-4">
                        <button
                            onClick={() =>
                                router.get(
                                    siswas.prev_page_url,
                                    {},
                                    { preserveState: true },
                                )
                            }
                            disabled={!siswas.prev_page_url}
                            className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-brand to-brand-highlight text-white shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Prev
                        </button>
                        <span className="text-xs text-slate-400">
                            Halaman {siswas.current_page} dari{" "}
                            {siswas.last_page}
                        </span>
                        <button
                            onClick={() =>
                                router.get(
                                    siswas.next_page_url,
                                    {},
                                    { preserveState: true },
                                )
                            }
                            disabled={!siswas.next_page_url}
                            className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-brand to-brand-highlight text-white shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </div>
                )}

                {showModal && isAdmin && (
                    <div className="fixed inset-0 z-50 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4">
                            <div
                                className="fixed inset-0 bg-black/50"
                                onClick={closeModal}
                            ></div>
                            <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-sm md:max-w-5xl p-6 border border-violet-100 my-4">
                                <h3 className="font-semibold text-lg mb-4">
                                    {editData ? "Edit" : "Tambah"} Siswa
                                </h3>
                                <form
                                    onSubmit={submit}
                                    className="space-y-3 max-h-[70vh] md:max-h-[80vh] overflow-y-auto pr-1"
                                >
                                    <div className="md:grid md:grid-rows-9 md:grid-flow-col md:auto-cols-fr md:gap-x-4 md:gap-y-3 space-y-3 md:space-y-0">
                                        <input
                                            type="text"
                                            placeholder="NISN *"
                                            value={data.nis}
                                            onChange={(e) =>
                                                setData("nis", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                            required
                                            disabled={!!editData}
                                        />
                                        <input
                                            type="text"
                                            placeholder="NIK"
                                            value={data.nik}
                                            onChange={(e) =>
                                                setData("nik", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Nama Lengkap"
                                            value={data.nama_lengkap}
                                            onChange={(e) =>
                                                setData(
                                                    "nama_lengkap",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Tempat Lahir"
                                            value={data.tempat_lahir}
                                            onChange={(e) =>
                                                setData(
                                                    "tempat_lahir",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="date"
                                            value={data.tanggal_lahir}
                                            onChange={(e) =>
                                                setData(
                                                    "tanggal_lahir",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <select
                                            value={data.jenis_kelamin}
                                            onChange={(e) =>
                                                setData(
                                                    "jenis_kelamin",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                            required
                                        >
                                            <option value="">
                                                Jenis Kelamin *
                                            </option>
                                            <option value="laki-laki">
                                                Laki-laki
                                            </option>
                                            <option value="perempuan">
                                                Perempuan
                                            </option>
                                        </select>
                                        <input
                                            type="text"
                                            placeholder="Alamat"
                                            value={data.alamat}
                                            onChange={(e) =>
                                                setData(
                                                    "alamat",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />

                                        <select
                                            value={data.provinsi}
                                            onChange={(e) =>
                                                handleProvinsiChange(
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none capitalize"
                                        >
                                            <option value="">Provinsi</option>
                                            {provinsiList.map((p) => (
                                                <option
                                                    key={p.id}
                                                    value={p.name}
                                                >
                                                    {p.name}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={data.kabupaten}
                                            onChange={(e) =>
                                                handleKabupatenChange(
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none capitalize"
                                            disabled={!data.provinsi}
                                        >
                                            <option value="">Kabupaten</option>
                                            {kabupatenList.map((k) => (
                                                <option
                                                    key={k.id}
                                                    value={k.name}
                                                >
                                                    {k.name}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={data.kecamatan}
                                            onChange={(e) =>
                                                handleKecamatanChange(
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none capitalize"
                                            disabled={!data.kabupaten}
                                        >
                                            <option value="">Kecamatan</option>
                                            {kecamatanList.map((k) => (
                                                <option
                                                    key={k.id}
                                                    value={k.name}
                                                >
                                                    {k.name}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={data.desa}
                                            onChange={(e) =>
                                                setData("desa", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none capitalize"
                                            disabled={!data.kecamatan}
                                        >
                                            <option value="">Desa</option>
                                            {desaList.map((d) => (
                                                <option
                                                    key={d.id}
                                                    value={d.name}
                                                >
                                                    {d.name}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={data.program_studi}
                                            onChange={(e) =>
                                                setData(
                                                    "program_studi",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                        >
                                            <option value="">Jurusan</option>
                                            {prodiList.map((p) => (
                                                <option key={p} value={p}>
                                                    {p}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            placeholder="Kelas"
                                            value={data.kelas}
                                            onChange={(e) =>
                                                setData("kelas", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Angkatan"
                                            value={data.angkatan}
                                            onChange={(e) =>
                                                setData(
                                                    "angkatan",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Tahun Masuk"
                                            value={data.tahun_masuk}
                                            onChange={(e) =>
                                                setData(
                                                    "tahun_masuk",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Nomor HP"
                                            value={data.nomor_hp}
                                            onChange={(e) =>
                                                setData(
                                                    "nomor_hp",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <select
                                            value={data.status}
                                            onChange={(e) =>
                                                setData(
                                                    "status",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                        >
                                            <option value="aktif">Aktif</option>
                                            <option value="tidak aktif">
                                                Tidak Aktif
                                            </option>
                                        </select>
                                        <input
                                            type="text"
                                            placeholder="Nama Ayah"
                                            value={data.nama_ayah}
                                            onChange={(e) =>
                                                setData(
                                                    "nama_ayah",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="NIK Ayah"
                                            value={data.nik_ayah}
                                            onChange={(e) =>
                                                setData(
                                                    "nik_ayah",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Pekerjaan Ayah"
                                            value={data.pekerjaan_ayah}
                                            onChange={(e) =>
                                                setData(
                                                    "pekerjaan_ayah",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Nama Ibu"
                                            value={data.nama_ibu}
                                            onChange={(e) =>
                                                setData(
                                                    "nama_ibu",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="NIK Ibu"
                                            value={data.nik_ibu}
                                            onChange={(e) =>
                                                setData(
                                                    "nik_ibu",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Pekerjaan Ibu"
                                            value={data.pekerjaan_ibu}
                                            onChange={(e) =>
                                                setData(
                                                    "pekerjaan_ibu",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="No HP Orang Tua"
                                            value={data.no_hp_orang_tua}
                                            onChange={(e) =>
                                                setData(
                                                    "no_hp_orang_tua",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                        />
                                        {!editData && (
                                            <input
                                                type="password"
                                                placeholder="Password"
                                                value={data.password}
                                                onChange={(e) =>
                                                    setData(
                                                        "password",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                                required
                                            />
                                        )}
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={closeModal}
                                            className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm hover:bg-slate-50 transition"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className="flex-1 bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-sm font-semibold shadow-lg transition disabled:opacity-50"
                                        >
                                            {editData ? "Update" : "Simpan"}
                                        </button>
                                    </div>
                                </form>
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

