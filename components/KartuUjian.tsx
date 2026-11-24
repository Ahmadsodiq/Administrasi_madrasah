"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, Search } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { esc } from "../lib/cetak";
import { LOGO_URL } from "../lib/identitas";
import { kepalaAktif } from "../lib/kepala";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };
type Murid = {
  id: string;
  nama_lengkap: string;
  nis: string | null;
  nisn: string | null;
  kelas_id: string | null;
  kelas: { nama_kelas: string } | { nama_kelas: string }[] | null;
};

const JENIS = [
  { key: "ASTS", label: "ASTS", penuh: "Asesmen Sumatif Tengah Semester" },
  { key: "SAS", label: "SAS", penuh: "Sumatif Akhir Semester" },
  { key: "SAT", label: "SAT", penuh: "Sumatif Akhir Tahun" },
] as const;

const NAMA_MADRASAH_KARTU = 'MTs. "UNGGULAN" AL-QODIRI I JEMBER';
const KUNCI_TP = "ku-tahun";
// Ukuran kertas: lebar x tinggi (cm), jumlah baris per lembar, margin atas dan kiri.
const KERTAS = {
  A4: { nama: "A4", w: 21, h: 29.7, baris: 4, atas: 1.2, kiri: 0.65, size: "A4" },
  F4: { nama: "F4", w: 21.5, h: 33, baris: 5, atas: 1.0, kiri: 0.9, size: "21.5cm 33cm" },
} as const;
type KodeKertas = keyof typeof KERTAS;

const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
// "2026-11-24" menjadi "24 November 2026"; kosong menjadi titik-titik untuk diisi tangan.
const tglId = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? `${d} ${BLN[m - 1]} ${y}` : "";
};

const namaKelas = (m: Murid) => (Array.isArray(m.kelas) ? m.kelas[0]?.nama_kelas : m.kelas?.nama_kelas) ?? "";

// Ukuran kartu 9,7 cm x 6 cm. Dipakai untuk pratinjau di layar dan untuk cetak.
const KARTU_CSS = `
.kartu{width:9.7cm;height:6cm;box-sizing:border-box;border:0.3mm solid #1d4ea8;border-radius:3mm;background:#fff;position:relative;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#0b1f4a;display:flex;flex-direction:column;flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.kartu *{box-sizing:border-box}
.kartu .kh{background:#1d4ea8;color:#fff;height:1.75cm;padding:0 .3cm;display:flex;align-items:center;gap:.25cm;flex:none}
.kartu .kh .lg{width:1.3cm;height:1.3cm;border-radius:50%;background:#fff;padding:.07cm;flex:none;display:flex;align-items:center;justify-content:center}
.kartu .kh .lg img{width:100%;height:100%;object-fit:contain}
.kartu .kh .tx{flex:1;text-align:center;line-height:1.2;min-width:0}
.kartu .kh .t1{font-size:13pt;font-weight:800;letter-spacing:.2pt}
.kartu .kh .t2{font-size:8.2pt;font-weight:700;margin-top:.05cm}
.kartu .kh .t3{font-size:8.2pt;margin-top:.03cm}
.kartu .kb{flex:1;display:flex;padding:.2cm .5cm .1cm;min-height:0;position:relative;z-index:1}
.kartu .kd{flex:none;width:5.5cm;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:.14cm}
.kartu .kr{display:flex;align-items:flex-start;font-size:10.5pt;line-height:1.2}
.kartu .kr .l{width:1.4cm;flex:none;color:#1d4ea8;font-weight:700}
.kartu .kr .s{width:.25cm;flex:none;font-weight:700}
.kartu .kr .v{flex:1;min-width:0;font-weight:700;word-break:break-word}
.kartu .kr.nm .v{font-size:10pt}
.kartu .tt{position:absolute;right:.3cm;bottom:.45cm;width:3.5cm;height:2.05cm;text-align:center;font-size:6.2pt;line-height:1.25;z-index:2}
.kartu .tt .tg{white-space:nowrap}
.kartu .tt .jb{font-weight:700}
.kartu .tt .st{position:absolute;left:.05cm;top:.4cm;width:2.5cm;opacity:.92;mix-blend-mode:multiply;z-index:0}
.kartu .tt .nk{position:absolute;left:0;right:0;bottom:0;font-weight:800;text-decoration:underline;font-size:6.6pt;z-index:1}
.kartu .kf{height:.34cm;background:#1d4ea8;flex:none}
.kartu .wm{position:absolute;right:-.5cm;bottom:-.3cm;width:3.6cm;height:3.6cm;opacity:.07;z-index:0}
`;

