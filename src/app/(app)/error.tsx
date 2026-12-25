"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-violet-100 bg-white p-8 text-center shadow-sm my-12">
      <h1 className="text-xl font-bold text-slate-800">Terjadi kesalahan</h1>
      <p className="mt-2 text-sm text-slate-500">
        Halaman gagal dimuat. Silakan coba lagi atau kembali ke dashboard.
      </p>
      <div className="mt-6 flex items-center justify-center gap-2">
        <Button onClick={reset} className="px-4 py-2">
          Coba lagi
        </Button>
        <Button asChild variant="outline" className="px-4 py-2">
          <Link href="/">Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
