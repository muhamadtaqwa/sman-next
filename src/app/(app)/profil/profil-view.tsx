"use client";

import type { FormEvent } from "react";
import type { AuthProps } from "@/lib/screen-data";
import type { Wilayah } from "@/lib/wilayah";
import { useState, useEffect } from "react";
import { useActionForm, useAppRouter } from "@/lib/api-client";
import toast from "react-hot-toast";
import { FadeUp } from "@/components/motion";
import {
    Eye,
    EyeOff,
    KeyRound,
    LogOut,
    Pencil,
    ShieldCheck,
    User,
    Users,
} from "lucide-react";
import {
    getProvinsi,
    getKabupaten,
    getKecamatan,
    getDesa,
} from "@/lib/wilayah";

export default function ProfilView({ auth }: AuthProps) {
    const router = useAppRouter();
    const user = auth.user;
    const profil = user.guru || user.siswa;
    const [showModal, setShowModal] = useState(false);
    const [showAdminPassword, setShowAdminPassword] = useState(false);
    const [selfPassword, setSelfPassword] = useState("");
    const [showSelfPassword, setShowSelfPassword] = useState(false);
    const [selfPasswordSaving, setSelfPasswordSaving] = useState(false);

    const [provinsiList, setProvinsiList] = useState<Wilayah[]>([]);
    const [kabupatenList, setKabupatenList] = useState<Wilayah[]>([]);
    const [kecamatanList, setKecamatanList] = useState<Wilayah[]>([]);
    const [desaList, setDesaList] = useState<Wilayah[]>([]);

    const initialData = () => {
        if (user.role === "guru") {
            return {
                nama_lengkap: profil?.nama_lengkap || "",
                nik: profil?.nik || "",
                tempat_lahir: profil?.tempat_lahir || "",
                tanggal_lahir: profil?.tanggal_lahir || "",
                jenis_kelamin: profil?.jenis_kelamin || "",
                pendidikan_terakhir: user.guru?.pendidikan_terakhir || "",
                alamat: profil?.alamat || "",
                nomor_hp: profil?.nomor_hp || "",
                password: "",
            };
        }
        if (user.role === "siswa") {
            return {
                nama_lengkap: profil?.nama_lengkap || "",
                nik: profil?.nik || "",
                tempat_lahir: profil?.tempat_lahir || "",
                tanggal_lahir: profil?.tanggal_lahir || "",
                jenis_kelamin: profil?.jenis_kelamin || "",
                alamat: profil?.alamat || "",
                desa: user.siswa?.desa || "",
                kecamatan: user.siswa?.kecamatan || "",
                kabupaten: user.siswa?.kabupaten || "",
                provinsi: user.siswa?.provinsi || "",
                kelas: user.siswa?.kelas || "",
                angkatan: user.siswa?.angkatan || "",
                nomor_hp: profil?.nomor_hp || "",
                nama_ayah: user.siswa?.nama_ayah || "",
                nik_ayah: user.siswa?.nik_ayah || "",
                pekerjaan_ayah: user.siswa?.pekerjaan_ayah || "",
                nama_ibu: user.siswa?.nama_ibu || "",
                nik_ibu: user.siswa?.nik_ibu || "",
                pekerjaan_ibu: user.siswa?.pekerjaan_ibu || "",
                no_hp_orang_tua: user.siswa?.no_hp_orang_tua || "",
                password: "",
            };
        }
        return { nama_lengkap: "", password: "" };
    };

    type ProfileForm = { [Field in keyof ReturnType<typeof initialData>]?: string };
    const { data, setData, put, processing } = useActionForm<ProfileForm>(initialData());
    const passwordForm = useActionForm({ username: "", password_baru: "" });

    useEffect(() => {
        if (user.role !== "siswa") return;
        getProvinsi()
            .then(setProvinsiList)
            .catch(() => {});
    }, [user.role]);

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

    const formatTgl = (tgl: string | null | undefined) => {
        if (!tgl) return "-";
        const parsed = new Date(tgl.includes("T") ? tgl : tgl + "T12:00:00Z");
        if (Number.isNaN(parsed.getTime())) return "-";
        return parsed.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Jakarta",
        });
    };

    const handleLogout = () => {
        router.post("/logout");
    };

    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        put("/profil", {
            onSuccess: () => {
                setShowModal(false);
                toast.success("Profil berhasil diperbarui!");
            },
            onError: () => toast.error("Gagal memperbarui profil."),
        });
    };

    const formatError = (errs: Record<string, string>, fallback: string) =>
        Object.values(errs ?? {}).filter(Boolean).join(" ") || fallback;

    const handleGantiPassword = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        passwordForm.post("/profil/ganti-password", {
            onSuccess: () => {
                passwordForm.reset();
                setShowAdminPassword(false);
                toast.success("Password berhasil diubah!");
            },
            onError: (errs) => toast.error(formatError(errs, "Gagal mengubah password.")),
        });
    };

    const handleSelfPassword = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selfPassword.trim()) {
            toast.error("Masukkan password baru.");
            return;
        }
        setSelfPasswordSaving(true);
        router.put(
            "/profil",
            { ...data, password: selfPassword },
            {
                onSuccess: () => {
                    setSelfPassword("");
                    setShowSelfPassword(false);
                    toast.success("Password berhasil diubah!");
                },
                onError: (errs) => toast.error(formatError(errs, "Gagal mengubah password.")),
                onFinish: () => setSelfPasswordSaving(false),
            },
        );
    };

    const roleLabel =
        user.role === "guru" ? "Guru" : user.role === "siswa" ? "Siswa" : "Admin";
    const jkLabel =
        profil?.jenis_kelamin === "laki-laki"
            ? "Laki-laki"
            : profil?.jenis_kelamin === "perempuan"
              ? "Perempuan"
              : "-";
    const alamatLengkap = [
        profil?.alamat,
        user.siswa?.desa,
        user.siswa?.kecamatan,
        user.siswa?.kabupaten,
        user.siswa?.provinsi,
    ]
        .filter(Boolean)
        .join(", ");

    return (
        <>
            <div className="max-w-5xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Kolom Kiri: Kartu Identitas */}
                    <FadeUp className="lg:col-span-4 lg:sticky lg:top-6 rounded-2xl overflow-hidden border border-violet-100 bg-white shadow-sm">
                        <div className="h-20 bg-gradient-to-r from-brand to-brand-highlight" />
                        <div className="px-5 pb-4 text-center">
                            <div className="-mt-10 mx-auto h-20 w-20 rounded-full bg-white p-1 shadow-md">
                                <div className="h-full w-full rounded-full bg-gradient-to-br from-brand to-brand-highlight flex items-center justify-center text-3xl font-bold text-white">
                                    {profil?.nama_lengkap?.charAt(0)?.toUpperCase() || "A"}
                                </div>
                            </div>
                            <h1 className="mt-3 font-bold text-base text-slate-800 leading-snug">
                                {profil?.nama_lengkap || "Admin Sekolah"}
                            </h1>
                            <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                                    {roleLabel}
                                </span>
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-mono text-slate-600">
                                    {user.username}
                                </span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-2 text-left">
                                {user.role === "siswa" && (
                                    <>
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                                NIS
                                            </p>
                                            <p className="mt-0.5 text-xs font-bold text-brand truncate">
                                                {user.siswa?.nis || "-"}
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                                Kelas
                                            </p>
                                            <p className="mt-0.5 text-xs font-bold text-slate-700 truncate">
                                                {user.siswa?.kelas || "-"}
                                            </p>
                                        </div>
                                    </>
                                )}
                                {user.role === "guru" && (
                                    <>
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                                NIK
                                            </p>
                                            <p className="mt-0.5 text-xs font-bold text-slate-700 truncate">
                                                {profil?.nik || "-"}
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                                Status
                                            </p>
                                            <p className="mt-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 capitalize truncate">
                                                {profil?.status || "Aktif"}
                                            </p>
                                        </div>
                                    </>
                                )}
                                {user.role === "admin" && (
                                    <div className="col-span-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-center">
                                        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                            Akses
                                        </p>
                                        <p className="mt-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center gap-1">
                                            <ShieldCheck className="w-3.5 h-3.5" />
                                            Penuh
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 transition"
                                >
                                    <LogOut className="w-4 h-4" />
                                    Logout
                                </button>
                            </div>
                        </div>
                    </FadeUp>

                    {/* Kolom Kanan: Detail & Keamanan */}
                    <div className="lg:col-span-8 space-y-4">
                        {(user.role === "guru" || user.role === "siswa") && (
                            <FadeUp delay={0.05} className="rounded-2xl border border-violet-100 bg-white px-5 py-3.5 shadow-sm">
                                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                                    <h2 className="font-bold text-sm text-slate-700 inline-flex items-center gap-2">
                                        <User className="w-4 h-4 text-brand" />
                                        Informasi Profil
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(true)}
                                        className="inline-flex items-center gap-1.5 bg-gradient-to-r from-brand to-brand-highlight text-white px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
                                    >
                                        <Pencil className="w-3.5 h-3.5" />
                                        Edit
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                                    {user.role === "siswa" && (
                                        <InfoItem label="NIK" value={profil?.nik} />
                                    )}
                                    <InfoItem
                                        label="Tempat, Tanggal Lahir"
                                        value={
                                            profil?.tempat_lahir || profil?.tanggal_lahir
                                                ? `${profil?.tempat_lahir || "-"}, ${formatTgl(profil?.tanggal_lahir)}`
                                                : "-"
                                        }
                                    />
                                    <InfoItem label="Jenis Kelamin" value={jkLabel} />
                                    <InfoItem label="Nomor HP" value={profil?.nomor_hp} />
                                    {user.role === "guru" && (
                                        <>
                                            <InfoItem
                                                label="Pendidikan Terakhir"
                                                value={user.guru?.pendidikan_terakhir}
                                            />
                                            <InfoItem
                                                label="Status Kepegawaian"
                                                value={user.guru?.status_kepegawaian}
                                            />
                                            <InfoItem
                                                label="Tanggal Mulai Tugas"
                                                value={formatTgl(user.guru?.tanggal_mulai_tugas)}
                                            />
                                        </>
                                    )}
                                    {user.role === "siswa" && (
                                        <>
                                            <InfoItem label="Angkatan" value={user.siswa?.angkatan} />
                                            <InfoItem
                                                label="Tahun Masuk"
                                                value={
                                                    user.siswa?.tahun_masuk != null
                                                        ? String(user.siswa.tahun_masuk)
                                                        : null
                                                }
                                            />
                                            <InfoItem
                                                label="Status"
                                                value={
                                                    user.siswa?.status
                                                        ? user.siswa.status.charAt(0).toUpperCase() + user.siswa.status.slice(1)
                                                        : "-"
                                                }
                                            />
                                        </>
                                    )}
                                    <div className="sm:col-span-2">
                                        <InfoItem label="Alamat" value={alamatLengkap} />
                                    </div>
                                </div>

                                {user.role === "siswa" && (
                                    <div className="mt-4 pt-3 border-t border-slate-100">
                                        <h3 className="font-bold text-xs text-slate-700 inline-flex items-center gap-1.5 mb-3">
                                            <Users className="w-3.5 h-3.5 text-brand" />
                                            Data Orang Tua
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3">
                                            <InfoItem label="Nama Ayah" value={user.siswa?.nama_ayah} />
                                            <InfoItem label="NIK Ayah" value={user.siswa?.nik_ayah} />
                                            <InfoItem label="Pekerjaan Ayah" value={user.siswa?.pekerjaan_ayah} />
                                            <InfoItem label="Nama Ibu" value={user.siswa?.nama_ibu} />
                                            <InfoItem label="NIK Ibu" value={user.siswa?.nik_ibu} />
                                            <InfoItem label="Pekerjaan Ibu" value={user.siswa?.pekerjaan_ibu} />
                                            <div className="sm:col-span-3">
                                                <InfoItem
                                                    label="No. HP Orang Tua"
                                                    value={user.siswa?.no_hp_orang_tua}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </FadeUp>
                        )}

                        {(user.role === "guru" || user.role === "siswa") && (
                            <FadeUp delay={0.1} className="rounded-2xl border border-violet-100 bg-white px-5 py-3.5 shadow-sm">
                                <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-100">
                                    <KeyRound className="w-4 h-4 text-brand" />
                                    <h2 className="font-bold text-sm text-slate-700">
                                        Ganti Password
                                    </h2>
                                </div>
                                <form onSubmit={handleSelfPassword} className="flex flex-col sm:flex-row gap-2.5">
                                    <div className="relative flex-1">
                                        <input
                                            type={showSelfPassword ? "text" : "password"}
                                            placeholder="Masukkan password baru"
                                            value={selfPassword}
                                            onChange={(e) => setSelfPassword(e.target.value)}
                                            className="w-full border border-slate-200 rounded-2xl pl-4 pr-10 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowSelfPassword((v) => !v)}
                                            aria-label={showSelfPassword ? "Sembunyikan password" : "Lihat password"}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        >
                                            {showSelfPassword ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={selfPasswordSaving}
                                        className="bg-gradient-to-r from-brand to-brand-highlight text-white px-5 py-2 rounded-xl text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-50 shrink-0"
                                    >
                                        {selfPasswordSaving ? "Menyimpan..." : "Simpan Password"}
                                    </button>
                                </form>
                            </FadeUp>
                        )}

                        {user.role === "admin" && (
                            <FadeUp delay={0.05} className="rounded-2xl border border-violet-100 bg-white px-5 py-4 shadow-sm">
                                <div className="pb-3 mb-3 border-b border-slate-100">
                                    <h2 className="font-bold text-sm text-slate-700 inline-flex items-center gap-2">
                                        <KeyRound className="w-4 h-4 text-brand" />
                                        Ganti Password User
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Reset password untuk akun admin, guru, atau siswa berdasarkan username / NIS.
                                    </p>
                                </div>
                                <form onSubmit={handleGantiPassword} className="space-y-3">
                                    <div>
                                        <label
                                            htmlFor="reset-username"
                                            className="block text-xs font-semibold text-slate-600 mb-1"
                                        >
                                            Username / NIS
                                        </label>
                                        <input
                                            id="reset-username"
                                            type="text"
                                            placeholder="Contoh: admin, guru, atau NIS siswa"
                                            value={passwordForm.data.username}
                                            onChange={(e) =>
                                                passwordForm.setData("username", e.target.value)
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="reset-password"
                                            className="block text-xs font-semibold text-slate-600 mb-1"
                                        >
                                            Password Baru
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="reset-password"
                                                type={showAdminPassword ? "text" : "password"}
                                                placeholder="Masukkan password baru"
                                                value={passwordForm.data.password_baru}
                                                onChange={(e) =>
                                                    passwordForm.setData(
                                                        "password_baru",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl pl-4 pr-10 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-violet-100"
                                                required
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowAdminPassword((v) => !v)}
                                                aria-label={showAdminPassword ? "Sembunyikan password" : "Lihat password"}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                            >
                                                {showAdminPassword ? (
                                                    <EyeOff className="w-4 h-4" />
                                                ) : (
                                                    <Eye className="w-4 h-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={passwordForm.processing}
                                        className="w-full sm:w-auto bg-gradient-to-r from-brand to-brand-highlight text-white px-6 py-2 rounded-xl text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
                                    >
                                        {passwordForm.processing ? "Menyimpan..." : "Simpan Password"}
                                    </button>
                                </form>
                            </FadeUp>
                        )}
                    </div>
                </div>

                {showModal && (
                    <div className="fixed inset-0 z-50 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4">
                            <div
                                className="fixed inset-0 bg-black/50"
                                onClick={() => setShowModal(false)}
                            ></div>
                            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-5 border border-violet-100 my-4">
                                <h3 className="font-semibold text-lg mb-4">
                                    Edit Profil
                                </h3>
                                <form
                                    onSubmit={submit}
                                    className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1"
                                >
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
                                    {user.role === "guru" && (
                                        <>
                                            <input
                                                type="text"
                                                placeholder="NIK"
                                                value={data.nik}
                                                onChange={(e) =>
                                                    setData(
                                                        "nik",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                            />
                                            <div className="grid grid-cols-2 gap-2">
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
                                            </div>
                                            <select
                                                value={data.jenis_kelamin}
                                                onChange={(e) =>
                                                    setData(
                                                        "jenis_kelamin",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                            >
                                                <option value="">
                                                    Pilih Jenis Kelamin
                                                </option>
                                                <option value="laki-laki">
                                                    Laki-laki
                                                </option>
                                                <option value="perempuan">
                                                    Perempuan
                                                </option>
                                            </select>
                                            <select
                                                value={data.pendidikan_terakhir}
                                                onChange={(e) =>
                                                    setData(
                                                        "pendidikan_terakhir",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                            >
                                                <option value="">
                                                    Pendidikan Terakhir
                                                </option>
                                                <option value="SMA/Sederajat">
                                                    SMA/Sederajat
                                                </option>
                                                <option value="D1">D1</option>
                                                <option value="D2">D2</option>
                                                <option value="D3">D3</option>
                                                <option value="S1">S1</option>
                                                <option value="S2">S2</option>
                                                <option value="S3">S3</option>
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
                                        </>
                                    )}
                                    {user.role === "siswa" && (
                                        <>
                                            <input
                                                type="text"
                                                placeholder="NIK"
                                                value={data.nik}
                                                onChange={(e) =>
                                                    setData(
                                                        "nik",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                            />
                                            <div className="grid grid-cols-2 gap-2">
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
                                            </div>
                                            <select
                                                value={data.jenis_kelamin}
                                                onChange={(e) =>
                                                    setData(
                                                        "jenis_kelamin",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                            >
                                                <option value="">
                                                    Pilih Jenis Kelamin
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
                                                <option value="">
                                                    Provinsi
                                                </option>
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
                                                <option value="">
                                                    Kabupaten
                                                </option>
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
                                                <option value="">
                                                    Kecamatan
                                                </option>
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
                                                    setData(
                                                        "desa",
                                                        e.target.value,
                                                    )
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
                                            <input
                                                type="text"
                                                placeholder="Kelas"
                                                value={data.kelas}
                                                onChange={(e) =>
                                                    setData(
                                                        "kelas",
                                                        e.target.value,
                                                    )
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
                                            <hr className="border-slate-100" />
                                            <p className="text-xs font-semibold text-slate-500">
                                                Data Orang Tua
                                            </p>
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
                                            <div className="grid grid-cols-2 gap-2">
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
                                            </div>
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
                                            <div className="grid grid-cols-2 gap-2">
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
                                            </div>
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
                                        </>
                                    )}
                                    <div className="flex gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowModal(false)}
                                            className="flex-1 border border-slate-200 py-2.5 rounded-2xl text-sm"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className="flex-1 bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-sm font-semibold"
                                        >
                                            Simpan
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

const InfoItem = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
            {label}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-slate-700 break-words">
            {value || "-"}
        </p>
    </div>
);

