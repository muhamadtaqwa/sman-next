"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Toaster } from "react-hot-toast";
import { PageProvider } from "@/lib/navigation";
import type { PageName } from "@/lib/page-data";
import Login from "@/screens/Auth/Login";
import Dashboard from "@/screens/Dashboard";
import Guru from "@/screens/Guru/Index";
import Siswa from "@/screens/Siswa/Index";
import Pembayaran from "@/screens/Pembayaran/Index";
import PresensiSiswa from "@/screens/Presensi/Siswa";
import QR from "@/screens/QR/Index";
import Rekap from "@/screens/Rekap/Index";
import RekapSiswa from "@/screens/Rekap/Siswa";
import RekapSPP from "@/screens/Rekap/SPP";
import RekapBuku from "@/screens/Rekap/Buku";
import Profil from "@/screens/Profil/Index";
import Timeline from "@/screens/Timeline/Index";
import Rpp from "@/screens/Rpp/Index";

const screens = {
  "": Dashboard, login: Login, guru: Guru, siswa: Siswa, pembayaran: Pembayaran,
  "presensi-siswa": PresensiSiswa, qr: QR,
  rekap: Rekap, "rekap/siswa": RekapSiswa, "rekap/spp": RekapSPP, "rekap/buku": RekapBuku,
  profil: Profil, timeline: Timeline, rpp: Rpp,
};

export function PageScreen({ page, props }: { page: PageName; props: Record<string, unknown> }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("sman13:refresh", refresh);
    const navigate = (event: Event) => {
      const { url, replace, scroll } = (event as CustomEvent<{ url: string; replace?: boolean; scroll: boolean }>).detail;
      if (replace) router.replace(url, { scroll });
      else router.push(url, { scroll });
    };
    window.addEventListener("sman13:navigate", navigate);
    return () => {
      window.removeEventListener("sman13:refresh", refresh);
      window.removeEventListener("sman13:navigate", navigate);
    };
  }, [router]);
  const Screen = screens[page];
  return (
    <PageProvider props={props}>
      {page === "login" ? (
        <motion.div initial={{ opacity: 0.8 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.25 }}>
          <Toaster position="top-right" />
          <Screen />
        </motion.div>
      ) : <Screen />}
    </PageProvider>
  );
}


