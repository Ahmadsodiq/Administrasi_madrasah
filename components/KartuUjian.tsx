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
  { key: "ASAS", label: "ASAS", penuh: "Asesmen Sumatif Akhir Semester" },
  { key: "ASAT", label: "ASAT", penuh: "Asesmen Sumatif Akhir Tahun" },
] as const;

const NAMA_MADRASAH_KARTU = 'MTs. “UNGGULAN” AL-QODIRI I JEMBER';
const KUNCI_TP = "ku-tahun";

const KERTAS = {
  A4: { nama: "A4", w: 21, h: 29.7, baris: 4, atas: 1.2, kiri: 0.65, size: "A4" },
  F4: { nama: "F4", w: 21.5, h: 33, baris: 5, atas: 1.0, kiri: 0.9, size: "21.5cm 33cm" },
} as const;
type KodeKertas = keyof typeof KERTAS;

const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglId = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? `${d} ${BLN[m - 1]} ${y}` : "";
};

const namaKelas = (m: Murid) => (Array.isArray(m.kelas) ? m.kelas[0]?.nama_kelas : m.kelas?.nama_kelas) ?? "";

// Ukuran kartu 9,7 cm x 6 cm. Dipakai untuk pratinjau di layar dan untuk cetak.
const KARTU_CSS = `
.kartu{width:9.7cm;height:6cm;box-sizing:border-box;border-radius:0;background:#fff;position:relative;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#000;border:.2mm solid #bbb;flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.kartu *{box-sizing:border-box}
.kartu .kxbg{position:absolute;left:50%;top:51%;transform:translate(-50%,-50%);width:5.4cm;height:auto;opacity:.08;pointer-events:none;z-index:0;filter:saturate(.85)}
.kartu .kxlg{position:absolute;left:.45cm;top:.24cm;width:1.48cm;height:1.48cm;z-index:2}
.kartu .kxlg img{width:100%;height:100%;object-fit:contain}
.kartu .kxhd{position:absolute;left:1.95cm;top:.24cm;width:6.45cm;height:1.48cm;display:flex;flex-direction:column;justify-content:center;text-align:center;line-height:1.22;z-index:2}
.kartu .kxhd .t1{font-size:12.8pt;font-weight:800;letter-spacing:.3pt;color:#000}
.kartu .kxhd .t2{font-size:7.4pt;font-weight:700;margin-top:.04cm;white-space:nowrap;color:#000}
.kartu .kxhd .t3{font-size:7.4pt;font-weight:500;margin-top:.03cm;color:#111}
.kartu .kxgr{position:absolute;left:.45cm;right:.45cm;top:1.82cm;height:.45mm;background:#0f6b3f;z-index:2}
.kartu .kxrb{position:absolute;right:.45cm;top:0;width:.78cm;height:1.58cm;background:#0f6b3f;color:#fff;display:flex;align-items:center;justify-content:center;clip-path:polygon(0 0,100% 0,100% 100%,50% 82%,0 100%);padding-bottom:.18cm;z-index:2}
.kartu .kxrb span{writing-mode:vertical-rl;text-orientation:mixed;font-size:7.5pt;font-weight:800;letter-spacing:.8pt;line-height:1;white-space:nowrap}
.kartu .kxrw{position:absolute;left:.52cm;display:flex;align-items:center;gap:.24cm;z-index:2}
.kartu .kxic{width:.66cm;height:.66cm;border-radius:1.4mm;background:#0f6b3f;display:flex;align-items:center;justify-content:center;flex:none}
.kartu .kxic svg{width:.4cm;height:.4cm;fill:#fff}
.kartu .kxtx{position:relative;width:3.45cm;border-bottom:.3mm solid #444;padding-bottom:.05cm;min-height:.66cm;display:flex;flex-direction:column;justify-content:center}
.kartu .kxnm .kxtx{width:5.6cm}
.kartu .kxtx i{font-style:normal;font-size:5.6pt;letter-spacing:.4pt;color:#222;font-weight:500;line-height:1.1;margin-bottom:.03cm}
.kartu .kxtx b{font-size:8.6pt;line-height:1.05;font-weight:800;color:#000;word-break:break-word}
.kartu .kxnm .kxtx b{font-size:8pt}
.kartu .kxtt{position:absolute;right:.35cm;top:3.22cm;width:3.7cm;height:2.1cm;text-align:center;font-size:6.4pt;line-height:1.25;color:#000;z-index:2}
.kartu .kxtt .tg{white-space:nowrap;font-weight:700}
.kartu .kxtt .jb{font-weight:700}
.kartu .kxtt .st{position:absolute;left:.35cm;top:.32cm;width:2.3cm;mix-blend-mode:multiply;opacity:.92;pointer-events:none}
.kartu .kxtt .nk{position:absolute;left:0;right:0;bottom:0;font-weight:800;font-size:6.6pt;white-space:nowrap;color:#000}
.kartu .kxbt{position:absolute;left:0;right:0;bottom:0;height:.48cm;background:#0f6b3f;color:#fff;font-size:6.8pt;letter-spacing:1.5pt;font-weight:800;display:flex;align-items:center;justify-content:center;z-index:2}
`;

