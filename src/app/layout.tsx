import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "SMAN 13 Semarang",
  manifest: "/manifest.json",
  icons: { icon: "/images/icon.webp" },
  appleWebApp: { title: "SMAN 13", capable: true },
};

export const viewport: Viewport = { themeColor: "#6d28d9", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body className="antialiased">{children}</body></html>;
}
