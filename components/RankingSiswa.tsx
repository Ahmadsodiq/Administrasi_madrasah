"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Printer, Trophy, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { bukaCetak, esc } from "../lib/cetak";
import { cetakSertifikat } from "../lib/sertifikat";

const db = supabase();

type Baris = { id: string; nama: string; kelas: string; tingkat: string; jumlah: number; mapel: number; rata: number };

export default function RankingSiswa({ onClose }: { onClose: () => void }) {
  const [semua, setSemua] = useState<any[]>([]);
  const [tapel, setTapel] = useState("");
  const [smt, setSmt] = useState("ganjil");
  const [kelasPilih, setKelasPilih] = useState("");
  // Tanggal yang tertulis di sertifikat; bawaan hari ini (waktu setempat).
  const [tglSertifikat, setTglSertifikat] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [msg, setMsg] = useState("Memuat nilai leger…");

  useEffect(() => {
    (async () => {
      const nilai: any[] = [];
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await db.from("nilai_siswa").select("siswa_id,semester,nilai,tapel").range(dari, dari + 999);
        if (error) { setMsg(error.message); return; }
        nilai.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      const { data: siswa } = await db.from("siswa").select("id,nama_lengkap,kelas(nama_kelas)");
      const peta = new Map((siswa ?? []).map((s: any) => [s.id, s]));
      setSemua(nilai.map((n) => ({ ...n, siswa: peta.get(n.siswa_id) })).filter((n) => n.siswa));
      const tapels = Array.from(new Set(nilai.map((n) => n.tapel).filter(Boolean))).sort().reverse();
      setTapel(tapels[0] ?? "");
      setMsg("");
    })();
  }, []);

  const tapelList = useMemo(() => Array.from(new Set(semua.map((n) => n.tapel).filter(Boolean))).sort().reverse(), [semua]);

  const ranking: Baris[] = useMemo(() => {
    const per = new Map<string, Baris>();
    semua
      .filter((n) => n.tapel === tapel && (smt === "ganjil" ? n.semester % 2 === 1 : n.semester % 2 === 0) && n.semester <= 6)
      .forEach((n) => {
        const kelas = n.siswa.kelas?.nama_kelas ?? "-";
        const b = per.get(n.siswa_id) ?? { id: n.siswa_id, nama: n.siswa.nama_lengkap, kelas, tingkat: kelas.charAt(0), jumlah: 0, mapel: 0, rata: 0 };
        b.jumlah += Number(n.nilai) || 0; b.mapel += 1;
        per.set(n.siswa_id, b);
      });
    return Array.from(per.values())
      .map((b) => ({ ...b, rata: b.mapel ? b.jumlah / b.mapel : 0 }))
      .sort((a, b) => b.rata - a.rata || b.jumlah - a.jumlah);
  }, [semua, tapel, smt]);

  const peringkat = (daftar: Baris[]) =>
    [...daftar]
      .sort((a, b) => {
        if (b.rata !== a.rata) return b.rata - a.rata;
        if (b.jumlah !== a.jumlah) return b.jumlah - a.jumlah;
        // Keputusan Ahmad 2027-01-02: nilai sama di 8E, Sarah Zian Azzura
        // ranking 3 dan Naysila Zakia Marwa ranking 4.
        const khusus = (n: string) => (n.toUpperCase().includes("SARAH ZIAN") ? 0 : n.toUpperCase().includes("NAYSILA") ? 1 : 2);
        return khusus(a.nama) - khusus(b.nama) || a.nama.localeCompare(b.nama);
      })
      .map((r, i) => ({ ...r, rank: i + 1 }));
  const kelasList = useMemo(() => Array.from(new Set(ranking.map((r) => r.kelas))).sort(), [ranking]);
  const tampil = peringkat(kelasPilih ? ranking.filter((r) => r.kelas === kelasPilih) : ranking);
  const juaraTingkat = ["7", "8", "9"].map((t) => ({ tingkat: t, siswa: ranking.filter((r) => r.tingkat === t).slice(0, 3) })).filter((x) => x.siswa.length);

  const cetak = () => {
    // Cetak hanya 5 besar tiap kelas (2027-01-02).
    const kelasCetak = kelasPilih ? [kelasPilih] : kelasList;
    const bagian = kelasCetak.map((k) => {
      const lima = peringkat(ranking.filter((r) => r.kelas === k)).slice(0, 5);
      if (!lima.length) return "";
      const baris = lima.map((r) => `<tr><td>${r.rank}</td><td>${esc(r.nama)}</td><td>${r.mapel}</td><td>${r.jumlah}</td><td>${r.rata.toFixed(2).replace(".", ",")}</td></tr>`).join("");
      return `<h3 style="margin:16px 0 6px">KELAS ${esc(k)} — 5 BESAR</h3><table border="1" cellspacing="0" cellpadding="5" width="100%"><thead><tr><th>Ranking</th><th>Nama Siswa</th><th>Mapel</th><th>Jumlah</th><th>Rata-rata</th></tr></thead><tbody>${baris}</tbody></table>`;
    }).join("");
    bukaCetak(`Ranking 5 Besar ${tapel}`, `<h2 style="text-align:center">RANKING 5 BESAR TIAP KELAS</h2><p style="text-align:center">Tahun Pelajaran ${esc(tapel)} · Semester ${smt === "ganjil" ? "Ganjil" : "Genap"} · berdasarkan nilai leger RDM di Buku Induk</p>${bagian}`);
  };

  // Sertifikat untuk 5 besar tiap kelas: urutan yang sama dengan "Cetak 5 Besar".
  const penerima = (kelasPilih ? [kelasPilih] : kelasList).flatMap((k) => peringkat(ranking.filter((r) => r.kelas === k)).slice(0, 5));
  const sertifikat = () => cetakSertifikat(penerima, { tapel, semester: smt, tanggal: tglSertifikat });

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" style={{ width: "min(760px,100%)" }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div><p className="eyebrow">BUKU INDUK</p><h3><Trophy size={17} /> Ranking Siswa</h3></div>
          <button type="button" className="iconBtn" onClick={onClose}><X /></button>
        </div>
        <div className="toolbar" style={{ flexWrap: "wrap" }}>
          <select className="selectInset" value={tapel} onChange={(e) => setTapel(e.target.value)}>
            {tapelList.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="selectInset" value={smt} onChange={(e) => setSmt(e.target.value)}>
            <option value="ganjil">Semester Ganjil</option>
            <option value="genap">Semester Genap</option>
          </select>
          <select className="selectInset" value={kelasPilih} onChange={(e) => setKelasPilih(e.target.value)}>
            <option value="">Semua Kelas (juara umum)</option>
            {kelasList.map((k) => <option key={k} value={k}>Kelas {k}</option>)}
          </select>
          <button className="secondary" onClick={cetak} disabled={!tampil.length}><Printer size={16} /> Cetak 5 Besar</button>
          <label className="muted" style={{ display: "flex", gap: 6, alignItems: "center" }}>
            Tanggal sertifikat
            <input type="date" className="selectInset" value={tglSertifikat} onChange={(e) => setTglSertifikat(e.target.value)} />
          </label>
          <button className="primary" onClick={sertifikat} disabled={!penerima.length}><Award size={16} /> Sertifikat ({penerima.length})</button>
        </div>
        {msg && <p className="muted">{msg}</p>}
        {!kelasPilih && juaraTingkat.map((j) => (
          <div key={j.tingkat} style={{ marginBottom: 10 }}>
            <div className="tplSec">JUARA UMUM TINGKAT {j.tingkat}</div>
            <div className="tplGrid">
              {j.siswa.map((r, i) => (
                <div key={r.id} className="tplKartu"><b>{i + 1}. {r.nama}</b><small>Kelas {r.kelas} · rata-rata {r.rata.toFixed(2).replace(".", ",")}</small></div>
              ))}
            </div>
          </div>
        ))}
        <div className="studentTable">
          <table>
            <thead><tr><th>Ranking</th><th>Nama Siswa</th><th>Kelas</th><th>Mapel</th><th>Jumlah</th><th>Rata-rata</th></tr></thead>
            <tbody>
              {tampil.map((r) => (
                <tr key={r.id}><td>{r.rank}</td><td><b>{r.nama}</b></td><td>{r.kelas}</td><td>{r.mapel}</td><td>{r.jumlah}</td><td><b>{r.rata.toFixed(2).replace(".", ",")}</b></td></tr>
              ))}
              {!tampil.length && !msg && <tr><td colSpan={6} className="emptyRow">Belum ada nilai leger untuk tahun ajaran dan semester ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
