import "../components/arc/foundation.css";
import "./styles.css";
import "./neumorphism.css";
import "./sidebar-premium.css";
import "./ui-paket.css";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const SITUS = "https://www.mtsalqodiri1jember-administrasi.my.id";
const DESKRIPSI = "Sistem administrasi MTs Al-Qodiri 1 Jember: data siswa, guru, persuratan, BK, dan piket.";

export const metadata: Metadata = {
  metadataBase: new URL(SITUS),
  title: "Administrasi Madrasah",
  description: DESKRIPSI,
  manifest: "/manifest.webmanifest",
  // Logo di tab browser: file public/logo.png (ganti file itu untuk mengganti logo)
  icons: { icon: "/logo.png", shortcut: "/logo.png", apple: "/logo.png" },
  // Tampilan saat link dibagikan (WhatsApp, Facebook, Telegram, dll)
  openGraph: {
    type: "website",
    url: SITUS,
    siteName: "Administrasi Madrasah",
    title: "Administrasi Madrasah - MTs Al-Qodiri 1 Jember",
    description: DESKRIPSI,
    locale: "id_ID",
    images: [{ url: "/logo.png", width: 472, height: 472, alt: "Logo MTs Al-Qodiri 1 Jember" }],
  },
  twitter: {
    card: "summary",
    title: "Administrasi Madrasah - MTs Al-Qodiri 1 Jember",
    description: DESKRIPSI,
    images: ["/logo.png"],
  },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14532d" };

// Knop siang-malam: bawaan Terang, pilihan tersimpan per perangkat,
// diterapkan sebelum paint agar tidak berkedip. Tanpa mode Sistem/warna.
const temaAwal = `try{localStorage.removeItem("am-warna");if(localStorage.getItem("am-theme")==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}`;

// Cache tampilan (public/sw.js): kunjungan berikutnya langsung tampil
// walau sinyal pas-pasan; data tetap selalu diambil dari server.
const daftarCache = `if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={inter.variable} data-accent="blue" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaAwal }} />
        <script dangerouslySetInnerHTML={{ __html: daftarCache }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