function kartuHtml(m: Murid, jenis: string, tp: string, kepala: string, tgl: string) {
  return `<div class="kartu">
  <div class="kh"><div class="lg"><img src="${LOGO_URL}" alt=""/></div>
    <div class="tx"><div class="t1">KARTU PESERTA ${esc(jenis)}</div><div class="t2">${esc(NAMA_MADRASAH_KARTU)}</div><div class="t3">TAHUN PELAJARAN ${esc(tp || "....................")}</div></div></div>
  <div class="kb"><div class="kd">
      <div class="kr nm"><span class="l">Nama</span><span class="s">:</span><span class="v">${esc(m.nama_lengkap)}</span></div>
      <div class="kr"><span class="l">NISN</span><span class="s">:</span><span class="v">${esc(m.nisn || "-")}</span></div>
      <div class="kr"><span class="l">NIM</span><span class="s">:</span><span class="v">${esc(m.nis || "-")}</span></div>
      <div class="kr"><span class="l">Kelas</span><span class="s">:</span><span class="v">${esc(namaKelas(m) || "-")}</span></div>
    </div></div>
  <div class="tt"><div class="tg">Jember, ${esc(tglId(tgl) || "............................")}</div><div class="jb">Kepala Madrasah</div>
    <img class="st" src="/stempel.png" alt=""/><div class="nk">${esc(kepala)}</div></div>
  <div class="kf"></div>
</div>`;
}

