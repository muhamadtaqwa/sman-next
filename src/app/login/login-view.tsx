"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { Toaster } from "react-hot-toast";
import { useActionForm } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { m } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { smoothEase } from "@/components/motion";

export default function Login() {
    const currentYear = new Date().toLocaleDateString("en-CA", {
        year: "numeric",
        timeZone: "Asia/Jakarta",
    });
    const router = useRouter();
    const [showPassword, setShowPassword] = useState(false);
    const [showLupa, setShowLupa] = useState(false);
    const [redirecting, setRedirecting] = useState(false);

    const { data, setData, post, errors, processing } = useActionForm({
        username: "",
        password: "",
    });

    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        post("/login", {
            onRedirect: (url) => {
                setRedirecting(true);
                router.replace(url);
            },
        });
    };

    return (
        <div className="relative min-h-screen overflow-hidden bg-linear-to-br from-brand-canvas via-white to-fuchsia-50 flex items-center justify-center p-6 md:p-0">
            <Toaster position="top-right" />
            <ThemeToggle variant="floating" />
            <div
                className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-brand/20 blur-3xl"
                aria-hidden="true"
            ></div>
            <div
                className="absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-brand/20 blur-3xl"
                aria-hidden="true"
            ></div>

            <div className="relative w-full max-w-4xl">
                <div className="grid md:grid-cols-2 md:gap-0 items-center">
                    <m.div
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.32, ease: smoothEase }}
                        className="hidden md:flex flex-col items-center justify-center p-10 text-center"
                    >
                        <Image
                            src="/images/icon.webp"
                            alt="Logo Sekolah"
                            width={447}
                            height={447}
                            priority
                            className="w-40 h-40 mb-4 object-contain"
                        />
                        <h1 className="text-3xl font-bold text-slate-800">
                            SMAN 13 Semarang
                        </h1>
                        <p className="mt-2 text-slate-500">
                            Sistem Informasi Sekolah
                        </p>
                        <p className="mt-6 text-xs text-slate-400">
                            © {currentYear} SMAN 13 Semarang
                        </p>
                    </m.div>

                    <m.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.32, delay: 0.05, ease: smoothEase }}
                        className="w-full max-w-md mx-auto md:mx-0 md:ml-auto"
                    >
                        <div className="mb-8 text-center md:hidden">
                            <Image
                                src="/images/icon.webp"
                                alt="Logo SMAN 13 Semarang"
                                width={447}
                                height={447}
                                priority
                                className="mx-auto w-32 h-32 object-contain"
                            />
                            <h1 className="mt-4 text-2xl font-bold text-slate-800">
                                SMAN 13 Semarang
                            </h1>
                            <p className="mt-2 text-slate-500 text-sm">
                                Sistem Informasi Sekolah
                            </p>
                        </div>

                        <div className="rounded-[30px] border border-violet-100 bg-white p-8 shadow-2xl">
                            <h2 className="mb-6 text-center text-2xl font-bold text-slate-700">
                                Selamat Datang
                            </h2>

                            {(errors.auth || errors.form || errors.error) && (
                                <div
                                    role="alert"
                                    aria-live="assertive"
                                    className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                                >
                                    {errors.auth || errors.form || errors.error}
                                </div>
                            )}

                            <form
                                onSubmit={submit}
                                className="space-y-5"
                                noValidate
                            >
                                <div>
                                    <label
                                        htmlFor="username"
                                        className="mb-2 block text-sm font-semibold text-slate-600"
                                    >
                                        Username
                                    </label>
                                    <input
                                        id="username"
                                        name="username"
                                        type="text"
                                        autoComplete="username"
                                        value={data.username}
                                        onChange={(e) =>
                                            setData("username", e.target.value)
                                        }
                                        disabled={processing}
                                        placeholder="Masukkan Username"
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-3 outline-none transition focus:border-brand focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
                                    />
                                    {errors.username && (
                                        <p className="mt-1.5 text-sm text-red-600">
                                            {errors.username}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="password"
                                        className="mb-2 block text-sm font-semibold text-slate-600"
                                    >
                                        Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            id="password"
                                            name="password"
                                            type={
                                                showPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            autoComplete="current-password"
                                            value={data.password}
                                            onChange={(e) =>
                                                setData(
                                                    "password",
                                                    e.target.value,
                                                )
                                            }
                                            disabled={processing}
                                            placeholder="Masukkan Password"
                                            className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-3 pr-14 outline-none transition focus:border-brand focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setShowPassword(!showPassword)
                                            }
                                            disabled={processing}
                                            aria-label={
                                                showPassword
                                                    ? "Sembunyikan password"
                                                    : "Tampilkan password"
                                            }
                                            className="absolute right-5 top-1/2 -translate-y-1/2 text-brand hover:text-brand-deep"
                                        >
                                            {showPassword ? (
                                                <EyeOff size={20} />
                                            ) : (
                                                <Eye size={20} />
                                            )}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className="mt-1.5 text-sm text-red-600">
                                            {errors.password}
                                        </p>
                                    )}
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setShowLupa(true)}
                                        className="rounded text-sm text-brand hover:underline focus:outline-none focus:ring-2 focus:ring-violet-200"
                                    >
                                        Lupa Password?
                                    </button>
                                </div>

                                <Button
                                    type="submit"
                                    disabled={processing || redirecting}
                                    className="w-full rounded-2xl bg-gradient-to-r from-brand to-brand-highlight py-3 font-semibold text-white shadow-lg transition duration-300 hover:scale-[1.02] hover:shadow-xl disabled:pointer-events-none disabled:opacity-50"
                                >
                                    {redirecting ? "Membuka..." : processing ? "Sedang Login..." : "Login"}
                                </Button>
                            </form>
                        </div>

                        <p className="mt-6 text-center text-sm text-slate-500 md:hidden">
                            © {currentYear} SMAN 13 Semarang
                        </p>
                    </m.div>
                </div>
            </div>

            {/* Lupa Password Modal */}
            {showLupa && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <m.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.16 }}
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setShowLupa(false)}
                        aria-hidden="true"
                    />
                    <m.div
                        initial={{ opacity: 0, scale: 0.94, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: smoothEase }}
                        className="relative bg-white rounded-[30px] shadow-2xl w-full max-w-sm p-8 border border-violet-100 text-center"
                    >
                        <h3 className="font-semibold text-lg">
                            Lupa Password?
                        </h3>
                        <p className="text-sm text-slate-500 mt-2">
                            Hubungi Admin Sekolah
                        </p>
                        <p className="text-xl font-bold text-brand mt-2">
                            08985949733
                        </p>
                        <button
                            onClick={() => setShowLupa(false)}
                            className="mt-6 w-full bg-gradient-to-r from-brand to-brand-highlight text-white py-2.5 rounded-2xl text-sm font-semibold shadow-lg hover:scale-[1.02] transition"
                        >
                            Tutup
                        </button>
                    </m.div>
                </div>
            )}
        </div>
    );
}



