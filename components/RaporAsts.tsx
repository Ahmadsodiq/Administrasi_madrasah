"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Printer, Search, Upload } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import Notice from "./Notice";
import ImportNilai from "./ImportNilai";
import { ALAMAT, KONTAK, KOTA, LOGO_URL, NAMA_MADRASAH, NPSN, NSM } from "../lib/identitas";
import { kepalaAktif } from "../lib/kepala";
import { NAMA_SEMESTER, SEMUA_MAPEL, fmtNilai } from "../lib/mapel";
import { esc } from "../lib/cetak";

const db = supabase();

type Guru = { nama_lengkap: string; gelar_depan: string | null; gelar_belakang: string | null };
type Kelas = { id: string; nama_kelas: string; wali_kelas_id: string | null; gtk: Guru | Guru[] | null };
type Murid = { id: string; nama_lengkap: string; nis: string | null; nisn: string | null; kelas_id: string | null };
type NilaiAsts = { siswa_id: string; semester: number; mapel: string; nilai: number; tapel: string | null };

const KUNCI_TP = "ku-tahun";
const KUNCI_KELAS = "ra-kelas";
const KUNCI_SMT = "ra-semester";
const TITIK = "..............................";

const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglId = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? `${d} ${BLN[m - 1]} ${y}` : "";
};

function namaGuru(g: Guru) {
  return `${g.gelar_depan ? g.gelar_depan + " " : ""}${g.nama_lengkap}${g.gelar_belakang ? ", " + g.gelar_belakang : ""}`;
}

function predikat(n: number) {
  if (n >= 90) return "A";
  if (n >= 80) return "B";
  if (n >= 70) return "C";
  return "D";
}

// ===== Cetak rapor ASTS (satu halaman A4 per siswa) =====
const RAPOR_CSS = `
@page{size:A4;margin:14mm}
html,body{margin:0;padding:0;background:#fff}
.ra{box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;color:#000;page-break-after:always;break-after:page}
.ra.akhir{page-break-after:auto;break-after:auto}
.ra .kop{width:100%;border-collapse:collapse}
.ra .kop td{vertical-align:middle;padding:0}
.ra .kop .lg{width:2.2cm}
.ra .kop .lg img{width:2cm;height:2cm;object-fit:contain}
.ra .kop .tx{text-align:center}
.ra .kop .n1{font-size:13pt;font-weight:800;line-height:1.3}
.ra .kop .n2{font-size:9pt;line-height:1.35}
.ra .kop .n3{font-size:8pt;line-height:1.35}
.ra .gr{border-top:2.5px solid #000;border-bottom:.7px solid #000;height:2px;margin:5px 0 12px}
.ra .jd{text-align:center;font-weight:800;font-size:11pt;line-height:1.45;margin-bottom:12px}
.ra .info{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10pt}
.ra .info td{padding:3px 4px;vertical-align:top}
.ra .info td.k{width:12%}.ra .info td.s{width:2%}.ra .info td.v{width:36%}.ra .info td.k2{width:14%}
.ra table.tb{width:100%;border-collapse:collapse}
.ra table.tb th,.ra table.tb td{border:1px solid #000;padding:5px 8px;font-size:10pt}
.ra table.tb th{text-align:center;background:#eee;font-weight:700}
.ra table.tb td.n,.ra table.tb td.v,.ra table.tb td.p{text-align:center}
.ra table.tb td.m{text-align:left}
.ra table.tb tfoot td{font-weight:700;text-align:center}
.ra table.tb tfoot td:first-child{text-align:left}
.ra .ct{margin-top:16px;font-size:10pt}
.ra .ct .garis{border-bottom:1px dotted #999;height:20px}
.ra .ttd{width:100%;border-collapse:collapse;margin-top:20px;font-size:10pt}
.ra .ttd td{width:50%;vertical-align:top;line-height:1.5}
`;