export default function KartuUjian() {
  const [jenis, setJenis] = useState<string>("ASTS");
  const [tp, setTp] = useState("");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [murid, setMurid] = useState<Murid[]>([]);
  const [q, setQ] = useState("");
  const [tgl, setTgl] = useState("");
  const kepala = kepalaAktif();
  const [kertas, setKertas] = useState<KodeKertas>("A4");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [k, t] = await Promise.all([
        db.from("kelas").select("id,nama_kelas").eq("aktif", true).order("nama_kelas"),
        db.from("tahun_pelajaran").select("nama").order("nama", { ascending: false }).limit(1),
      ]);
      if (k.error) setMsg(k.error.message);
      setKelas((k.data ?? []) as Kelas[]);
      let simpan = "";
      try {
        simpan = localStorage.getItem(KUNCI_TP) || "";
      } catch {}
      setTp(simpan || (t.data?.[0] as any)?.nama || "");

      // siswa aktif (halaman 1000 baris per permintaan)
      const semua: Murid[] = [];
      for (let dari = 0; ; dari += 1000) {
        const r = await db
          .from("siswa")
          .select("id,nama_lengkap,nis,nisn,kelas_id,kelas(nama_kelas)")
          .eq("status_siswa", "Aktif")
          .order("nama_lengkap")
          .range(dari, dari + 999);
        if (r.error) {
          setMsg(r.error.message);
          break;
        }
        semua.push(...((r.data ?? []) as any[]));
        if ((r.data ?? []).length < 1000) break;
      }
      setMurid(semua);
      setLoading(false);

    })();
  }, []);

  function ubahTp(v: string) {
    setTp(v);
    try {
      localStorage.setItem(KUNCI_TP, v);
    } catch {}
  }

  const tampil = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return murid
      .filter((m) => !kelasId || m.kelas_id === kelasId)
      .filter((m) => !kw || `${m.nama_lengkap} ${m.nis ?? ""} ${m.nisn ?? ""}`.toLowerCase().includes(kw))
      .sort((a, b) => namaKelas(a).localeCompare(namaKelas(b), "id", { numeric: true }) || a.nama_lengkap.localeCompare(b.nama_lengkap, "id"));
  }, [murid, kelasId, q]);

  const info = JENIS.find((j) => j.key === jenis)!;

  function cetak() {
    if (!tampil.length) {
      setMsg("Tidak ada siswa untuk dicetak.");
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
      return;
    }
    // 2 kolom x beberapa baris per lembar (A4: 8 kartu, F4: 10 kartu)
    const K = KERTAS[kertas];
    const per = K.baris * 2;
    const lembar: string[] = [];
    for (let i = 0; i < tampil.length; i += per) {
      lembar.push(
        `<div class="lembar">${tampil
          .slice(i, i + per)
          .map((m) => kartuHtml(m, jenis, tp, kepala.nama, tgl))
          .join("")}</div>`
      );
    }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Kartu ${esc(jenis)}</title>
<base href="${location.origin}/">
<style>
@page{size:${K.size};margin:0}
html,body{margin:0;padding:0;background:#fff}
.lembar{width:${K.w}cm;height:${K.h}cm;padding:${K.atas}cm 0 0 ${K.kiri}cm;display:grid;grid-template-columns:9.7cm 9.7cm;grid-auto-rows:6cm;gap:.25cm .3cm;align-content:start;page-break-after:always;break-after:page}
.lembar:last-child{page-break-after:auto;break-after:auto}
${KARTU_CSS}
</style></head><body>${lembar.join("")}
<script>window.onload=function(){var im=[].slice.call(document.images).filter(function(i){return !i.complete});var n=im.length,done=false;function go(){if(done)return;done=true;window.print()}if(!n){go();return}im.forEach(function(i){i.onload=i.onerror=function(){if(--n<=0)go()}});setTimeout(go,5000)}<\/script>
</body></html>`);
    w.document.close();
  }

  return (
    <section className="studentsPage">
      <style>{KARTU_CSS}</style>
      <div className="titleRow">
        <div>
          <h2>Kartu ujian</h2>
          <p className="muted">Kartu peserta {info.penuh} ({info.label}), ukuran 9,7 x 6 cm. Cetak {KERTAS[kertas].baris * 2} kartu per lembar {kertas}.</p>
        </div>
        <Button onClick={cetak} disabled={!tampil.length}>
          <Printer size={16} /> Cetak {tampil.length ? `(${tampil.length})` : ""}
        </Button>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <NavTabs tabs={JENIS.map((j) => ({ key: j.key, label: j.label }))} value={jenis} onChange={setJenis} label="Jenis ujian" />

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div className="toolbar piketBar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, NISN, atau NIM..." />
          </div>
          <select className="selectInset" value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label="Kelas">
            <option value="">Semua kelas</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          <select className="selectInset" value={kertas} onChange={(e) => setKertas(e.target.value as KodeKertas)} aria-label="Ukuran kertas" style={{ minWidth: 120 }}>
            <option value="A4">Kertas A4 (8 kartu)</option>
            <option value="F4">Kertas F4 (10 kartu)</option>
          </select>
          <input
            className="selectInset"
            value={tp}
            onChange={(e) => ubahTp(e.target.value)}
            placeholder="Tahun pelajaran, mis. 2026/2027"
            aria-label="Tahun pelajaran"
            style={{ minWidth: 200 }}
          />
          <input
            type="date"
            className="selectInset"
            value={tgl}
            onChange={(e) => setTgl(e.target.value)}
            aria-label="Tanggal pembuatan (kosongkan untuk titik-titik)"
            title="Tanggal pembuatan (kosongkan untuk titik-titik)"
            style={{ minWidth: 150 }}
          />
          <span className="sumChip">
            Jumlah kartu: <b>{tampil.length}</b>
          </span>
        </div>
      </div>

      {loading ? (
        <p className="muted">Memuat data siswa...</p>
      ) : !tampil.length ? (
        <p className="muted">Tidak ada siswa aktif yang sesuai.</p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
          {tampil.slice(0, 40).map((m) => (
            <div key={m.id} dangerouslySetInnerHTML={{ __html: kartuHtml(m, jenis, tp, kepala.nama, tgl) }} />
          ))}
          {tampil.length > 40 && (
            <p className="muted" style={{ width: "100%" }}>
              Pratinjau menampilkan 40 kartu pertama. Tombol Cetak mencetak semua {tampil.length} kartu.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
