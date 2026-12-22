import type { FormEvent, ReactNode } from "react";
import type { Teacher, AuthProps } from "@/lib/screen-data";
import { useState } from "react";
import { Copy } from "lucide-react";
import { usePage, useForm, router } from "@/lib/navigation";
import toast from "react-hot-toast";
import AppLayout from "@/Layouts/AppLayout";

export default function Index() {
    const { gurus, auth } = usePage<{ gurus: Teacher[] } & AuthProps>().props;
    const isAdmin = auth.user.role === "admin";
    const [showModal, setShowModal] = useState(false);
    const [editData, setEditData] = useState<Teacher | null>(null);
    const [search, setSearch] = useState("");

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

    const { data, setData, post, put, reset, processing } = useForm({
        username: "",
        nik: "",
        nama_lengkap: "",
        tempat_lahir: "",
        tanggal_lahir: "",
        jenis_kelamin: "",
        pendidikan_terakhir: "",
        alamat: "",
        status: "aktif",
        status_kepegawaian: "",
        tanggal_mulai_tugas: "",
        nomor_hp: "",
        password: "",
    });

    const openCreate = () => {
        reset();
        setEditData(null);
        setShowModal(true);
    };
    const openEdit = (u: Teacher) => {
        setEditData(u);
        setData({
            username: u.user?.username || "",
            nik: u.nik || "",
            nama_lengkap: u.nama_lengkap,
            tempat_lahir: u.tempat_lahir || "",
            tanggal_lahir: u.tanggal_lahir || "",
            jenis_kelamin: u.jenis_kelamin || "",
            pendidikan_terakhir: u.pendidikan_terakhir || "",
            alamat: u.alamat || "",
            status: u.status || "aktif",
            status_kepegawaian: u.status_kepegawaian || "",
            tanggal_mulai_tugas: u.tanggal_mulai_tugas || "",
            nomor_hp: u.nomor_hp || "",
            password: "",
        });
        setShowModal(true);
    };
    const closeModal = () => {
        setShowModal(false);
        reset();
    };
    const formatError = (errs: Record<string, string>, fallback: string) =>
        Object.values(errs ?? {}).filter(Boolean).join(" ") || fallback;
    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        editData
            ? put(`/guru/${editData.id}`, {
                  onSuccess: () => {
                      closeModal();
                      toast.success("Guru berhasil diupdate!");
                  },
                  onError: (errs) => toast.error(formatError(errs, "Gagal mengupdate guru.")),
              })
            : post("/guru", {
                  onSuccess: () => {
                      closeModal();
                      toast.success("Guru berhasil ditambah!");
                  },
                  onError: (errs) => toast.error(formatError(errs, "Gagal menambah guru.")),
              });
    };
    const handleDelete = (id: string, nama: string) => {
        if (confirm(`Hapus guru "${nama}"?`)) {
            router.delete(`/guru/${id}`, {
                onSuccess: () => toast.success("Guru berhasil dihapus!"),
                onError: () => toast.error("Gagal menghapus guru."),
            });
        }
    };

    const filtered = gurus.filter(
        (u) =>
            u.nama_lengkap?.toLowerCase().includes(search.toLowerCase()) ||
            u.nik?.toLowerCase().includes(search.toLowerCase()) ||
            u.user?.username?.toLowerCase().includes(search.toLowerCase()),
    );

    const formatTgl = (tgl: string | null | undefined) => {
        if (!tgl) return null;
        return new Date(tgl).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };

    return (
        <AppLayout>
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-slate-800">
                        Data Guru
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

                <div className="mb-4">
                    <input
                        type="text"
                        placeholder="Cari nama, NIK, atau username..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full border border-slate-200 rounded-2xl px-5 py-3 text-sm focus:border-brand focus:ring-4 focus:ring-violet-100 outline-none"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filtered.length === 0 && (
                        <p className="text-center text-slate-400 py-10 sm:col-span-2">
                            Tidak ada data guru
                        </p>
                    )}
                    {filtered.map((u) => (
                        <div
                            key={u.id}
                            className="rounded-[30px] border border-violet-100 bg-white p-4 shadow-2xl hover:shadow-xl transition-shadow"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`text-xs px-2.5 py-1 rounded-full font-medium ${u.status === "aktif" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"}`}
                                    >
                                        {u.status?.charAt(0).toUpperCase() +
                                            u.status?.slice(1)}
                                    </span>
                                </div>
                                {isAdmin && (
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => openEdit(u)}
                                            className="bg-slate-100 px-2.5 py-1 rounded-lg text-xs hover:bg-brand/10 hover:text-brand transition"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() =>
                                                handleDelete(
                                                    u.id,
                                                    u.nama_lengkap,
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
                                {u.nama_lengkap}
                            </h3>
                            <div className="text-[11px] text-slate-500 space-y-0.5">
                                {u.user?.username && (
                                    <Row
                                        label="Username"
                                        value={u.user.username}
                                    />
                                )}
                                {u.nik && (
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">
                                            NIK
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-600">
                                                {u.nik}
                                            </span>
                                            <button
                                                onClick={() => salin(u.nik)}
                                                className="text-slate-400 hover:text-brand"
                                                aria-label="Salin NIK"
                                            >
                                                <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {(u.tempat_lahir || u.tanggal_lahir) && (
                                    <Row
                                        label="TTL"
                                        value={`${u.tempat_lahir || "-"}, ${formatTgl(u.tanggal_lahir) || "-"}`}
                                    />
                                )}
                                {u.jenis_kelamin && (
                                    <Row
                                        label="JK"
                                        value={
                                            u.jenis_kelamin === "laki-laki"
                                                ? "Laki-laki"
                                                : "Perempuan"
                                        }
                                    />
                                )}
                                {u.pendidikan_terakhir && (
                                    <Row
                                        label="Pendidikan"
                                        value={u.pendidikan_terakhir}
                                    />
                                )}
                                {u.status_kepegawaian && (
                                    <Row
                                        label="Kepegawaian"
                                        value={u.status_kepegawaian}
                                    />
                                )}
                                {u.nomor_hp && (
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">
                                            HP
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-600">
                                                {u.nomor_hp}
                                            </span>
                                            <button
                                                onClick={() =>
                                                    salin(u.nomor_hp)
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

                {showModal && isAdmin && (
                    <div className="fixed inset-0 z-50 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4">
                            <div
                                className="fixed inset-0 bg-black/50"
                                onClick={closeModal}
                            ></div>
                            <div className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-sm md:max-w-2xl p-6 border border-violet-100 my-4">
                                <h3 className="font-semibold text-lg mb-4">
                                    {editData ? "Edit" : "Tambah"} Guru
                                </h3>
                                <form
                                    onSubmit={submit}
                                    className="space-y-2.5 max-h-[70vh] md:max-h-[80vh] overflow-y-auto pr-1"
                                >
                                    <div className="md:grid md:grid-rows-7 md:grid-flow-col md:auto-cols-fr md:gap-x-4 md:gap-y-2.5 space-y-2.5 md:space-y-0">
                                        <input
                                            type="text"
                                            placeholder="Username *"
                                            value={data.username}
                                            onChange={(e) =>
                                                setData(
                                                    "username",
                                                    e.target.value,
                                                )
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

                                        <div>
                                            <label className="text-xs text-slate-400 mb-1 block">
                                                Tanggal Lahir
                                            </label>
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
                                                Jenis Kelamin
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

                                        <select
                                            value={data.status_kepegawaian}
                                            onChange={(e) =>
                                                setData(
                                                    "status_kepegawaian",
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm bg-white outline-none"
                                        >
                                            <option value="">
                                                Status Kepegawaian
                                            </option>
                                            <option value="PNS">PNS</option>
                                            <option value="PPPK">PPPK</option>
                                            <option value="Honorer">
                                                Honorer
                                            </option>
                                        </select>

                                        <div>
                                            <label className="text-xs text-slate-400 mb-1 block">
                                                Mulai Tugas
                                            </label>
                                            <input
                                                type="date"
                                                value={data.tanggal_mulai_tugas}
                                                onChange={(e) =>
                                                    setData(
                                                        "tanggal_mulai_tugas",
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none"
                                            />
                                        </div>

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
        </AppLayout>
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

