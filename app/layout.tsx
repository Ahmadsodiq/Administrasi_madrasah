import "../components/arc/foundation.css";
import "./styles.css";
import "./neumorphism.css";
import type { Metadata, Viewport } from "next";
import { Geist, Inter } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = { title: "Administrasi Madrasah" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Terapkan tema tersimpan (atau preferensi sistem) sebelum paint agar tidak berkedip.
const temaAwal = `try{var t=localStorage.getItem("am-theme");if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)t="dark";if(t==="dark")document.documentElement.setAttribute("data-theme","dark");var w=localStorage.getItem("am-warna");if(w&&/^(zamrud|samudra|ungu|mawar|jingga)$/.test(w))document.documentElement.setAttribute("data-warna",w)}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geist.variable} ${inter.variable}`} data-accent="blue" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaAwal }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
