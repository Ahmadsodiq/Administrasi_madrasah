"use client";

import { useEffect, useState } from "react";
import { Cake } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export default function UltahGuru({ keBagian }: { keBagian: (k: string) => void }) {
  const [daftar, setDaftar] = useState<{ nama: string; tgl: string; hariLagi: number }[]>([]);
  const [aktif, setAktif] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: atur } = await db.from("dokumen_guru_pengaturan").select("jenis_aktif").eq("id", 1).maybeSingle();
      if ((atur?.jenis_aktif as any)?.__ultah === false) { setAktif(false); return; }
      const { data } = await db.from("gtk").select("nama_lengkap,gelar_belakang,tanggal_lahir,aktif").not("tanggal_lahir", "is", null);
      const kini = new Date(); kini.setHours(0, 0, 0, 0);
      const hasil = (data ?? [])
        .filter((g: any) => g.aktif !== false)
        .map((g: any) => {
          const [, b, t] = String(g.tanggal_lahir).split("-").map(Number);
          let ultah = new Date(kini.getFullYear(), b - 1, t);
          if (ultah < kini) ultah = new Date(kini.getFullYear() + 1, b - 1, t);
          return {
            nama: [g.nama_lengkap, g.gelar_belakang].filter(Boolean).join(", "),
            tgl: `${t} ${BULAN[b - 1]}`,
            hariLagi: Math.round((ultah.getTime() - kini.getTime()) / 86400000),
          };
        })
        .filter((g) => g.hariLagi <= 30)
        .sort((a, b) => a.hariLagi - b.hariLagi)
        .slice(0, 5);
      setDaftar(hasil);
    })();
  }, []);

  if (!aktif || !daftar.length) return null;
  return (
    <section className="panel ultahPanel">
      <div className="panelHead"><h2>Ulang tahun terdekat</h2></div>
      <div className="ultahList">{daftar.map((g) => (
        <button key={g.nama + g.tgl} onClick={() => keBagian("Data Guru")}
          style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", background: "none", border: 0, borderBottom: "1px solid var(--border)", padding: "10px 0", cursor: "pointer", color: "var(--foreground)", fontSize: 14 }}>
          <Cake size={18} style={{ color: "#be185d", flex: "none" }} />
          <span style={{ flex: 1, minWidth: 0 }}><b>{g.nama}</b><br /><span className="muted">{g.tgl}</span></span>
          <span className="muted">{g.hariLagi === 0 ? "Hari ini" : g.hariLagi === 1 ? "Besok" : `${g.hariLagi} hari lagi`}</span>
        </button>
      ))}</div>
    </section>
  );
}
