import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-brand-canvas flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-violet-100 bg-white p-8 text-center shadow-sm">
        <p className="text-5xl font-extrabold text-brand">404</p>
        <h1 className="mt-3 text-xl font-bold text-slate-800">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-500">
          Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
        <Button asChild className="mt-6 px-5 py-2.5">
          <Link href="/">Kembali ke dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
