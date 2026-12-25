import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";
import { MotionProvider } from "@/components/motion";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SMAN 13 Semarang",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/images/icon.webp", type: "image/webp" },
      { url: "/images/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/images/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { title: "SMAN 13 Semarang", capable: true },
};

export const viewport: Viewport = { themeColor: "#6d28d9", viewportFit: "cover" };

const themeScript = `try{var t=localStorage.getItem("sman:theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme:dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={poppins.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <PwaRegister />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
