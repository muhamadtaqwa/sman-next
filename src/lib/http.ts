import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { HttpError } from "./validation";

export function respondError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ message: error.message, errors: error.errors ?? { error: error.message } },
      { status: error.status });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return NextResponse.json({ message: "Data tidak ditemukan." }, { status: 404 });
    if (error.code === "P2002") return NextResponse.json({ message: "Data dengan nilai tersebut sudah ada." }, { status: 409 });
    if (error.code === "P2003") return NextResponse.json({ message: "Data terkait tidak tersedia." }, { status: 422 });
  }
  console.error("Gagal memproses permintaan SMAN 13 Semarang.", error);
  return NextResponse.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
}
