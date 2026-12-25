"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageProvider } from "@/lib/navigation";
import type { PageName } from "@/lib/page-data";

const ScreenFallback = () => (
  <div className="min-h-screen bg-brand-canvas" aria-busy="true" />
);

const screens = {
  "": dynamic(() => import("@/screens/Dashboard"), { loading: ScreenFallback }),
  guru: dynamic(() => import("@/screens/Guru/Index"), { loading: ScreenFallback }),
  siswa: dynamic(() => import("@/screens/Siswa/Index"), { loading: ScreenFallback }),
  pembayaran: dynamic(() => import("@/screens/Pembayaran/Index"), { loading: ScreenFallback }),
  "presensi-siswa": dynamic(() => import("@/screens/Presensi/Siswa"), { loading: ScreenFallback }),
  qr: dynamic(() => import("@/screens/QR/Index"), { loading: ScreenFallback }),
  rekap: dynamic(() => import("@/screens/Rekap/Index"), { loading: ScreenFallback }),
  "rekap/siswa": dynamic(() => import("@/screens/Rekap/Siswa"), { loading: ScreenFallback }),
  "rekap/spp": dynamic(() => import("@/screens/Rekap/SPP"), { loading: ScreenFallback }),
  "rekap/buku": dynamic(() => import("@/screens/Rekap/Buku"), { loading: ScreenFallback }),
  profil: dynamic(() => import("@/screens/Profil/Index"), { loading: ScreenFallback }),
  timeline: dynamic(() => import("@/screens/Timeline/Index"), { loading: ScreenFallback }),
  rpp: dynamic(() => import("@/screens/Rpp/Index"), { loading: ScreenFallback }),
} as const;

type AppPageName = Exclude<PageName, "login">;

export function PageScreen({ page, props }: { page: AppPageName; props: Record<string, unknown> }) {
  const router = useRouter();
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
      <Screen />
    </PageProvider>
  );
}
