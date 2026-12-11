import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Buku Tamu — MTs Al-Qodiri 1 Jember",
  description:
    "Buku tamu digital MTs Al-Qodiri 1 Jember. Silakan isi data kunjungan Anda.",
};

export default function LayoutTamu({ children }: { children: React.ReactNode }) {
  return children;
}