function kartuHtml(m: Murid, jenis: string, tp: string, kepala: string, tgl: string, urut?: number) {
  const len = m.nama_lengkap.trim().length;
  const ukuranNama = len > 36 ? "6.1pt" : len > 26 ? "6.9pt" : "8pt";

  return `<div class="kartu">
  <img class="kxbg" src="/bg-kartu.png" alt=""/>
  <div class="kxrb"><span>${esc(jenis)} &#9733;</span></div>
  <div class="kxlg"><img src="${LOGO_URL}" alt=""/></div>
  <div class="kxhd"><div class="t1">KARTU PESERTA ${esc(jenis)}</div><div class="t2">${esc(NAMA_MADRASAH_KARTU)}</div><div class="t3">TAHUN PELAJARAN ${esc(tp || "....................")}</div></div>
  <div class="kxgr"></div>
  <div class="kxrw kxnm" style="top:2.05cm"><div class="kxic"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M4 20.5c0-4.4 3.6-6.8 8-6.8s8 2.4 8 6.8z"/></svg></div><div class="kxtx"><i>NAMA</i><b style="font-size:${ukuranNama}">${esc(m.nama_lengkap)}</b></div></div>
  <div class="kxrw" style="top:2.87cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5L14 3.5zM8 11h8v1.6H8V11zm0 3.2h8v1.6H8v-1.6zm0 3.2h5v1.6H8v-1.6z"/></svg></div><div class="kxtx"><i>NISN</i><b>${esc(m.nisn || "-")}</b></div></div>
  <div class="kxrw" style="top:3.69cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M12 5.5C9.8 4.2 6.8 3.8 3.5 4.2A1 1 0 0 0 2.6 5.2v12.6a1 1 0 0 0 1.1 1c3.1-.4 6 0 8.3 1.4 2.3-1.4 5.2-1.8 8.3-1.4a1 1 0 0 0 1.1-1V5.2a1 1 0 0 0-.9-1c-3.3-.4-6.3 0-8.5 1.3zm-1 12.3c-1.9-.9-4.1-1.2-6.4-1V6.1c2.3-.2 4.5.1 6.4 1.1v10.6zm8.4-1c-2.3-.2-4.5.1-6.4 1V7.2c1.9-1 4.1-1.3 6.4-1.1v10.7z"/></svg></div><div class="kxtx"><i>KELAS</i><b>${esc(namaKelas(m) || "-")}</b></div></div>
  <div class="kxrw" style="top:4.51cm"><div class="kxic"><svg viewBox="0 0 24 24"><path d="M9 3 8 8H4v3h3.4l-.8 4H3v3h3l-.8 3h3L9 18h4l-.8 3h3l.8-3h4v-3h-3.4l.8-4H21V8h-3.4L18 3h-3l-.6 5h-4l.6-5z"/></svg></div><div class="kxtx"><i>NO. URUT</i><b>${esc(String(urut ?? "-"))}</b></div></div>
  <div class="kxtt"><div class="tg">Jember, ${esc(tglId(tgl) || "............................")}</div><div class="jb">Kepala Madrasah</div>
    <img class="st" src="/stempel.png" alt=""/><div class="nk">${esc(kepala)}</div></div>
  <div class="kxbt">SELAMAT MENGERJAKAN</div>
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

  // Nomor urut = urutan nama siswa di kelasnya (A-Z), tetap walau daftar disaring.
  const urutMap = useMemo(() => {
    const perKelas: Record<string, Murid[]> = {};
    murid.forEach((m) => (perKelas[m.kelas_id ?? ""] ||= []).push(m));
    const r: Record<string, number> = {};
    Object.values(perKelas).forEach((a) => {
      a.sort((x, y) => x.nama_lengkap.localeCompare(y.nama_lengkap, "id")).forEach((m, i) => (r[m.id] = i + 1));
    });
    return r;
  }, [murid]);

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
          .map((m) => kartuHtml(m, jenis, tp, kepala.nama, tgl, urutMap[m.id]))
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
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau NISN..." />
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
            <div key={m.id} dangerouslySetInnerHTML={{ __html: kartuHtml(m, jenis, tp, kepala.nama, tgl, urutMap[m.id]) }} />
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