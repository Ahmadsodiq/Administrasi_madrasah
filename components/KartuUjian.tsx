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
.kartu{width:9.7cm;height:6cm;box-sizing:border-box;border-radius:3mm;background:#fff;position:relative;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#111;border:.25mm solid #111;flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.kartu *{box-sizing:border-box}
.kartu .kxbg{position:absolute;right:.08cm;bottom:.48cm;width:4.35cm;height:auto;opacity:.14;pointer-events:none;z-index:0;filter:saturate(.85)}
.kartu .kxlg{position:absolute;left:.4cm;top:.3cm;width:1.25cm;height:1.25cm;z-index:1}
.kartu .kxlg img{width:100%;height:100%;object-fit:contain}
.kartu .kxhd{position:absolute;left:1.8cm;top:.3cm;width:6.1cm;height:1.25cm;display:flex;flex-direction:column;justify-content:center;text-align:center;line-height:1.2;z-index:1}
.kartu .kxhd .t1{font-size:11pt;font-weight:800;letter-spacing:.2pt}
.kartu .kxhd .t2{font-size:6.8pt;font-weight:700;margin-top:.04cm;white-space:nowrap}
.kartu .kxhd .t3{font-size:6.8pt;margin-top:.02cm}
.kartu .kxgr{position:absolute;left:.45cm;top:1.72cm;width:7.4cm;height:.4mm;background:#111;z-index:1}
.kartu .kxsl{position:absolute;left:7.95cm;top:1.64cm;width:.5cm;height:.12cm;background:repeating-linear-gradient(115deg,#111 0 1mm,transparent 1mm 1.8mm);z-index:1}
.kartu .kxrb{position:absolute;right:.4cm;top:0;width:1.1cm;height:1.55cm;background:#111;color:#fff;text-align:center;clip-path:polygon(0 0,100% 0,100% 100%,50% 82%,0 100%);padding-top:.3cm;font-size:7pt;font-weight:800;line-height:1.2;z-index:1}
.kartu .kxrb small{display:block;font-size:6pt;margin-top:.04cm}
.kartu .kxdg{display:none;position:absolute;right:1.7cm;top:0;width:1.4cm;height:.6cm;background:repeating-linear-gradient(135deg,#111 0 .5mm,transparent .5mm 1.5mm)}
.kartu .kxsp{position:absolute;left:0;top:3.2cm;width:.3cm;height:1.4cm;background:repeating-linear-gradient(135deg,#111 0 1.1mm,transparent 1.1mm 2.2mm);z-index:1}
.kartu .kxrw{position:absolute;left:.45cm;display:flex;align-items:center;gap:.2cm;z-index:1}
.kartu .kxic{width:.58cm;height:.58cm;border-radius:1.3mm;background:#111;display:flex;align-items:center;justify-content:center;flex:none}
.kartu .kxic svg{width:.36cm;height:.36cm;fill:#fff}
.kartu .kxtx{position:relative;width:4.6cm;border-bottom:.3mm solid #111;padding-bottom:.04cm;min-height:.58cm;display:flex;flex-direction:column;justify-content:flex-end}
.kartu .kxtx:after{content:"";position:absolute;right:-.5mm;bottom:-.7mm;width:1.2mm;height:1.2mm;border-radius:50%;background:#111}
.kartu .kxtx i{font-style:normal;font-size:4.6pt;letter-spacing:1pt;color:#555;font-weight:700;line-height:1}
.kartu .kxtx b{font-size:7pt;line-height:1.1;font-weight:800;word-break:break-word}
.kartu .kxnm .kxtx b{font-size:6.4pt}
.kartu .kxtt{position:absolute;right:.15cm;top:2.7cm;width:3.5cm;height:2.4cm;text-align:center;font-size:6.5pt;line-height:1.25;z-index:1}
.kartu .kxtt .tg{white-space:nowrap}
.kartu .kxtt .jb{font-weight:700}
.kartu .kxtt .st{position:absolute;left:.15cm;top:.5cm;width:2.5cm;mix-blend-mode:multiply;opacity:.92}
.kartu .kxtt .nk{position:absolute;left:0;right:0;bottom:0;font-weight:800;text-decoration:underline;font-size:6.1pt;white-space:nowrap}
.kartu .kxbt{position:absolute;right:0;bottom:0;width:6.3cm;height:.5cm;background:#111;clip-path:polygon(.45cm 0,100% 0,100% 100%,0 100%);color:#fff;font-size:5.8pt;letter-spacing:1.6pt;font-weight:700;display:flex;align-items:center;justify-content:center;padding-left:.4cm;z-index:1}
.kartu .kxbs{position:absolute;right:6.45cm;bottom:0;width:.7cm;height:.5cm;background:repeating-linear-gradient(135deg,#111 0 .5mm,transparent .5mm 1.5mm);z-index:1}
`;

function kartuHtml(m: Murid, jenis: string, tp: string, kepala: string, tgl: string) {
  return `<div class="kartu">
  <img class="kxbg" src="/bg-kartu.png" alt=""/>
  <div class="kxdg"></div><div class="kxrb">${esc(jenis)}<small>&#9733;</small></div>
  <div class="kxlg"><img src="${LOGO_URL}" alt=""/></div>
  <div class="kxhd"><div class="t1">KARTU PESERTA ${esc(jenis)}</div><div class="t2">${esc(NAMA_MADRASAH_KARTU)}</div><div class="t3">TAHUN PELAJARAN ${esc(tp || "....................")}</div></div>
  <div class="kxgr"></div><div class="kxsl"></div><div class="kxsp"></div>
  <div class="kxrw kxnm" style="top:1.95cm"><div class="kxic"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.5"/><path d="M3.5 21c0-5 3.8-7.5 8.5-7.5s8.5 2.5 8.5 7.5z"/></svg></div><div class="kxtx"><i>NAMA</i><b>${esc(m.nama_lengkap)}</b></div></div>
  <div class="kxrw" style="top:2.75cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M3 5h18v14H3zM6 9h5v2H6zm0 4h8v2H6zm9-4h3v4h-3z" fill-rule="evenodd"/></svg></div><div class="kxtx"><i>NISN</i><b>${esc(m.nisn || "-")}</b></div></div>
  <div class="kxrw" style="top:3.55cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M9 3 8 8H4v3h3.4l-.8 4H3v3h3l-.8 3h3L9 18h4l-.8 3h3l.8-3h4v-3h-3.4l.8-4H21V8h-3.4L18 3h-3l-.6 5h-4l.6-5z"/></svg></div><div class="kxtx"><i>NIM</i><b>${esc(m.nis || "-")}</b></div></div>
  <div class="kxrw" style="top:4.35cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M6 3h12v9H6zM5 14h14v3h-2v4h-2v-4H9v4H7v-4H5z"/></svg></div><div class="kxtx"><i>KELAS</i><b>${esc(namaKelas(m) || "-")}</b></div></div>
  <div class="kxtt"><div class="tg">Jember, ${esc(tglId(tgl) || "............................")}</div><div class="jb">Kepala Madrasah</div>
    <img class="st" src="/stempel.png" alt=""/><div class="nk">${esc(kepala)}</div></div>
  <div class="kxbs"></div><div class="kxbt">SELAMAT MENGERJAKAN</div>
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
