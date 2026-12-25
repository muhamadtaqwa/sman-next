import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Forbidden({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="mb-3 text-2xl font-bold text-slate-800">Akses dibatasi</h1>
      <p className="mb-6 text-sm text-slate-500">{message}</p>
      <Button asChild className="px-4 py-2">
        <Link href="/">Kembali ke dashboard</Link>
      </Button>
    </div>
  );
}
