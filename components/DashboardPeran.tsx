"use client";

import { useEffect, useState } from "react";
import {
  CalendarCheck, BookUser, Users, GraduationCap, HeartHandshake, TriangleAlert,
  BookOpenCheck, ClipboardCheck, Warehouse, ArrowRight,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();
const pad = (n: number) => String(n).padStart(2, "0");
const isoHariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const hariKe = () => {
  const g = new Date().getDay();
  return g === 0 ? 7 : g;
};
const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglPanjang = () => {
  const d = new Date();
  return `${NAMA_HARI[hariKe()]}, ${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

type Kartu = { label: string; nilai: string; sub: string; icon: any; warna: string; teks: string; ke: string };

export default function DashboardPeran({ role, nama, keBagian }: { role: string; nama: string; keBagian: (k: string) => void }) {
  const [kartu, setKartu] = useState<Kartu[]>([]);
  const [hero, setHero] = useState({ besar: "Memuat...", sub: tglPanjang() });
  const [perhatian, setPerhatian] = useState<{ judul: string; sub: string; ke: string }[]>([]);

  useEffect(() => {
    let batal = false;
    (async () => {
      const hariIni = isoHariIni();
      const hitung = async (tabel: string, saring?: (q: any) => any) => {
        let q = db.from(tabel).select("*", { count: "exact", head: true });
        if (saring) q = saring(q);
        const { count } = await q;
        return count ?? 0;
      };

      if (role === "piket") {
        const [jadwalHariIni, guru, tamuHariIni, kelas] = await Promise.all([
          hitung("jadwal_pelajaran", (q) => q.eq("hari", hariKe())),
          hitung("gtk"),
          hitung("buku_tamu", (q) => q.gte("created_at", `${hariIni}T00:00:00`)),
          hitung("kelas", (q) => q.eq("aktif", true)),
        ]);
        if (batal) return;
        setHero({ besar: `${jadwalHariIni} jadwal mengajar`, sub: `${tglPanjang()} · pantau kehadiran guru` });
        setKartu([
          { label: "Jadwal hari ini", nilai: `${jadwalHariIni}`, sub: "jam pelajaran", icon: CalendarCheck, warna: "#dcfce7", teks: "#166534", ke: "Piket" },
          { label: "Guru terdata", nilai: `${guru}`, sub: "guru & tendik", icon: GraduationCap, warna: "#dbeafe", teks: "#1d4ed8", ke: "Piket" },
          { label: "Tamu hari ini", nilai: `${tamuHariIni}`, sub: "buku tamu", icon: BookUser, warna: "#fef3c7", teks: "#92400e", ke: "Buku Tamu" },
          { label: "Rombel aktif", nilai: `${kelas}`, sub: "kelas", icon: Users, warna: "#fce7f3", teks: "#be185d", ke: "Piket" },
        ]);
        setPerhatian([
          { judul: "Pantau kehadiran guru hari ini", sub: "Menu Piket · tab Pantau kehadiran", ke: "Piket" },
          { judul: "Catat tamu yang datang", sub: "Menu Buku Tamu", ke: "Buku Tamu" },
        ]);
      } else if (role === "wali_kelas") {
        // Kelas yang diampu: cocokkan nama profil dengan data guru, lalu kelas.wali_kelas_id
        const { data: guruSaya } = await db.from("gtk").select("id,nama_lengkap").ilike("nama_lengkap", `%${nama.split(",")[0].trim()}%`).limit(5);
        let kelasSaya: any = null;
        for (const g of guruSaya ?? []) {
          const { data } = await db.from("kelas").select("id,nama_kelas").eq("wali_kelas_id", g.id).eq("aktif", true).maybeSingle();
          if (data) { kelasSaya = data; break; }
        }
        let siswaKelas = 0, setorM = 0, setorV = 0, hadirK = 0;
        if (kelasSaya) {
          const { data: murid } = await db.from("siswa").select("id").eq("kelas_id", kelasSaya.id).eq("status_siswa", "Aktif");
          const ids = (murid ?? []).map((m: any) => m.id);
          siswaKelas = ids.length;
          if (ids.length) {
            const [m, v, k] = await Promise.all([
              hitung("mufradhat_harian", (q) => q.eq("tanggal", hariIni).eq("status", "Setor").in("siswa_id", ids)),
              hitung("vocabulary_harian", (q) => q.eq("tanggal", hariIni).eq("status", "Setor").in("siswa_id", ids)),
              hitung("khulasoh_hadir", (q) => q.eq("tanggal", hariIni).eq("status", "Hadir").in("siswa_id", ids)),
            ]);
            setorM = m; setorV = v; hadirK = k;
          }
        }
        if (batal) return;
        setHero({
          besar: kelasSaya ? `Kelas ${kelasSaya.nama_kelas} · ${siswaKelas} siswa` : "Kelas saya",
          sub: kelasSaya ? `${tglPanjang()} · setoran hari ini` : "Kelas wali belum terhubung ke akun ini",
        });
        setKartu([
          { label: "Setoran mufradhat", nilai: `${setorM}/${siswaKelas}`, sub: "setor hari ini", icon: BookOpenCheck, warna: "#dcfce7", teks: "#166534", ke: "Wali Kelas" },
          { label: "Setoran vocabulary", nilai: `${setorV}/${siswaKelas}`, sub: "setor hari ini", icon: BookOpenCheck, warna: "#dbeafe", teks: "#1d4ed8", ke: "Wali Kelas" },
          { label: "Kehadiran khulasoh", nilai: `${hadirK}/${siswaKelas}`, sub: "hadir hari ini", icon: ClipboardCheck, warna: "#fef3c7", teks: "#92400e", ke: "Wali Kelas" },
          { label: "Siswa kelas saya", nilai: `${siswaKelas}`, sub: kelasSaya ? `kelas ${kelasSaya.nama_kelas}` : "belum terhubung", icon: Users, warna: "#fce7f3", teks: "#be185d", ke: "Wali Kelas" },
        ]);
        setPerhatian([{ judul: "Catat setoran hari ini", sub: "Menu Wali Kelas · mufradhat, vocabulary, khulasoh", ke: "Wali Kelas" }]);
      } else if (role === "bk") {
        const [layanan, pelanggaran, absenHariIni, siswa] = await Promise.all([
          hitung("layanan_bk"),
          hitung("pelanggaran_siswa"),
          hitung("absensi_siswa", (q) => q.eq("tanggal", hariIni)),
          hitung("siswa", (q) => q.eq("status_siswa", "Aktif")),
        ]);
        if (batal) return;
        setHero({ besar: `${layanan} layanan BK`, sub: `${tglPanjang()} · bimbingan konseling` });
        setKartu([
          { label: "Layanan BK", nilai: `${layanan}`, sub: "sesi tercatat", icon: HeartHandshake, warna: "#dcfce7", teks: "#166534", ke: "Layanan BK" },
          { label: "Pelanggaran", nilai: `${pelanggaran}`, sub: "kasus tercatat", icon: TriangleAlert, warna: "#fee2e2", teks: "#991b1b", ke: "Pelanggaran" },
          { label: "Absensi hari ini", nilai: `${absenHariIni}`, sub: "catatan kehadiran", icon: ClipboardCheck, warna: "#dbeafe", teks: "#1d4ed8", ke: "Absensi Harian" },
          { label: "Siswa aktif", nilai: `${siswa}`, sub: "seluruh rombel", icon: Users, warna: "#fef3c7", teks: "#92400e", ke: "Riwayat Siswa" },
        ]);
        setPerhatian([
          { judul: "Catat layanan BK", sub: "Menu Layanan BK", ke: "Layanan BK" },
          { judul: "Lihat pelanggaran siswa", sub: "Menu Pelanggaran", ke: "Pelanggaran" },
        ]);
      } else {
        // Kepala madrasah: ringkasan lembaga
        const [siswa, guru, absenHariIni, tamuHariIni] = await Promise.all([
          hitung("siswa", (q) => q.eq("status_siswa", "Aktif")),
          hitung("gtk"),
          hitung("absensi_siswa", (q) => q.eq("tanggal", hariIni)),
          hitung("buku_tamu", (q) => q.gte("created_at", `${hariIni}T00:00:00`)),
        ]);
        if (batal) return;
        setHero({ besar: `${siswa} siswa · ${guru} guru`, sub: `${tglPanjang()} · ringkasan lembaga` });
        setKartu([
          { label: "Siswa aktif", nilai: `${siswa}`, sub: "seluruh rombel", icon: Users, warna: "#dcfce7", teks: "#166534", ke: "Data Siswa" },
          { label: "Guru & TU", nilai: `${guru}`, sub: "data guru", icon: GraduationCap, warna: "#dbeafe", teks: "#1d4ed8", ke: "Data Guru" },
          { label: "Absensi hari ini", nilai: `${absenHariIni}`, sub: "catatan kehadiran", icon: ClipboardCheck, warna: "#fef3c7", teks: "#92400e", ke: "Piket" },
          { label: "Tamu hari ini", nilai: `${tamuHariIni}`, sub: "buku tamu", icon: BookUser, warna: "#fce7f3", teks: "#be185d", ke: "Buku Tamu" },
        ]);
        setPerhatian([
          { judul: "Lihat e-Sarpras", sub: "Inventaris & peminjaman barang", ke: "e-Sarpras" },
          { judul: "Pantau piket guru", sub: "Kehadiran guru sesuai jadwal", ke: "Piket" },
        ]);
      }
    })();
    return () => { batal = true; };
  }, [role, nama]);

  const sapa = role === "piket" ? "Guru Piket" : role === "wali_kelas" ? "Wali Kelas" : role === "bk" ? "Guru BK" : "Kepala Madrasah";

  return (
    <div>
      <style>{`
.dpHero{background:linear-gradient(135deg,#14532d,#1d7a44 60%,#2f9e5f);color:#fff;border-radius:20px;padding:18px;position:relative;overflow:hidden;margin-bottom:12px}
.dpHero::after{content:"";position:absolute;right:-46px;top:-46px;width:170px;height:170px;border-radius:50%;background:rgba(250,204,21,.22)}
.dpHero p{margin:0;font-size:13px;opacity:.92}
.dpHero .besar{margin:4px 0 2px;font-size:25px;font-weight:800;line-height:1.15}
.dpKartu{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media (min-width:900px){.dpKartu{grid-template-columns:repeat(4,minmax(0,1fr))}}
.dpCard{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:13px;text-align:left;cursor:pointer;color:var(--foreground);box-shadow:0 1px 4px rgba(20,40,25,.08)}
.dpCard .ikon{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;margin-bottom:8px}
.dpCard small{color:var(--text-muted);font-size:12.5px}
.dpCard .nil{font-size:21px;font-weight:800;margin:3px 0;line-height:1.15}
.dpCard .sub{color:var(--text-muted);font-size:12px}
.dpBaris{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--border);padding:11px 0;cursor:pointer;color:var(--foreground);font-size:14px}
.dpBaris:last-child{border-bottom:0}
`}</style>
      <section className="dpHero">
        <p>Assalamu'alaikum, {nama?.split(" ")[0] || sapa}</p>
        <p className="besar">{hero.besar}</p>
        <p>{hero.sub}</p>
      </section>
      <div className="dpKartu">
        {kartu.map((k) => (
          <button key={k.label} className="dpCard" onClick={() => keBagian(k.ke)}>
            <span className="ikon" style={{ background: k.warna, color: k.teks }}><k.icon size={19} /></span>
            <small>{k.label}</small>
            <div className="nil">{k.nilai}</div>
            <div className="sub">{k.sub}</div>
          </button>
        ))}
      </div>
      {perhatian.length > 0 && (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panelHead"><h2>Perlu perhatian</h2></div>
          {perhatian.map((p) => (
            <button key={p.judul} className="dpBaris" onClick={() => keBagian(p.ke)}>
              <span style={{ flex: 1, minWidth: 0 }}><b>{p.judul}</b><br /><span className="muted">{p.sub}</span></span>
              <ArrowRight size={17} />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