function raporHtml(opt: {
  siswa: Murid;
  kelas: string;
  wali: string;
  semester: number;
  tapel: string;
  skor: { mapel: string; nilai: number }[];
  jumlah: number;
  rata: number;
  kepala: string;
  nip: string;
  tanggal: string;
  terakhir: boolean;
}) {
  const baris = opt.skor
    .map((s, i) => `<tr><td class="n">${i + 1}</td><td class="m">${esc(s.mapel)}</td><td class="v">${fmtNilai(s.nilai)}</td><td class="p">${predikat(s.nilai)}</td></tr>`)
    .join("");
  return `<div class="ra${opt.terakhir ? " akhir" : ""}">
  <table class="kop"><tr>
    <td class="lg"><img src="${LOGO_URL}" alt=""/></td>
    <td class="tx"><div class="n1">${esc(NAMA_MADRASAH)}</div><div class="n2">${esc(ALAMAT)}</div><div class="n3">NPSN ${esc(NPSN)} &nbsp;|&nbsp; NSM ${esc(NSM)} &nbsp;|&nbsp; ${esc(KONTAK)}</div></td>
  </tr></table>
  <div class="gr"></div>
  <div class="jd">LAPORAN HASIL BELAJAR<br>TENGAH SEMESTER (ASTS)<br>${esc(NAMA_SEMESTER[opt.semester] ?? "")} &nbsp;—&nbsp; TAHUN PELAJARAN ${esc(opt.tapel || "....................")}</div>
  <table class="info">
    <tr><td class="k">Nama</td><td class="s">:</td><td class="v">${esc(opt.siswa.nama_lengkap)}</td><td class="k2">Kelas</td><td class="s">:</td><td>${esc(opt.kelas || "-")}</td></tr>
    <tr><td class="k">NISN</td><td class="s">:</td><td class="v">${esc(opt.siswa.nisn || "-")}</td><td class="k2">Wali Kelas</td><td class="s">:</td><td>${esc(opt.wali || TITIK)}</td></tr>
  </table>
  <table class="tb">
    <thead><tr><th style="width:1cm">No</th><th>Mata Pelajaran</th><th style="width:2cm">Nilai</th><th style="width:2.4cm">Predikat</th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot>
      <tr><td colspan="2">Jumlah Nilai</td><td>${fmtNilai(opt.jumlah)}</td><td></td></tr>
      <tr><td colspan="2">Rata-rata</td><td>${fmtNilai(opt.rata)}</td><td>${predikat(opt.rata)}</td></tr>
    </tfoot>
  </table>
  <div class="ct">Catatan Wali Kelas:<div class="garis"></div><div class="garis"></div></div>
  <table class="ttd"><tr>
    <td>Mengetahui,<br>Kepala Madrasah<br><br><br><br><b>${esc(opt.kepala)}</b><br>${esc(opt.nip)}</td>
    <td>${esc(KOTA)}, ${esc(opt.tanggal)}<br>Wali Kelas<br><br><br><br><b>${esc(opt.wali || TITIK)}</b></td>
  </tr></table>
</div>`;
}

