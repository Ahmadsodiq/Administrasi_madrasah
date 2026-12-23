import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Peminjaman Barang e-Sarpras — MTs Al-Qodiri I Jember",
  description:
    "Scan QR label barang untuk meminjam atau mengembalikan barang sarana prasarana MTs Al-Qodiri I Jember.",
};

export default function LayoutPinjam({ children }: { children: React.ReactNode }) {
  return children;
}