export default function RaporAsts() {
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [murid, setMurid] = useState<Murid[]>([]);
  const [nilai, setNilai] = useState<NilaiAsts[]>([]);
  const [semester, setSemester] = useState(1);
  const [tapel, setTapel] = useState("");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [nilaiLoading, setNilaiLoading] = useState(false);
  const [tabelHilang, setTabelHilang] = useState(false);
  const [importTerbuka, setImportTerbuka] = useState(false);

  useEffect(() => {
    (async () => {
      const [k, t] = await Promise.all([
        db.from("kelas").select("id,nama_kelas,wali_kelas_id,gtk(nama_lengkap,gelar_depan,gelar_belakang)").eq("aktif", true).order("nama_kelas"),
        db.from("tahun_pelajaran").select("nama").order("nama", { ascending: false }).limit(1),
      ]);
      if (k.error) setMsg(k.error.message);
      const list = (k.data ?? []) as Kelas[];
      setKelas(list);
      let simpanTp = "";
      let simpanKelas = "";
      let simpanSmt = "";
      try {
        simpanTp = localStorage.getItem(KUNCI_TP) || "";
        simpanKelas = localStorage.getItem(KUNCI_KELAS) || "";
        simpanSmt = localStorage.getItem(KUNCI_SMT) || "";
      } catch {}
      setTapel(simpanTp || (t.data?.[0] as any)?.nama || "");
      setKelasId(list.some((x) => x.id === simpanKelas) ? simpanKelas : "");
      const smt = Number(simpanSmt);
      if (smt >= 1 && smt <= 6) setSemester(smt);

      // siswa aktif (halaman 1000 baris per permintaan)
      const semua: Murid[] = [];
      for (let dari = 0; ; dari += 1000) {
        const r = await db
          .from("siswa")
          .select("id,nama_lengkap,nis,nisn,kelas_id")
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

  async function muatNilai(smt: number, tp: string) {
    setNilaiLoading(true);
    const semua: NilaiAsts[] = [];
    let hilang = false;
    for (let dari = 0; ; dari += 1000) {
      let q = db.from("nilai_asts").select("siswa_id,semester,mapel,nilai,tapel").eq("semester", smt);
      if (tp.trim()) q = q.eq("tapel", tp.trim());
      const r = await q.range(dari, dari + 999);
      if (r.error) {
        if (/relation|does not exist|PGRST205/i.test(r.error.message)) hilang = true;
        else setMsg(r.error.message);
        break;
      }
      semua.push(...((r.data ?? []) as any[]));
      if ((r.data ?? []).length < 1000) break;
    }
    setTabelHilang(hilang);
    setNilai(semua);
    setNilaiLoading(false);
  }

  useEffect(() => {
    if (!loading) muatNilai(semester, tapel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester, tapel, loading]);

  function ubahTapel(v: string) {
    setTapel(v);
    try {
      localStorage.setItem(KUNCI_TP, v);
    } catch {}
  }

  function pilihKelas(id: string) {
    setKelasId(id);
    try {
      localStorage.setItem(KUNCI_KELAS, id);
    } catch {}
  }

  function pilihSemester(n: number) {
    setSemester(n);
    try {
      localStorage.setItem(KUNCI_SMT, String(n));
    } catch {}
  }

  const namaKelas = (m: Murid) => kelas.find((k) => k.id === m.kelas_id)?.nama_kelas ?? "";

  const waliKelas = (idKelas?: string | null) => {
    const k = kelas.find((x) => x.id === (idKelas ?? ""));
    const g = k?.gtk ? (Array.isArray(k.gtk) ? k.gtk[0] : k.gtk) : null;
    return g ? namaGuru(g) : "";
  };

  const nilaiMap = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    nilai.forEach((n) => {
      if (!m.has(n.siswa_id)) m.set(n.siswa_id, new Map());
      m.get(n.siswa_id)!.set(n.mapel, Number(n.nilai));
    });
    return m;
  }, [nilai]);

  const siswaTampil = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return murid
      .filter((m) => !kelasId || m.kelas_id === kelasId)
      .filter((m) => !kw || `${m.nama_lengkap} ${m.nis ?? ""} ${m.nisn ?? ""}`.toLowerCase().includes(kw))
      .sort((a, b) => namaKelas(a).localeCompare(namaKelas(b), "id", { numeric: true }) || a.nama_lengkap.localeCompare(b.nama_lengkap, "id"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [murid, kelasId, q, kelas]);

  const mapelTerisi = useMemo(() => {
    const ada = new Set<string>();
    siswaTampil.forEach((s) => nilaiMap.get(s.id)?.forEach((_, mp) => ada.add(mp)));
    return SEMUA_MAPEL.filter((m) => ada.has(m));
  }, [siswaTampil, nilaiMap]);

  const denganNilai = useMemo(
    () => siswaTampil.filter((s) => (nilaiMap.get(s.id)?.size ?? 0) > 0),
    [siswaTampil, nilaiMap]
  );

  const rataSiswa = (id: string) => {
    const v = mapelTerisi.map((mp) => nilaiMap.get(id)?.get(mp)).filter((x): x is number => typeof x === "number");
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };

  function cetakRapor() {
    if (!denganNilai.length) {
      setMsg("Belum ada siswa dengan nilai ASTS untuk dicetak.");
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
      return;
    }
    const kepala = kepalaAktif();
    const tanggal = tglId(new Date().toISOString().slice(0, 10));
    const halaman = denganNilai
      .map((s, i) => {
        const nm = nilaiMap.get(s.id)!;
        const skor = SEMUA_MAPEL.filter((mp) => nm.has(mp)).map((mp) => ({ mapel: mp, nilai: nm.get(mp)! }));
        const jumlah = skor.reduce((a, b) => a + b.nilai, 0);
        const rata = skor.length ? jumlah / skor.length : 0;
        return raporHtml({
          siswa: s,
          kelas: namaKelas(s),
          wali: waliKelas(s.kelas_id),
          semester,
          tapel,
          skor,
          jumlah,
          rata,
          kepala: kepala.nama,
          nip: kepala.nip,
          tanggal,
          terakhir: i === denganNilai.length - 1,
        });
      })
      .join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Rapor ASTS ${esc(NAMA_SEMESTER[semester] ?? "")}</title><base href="${location.origin}/"><style>@page{size:A4;margin:14mm}${RAPOR_CSS}</style></head><body>${halaman}<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
    w.document.close();
  }

  const thT: CSSProperties = { border: "1px solid rgba(128,128,128,.45)", padding: "6px 8px", textAlign: "center", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" };
  const tdT: CSSProperties = { border: "1px solid rgba(128,128,128,.45)", padding: "6px 8px", textAlign: "center", fontSize: 13, whiteSpace: "nowrap" };
  const tdNama: CSSProperties = { ...tdT, textAlign: "left", whiteSpace: "normal" };

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>Rapor ASTS</h2>
          <p className="muted">
            Laporan hasil belajar tengah semester per siswa, dari nilai ASTS yang diimpor dari Excel (mis. ekspor RDM). Satu
            siswa satu halaman A4. Nilai yang diimpor ulang menimpa nilai semester yang sama.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setImportTerbuka(true)}>
            <Upload size={16} /> Impor nilai ASTS
          </Button>
          <Button onClick={cetakRapor} disabled={!denganNilai.length}>
            <Printer size={16} /> Cetak rapor ASTS {denganNilai.length ? `(${denganNilai.length})` : ""}
          </Button>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />
      {tabelHilang && (
        <div className="notice">
          Tabel nilai_asts belum ada. Jalankan dulu <b>supabase/nilai_asts.sql</b> di Supabase SQL Editor, lalu muat ulang
          halaman ini.
        </div>
      )}

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div className="toolbar piketBar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau NISN..." />
          </div>
          <select className="selectInset" value={kelasId} onChange={(e) => pilihKelas(e.target.value)} aria-label="Kelas">
            <option value="">Semua kelas</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          <select className="selectInset" value={semester} onChange={(e) => pilihSemester(Number(e.target.value))} aria-label="Semester">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {NAMA_SEMESTER[n]}
              </option>
            ))}
          </select>
          <input
            className="selectInset"
            value={tapel}
            onChange={(e) => ubahTapel(e.target.value)}
            placeholder="Tahun pelajaran, mis. 2026/2027"
            aria-label="Tahun pelajaran"
            style={{ minWidth: 200 }}
          />
          <span className="sumChip">
            Siswa: <b>{siswaTampil.length}</b>
          </span>
          <span className="sumChip">
            Sudah ada nilai: <b>{denganNilai.length}</b>
          </span>
        </div>
      </div>

      {loading || nilaiLoading ? (
        <p className="muted">Memuat data...</p>
      ) : !siswaTampil.length ? (
        <p className="muted">Tidak ada siswa aktif yang sesuai.</p>
      ) : (
        <>
          {!denganNilai.length && (
            <p className="muted">Belum ada nilai ASTS untuk {NAMA_SEMESTER[semester]} ini. Tekan “Impor nilai ASTS” untuk mengisi dari Excel.</p>
          )}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ ...thT, textAlign: "left" }}>Nama</th>
                  <th style={thT}>NISN</th>
                  <th style={thT}>Kelas</th>
                  {mapelTerisi.map((mp) => (
                    <th key={mp} style={thT}>
                      {mp}
                    </th>
                  ))}
                  <th style={thT}>Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {siswaTampil.map((s) => {
                  const rata = rataSiswa(s.id);
                  return (
                    <tr key={s.id}>
                      <td style={tdNama}>{s.nama_lengkap}</td>
                      <td style={tdT}>{s.nisn || "-"}</td>
                      <td style={tdT}>{namaKelas(s) || "-"}</td>
                      {mapelTerisi.map((mp) => (
                        <td key={mp} style={tdT}>
                          {nilaiMap.get(s.id)?.get(mp) ?? "-"}
                        </td>
                      ))}
                      <td style={tdT}>{rata === null ? "-" : fmtNilai(rata)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            Yang dicetak hanya siswa yang tampil di atas dan sudah ada nilainya. Predikat di rapor: A (90–100), B (80–89), C
            (70–79), D (di bawah 70).
          </p>
        </>
      )}

      {importTerbuka && (
        <ImportNilai
          siswa={murid}
          tabel="nilai_asts"
          judul="Import Nilai ASTS (Semester 1–6)"
          tapelAwal={tapel}
          onClose={() => setImportTerbuka(false)}
          onDone={() => {
            setImportTerbuka(false);
            muatNilai(semester, tapel);
          }}
        />
      )}
    </section>
  );
}
