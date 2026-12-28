"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCheck, Save, Download, Printer } from "lucide-react";
import { supabase } from "../lib/supabase";
import { catat } from "../lib/log";
import { Button } from "./arc/button/button";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";
import { kepalaAktif } from "../lib/kepala";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };
type Murid = { id: string; nama_lengkap: string; nis: string | null };
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const geser = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const tglPendek = (s?: string | null) => {
  if (!s) return "";
  const d = parse(s);
  return `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
};
const tglPanjang = (s: string) => {
  const d = parse(s);
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

/* Hari libur mingguan madrasah: Minggu (hari sekolah Senin–Sabtu,
   sama seperti modul Piket yang memakai HARI_SEKOLAH = [1..6]).
   Setoran mufradhat & vocabulary di hari Minggu tidak dicatat dan
   tidak dihitung di rekap bulanan. */
const hariKe = (s: string) => {
  const g = parse(s).getDay();
  return g === 0 ? 7 : g;
};
const adalahLibur = (s: string) => hariKe(s) === 7;

const KUNCI_KELAS = "wk-kelas";

export default function WaliKelas() {
  const [tab, setTab] = useState("mufradhat");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [murid, setMurid] = useState<Murid[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    db.from("kelas")
      .select("id,nama_kelas")
      .eq("aktif", true)
      .order("nama_kelas")
      .then(({ data, error }) => {
        if (error) setMsg(error.message);
        const list = (data ?? []) as Kelas[];
        setKelas(list);
        let awal = "";
        try {
          awal = localStorage.getItem(KUNCI_KELAS) || "";
        } catch {}
        setKelasId(list.some((k) => k.id === awal) ? awal : list[0]?.id ?? "");
        setLoading(false);
      });
  }, []);

  function pilihKelas(id: string) {
    setKelasId(id);
    try {
      localStorage.setItem(KUNCI_KELAS, id);
    } catch {}
  }

  useEffect(() => {
    if (!kelasId) {
      setMurid([]);
      return;
    }
    let batal = false;
    db.from("siswa")
      .select("id,nama_lengkap,nis")
      .eq("kelas_id", kelasId)
      .eq("status_siswa", "Aktif")
      .order("nama_lengkap")
      .then(({ data, error }) => {
        if (batal) return;
        if (error) setMsg(error.message);
        setMurid((data ?? []) as Murid[]);
      });
    return () => {
      batal = true;
    };
  }, [kelasId]);

  const kelasNama = kelas.find((k) => k.id === kelasId)?.nama_kelas ?? "";

  async function cetakDaftarHadirRapor() {
    if (!kelasId) return setMsg("Pilih kelas dulu.");
    const [{ data: siswa, error }, { data: kls }] = await Promise.all([
      db.from("siswa").select("nama_lengkap")
        .eq("kelas_id", kelasId).eq("status_siswa", "Aktif").order("nama_lengkap"),
      db.from("kelas").select("nama_kelas,wali_kelas_id,tahun_pelajaran(nama),gtk(nama_lengkap,gelar_depan,gelar_belakang)").eq("id", kelasId).maybeSingle(),
    ]);
    if (error) return setMsg(error.message);
    const gWali: any = Array.isArray((kls as any)?.gtk) ? (kls as any).gtk[0] : (kls as any)?.gtk;
    const namaWali = gWali ? [gWali.gelar_depan, gWali.nama_lengkap].filter(Boolean).join(" ") + (gWali.gelar_belakang ? `, ${gWali.gelar_belakang}` : "") : "";
    const tpObj: any = Array.isArray((kls as any)?.tahun_pelajaran) ? (kls as any).tahun_pelajaran[0] : (kls as any)?.tahun_pelajaran;
    const namaTapel = tpObj?.nama ?? "";
    const jumlah = (siswa ?? []).length;
    // F4 tegak: ruang tabel sekitar 205mm setelah kop, judul, dan tanda tangan bawah.
    const tinggiBaris = Math.max(24, Math.min(44, Math.floor(775 / Math.max(jumlah, 1))));
    const ukuranFont = jumlah > 28 ? "10pt" : "11pt";
    const baris = (siswa ?? []).map((s: any, i: number) => {
      const ortu = "";
      const hp = "";
      const sisi = i % 2 === 0 ? "kiri" : "kanan";
      return `<tr><td class="no">${i + 1}</td><td>${esc(s.nama_lengkap)}</td><td>${esc(ortu)}</td><td>${esc(hp)}</td><td class="ttd"><span class="${sisi}">${i + 1}. ............</span></td></tr>`;
    }).join("");
    const body = `
<div class="judul">DAFTAR HADIR PENGAMBILAN RAPOR</div>
<div class="info"><span>Kelas: <b>${esc(kelasNama)}</b>${namaWali ? ` · Wali Kelas: <b>${esc(namaWali)}</b>` : ""}</span><span>Tahun Pelajaran ${esc(namaTapel)}</span></div>
<table class="hadir">
<thead><tr><th style="width:6%">No</th><th style="width:29%">Nama Siswa</th><th style="width:25%">Nama Wali / Orang Tua</th><th style="width:18%">No. HP</th><th style="width:22%">Tanda Tangan</th></tr></thead>
<tbody>${baris}</tbody>
</table>
<div class="ttdBawah">
<div>Mengetahui,<br>Kepala Madrasah<div class="ruang"></div><b><u>${esc(kepalaAktif().nama)}</u></b></div>
<div>Jember, ....................<br>Wali Kelas<div class="ruang"></div><b><u>${esc(namaWali || "........................")}</u></b></div>
</div>`;
    bukaCetak(`Daftar Hadir Pengambilan Rapor ${kelasNama}`, body, `
@page{size:215mm 330mm;margin:12mm}
.judul{font-size:14pt}
.info{display:flex;justify-content:space-between;font-size:11pt;margin:4px 0 10px}
table.hadir{width:100%;border-collapse:collapse;table-layout:fixed;font-size:${ukuranFont}}
table.hadir th,table.hadir td{border:1px solid #000;padding:5px 7px;vertical-align:middle}
table.hadir th{text-align:center;background:#f0f0f0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table.hadir td.no{text-align:center;width:36px}
table.hadir td.ttd{height:${tinggiBaris}px;position:relative}
table.hadir td.ttd span{position:absolute;bottom:4px;font-size:10.5pt;color:#333}
table.hadir td.ttd span.kiri{left:8px}
table.hadir td.ttd span.kanan{right:8px;text-align:right}
thead{display:table-header-group}
tr{page-break-inside:avoid}
.ttdBawah{display:flex;justify-content:space-between;margin-top:26px;font-size:11pt;page-break-inside:avoid}
.ttdBawah div{width:42%;text-align:center}
.ttdBawah .ruang{height:64px}
`);
  }

  return (
    <section className="studentsPage piket">
      <style>{`
@media (max-width:760px){
.wkTabel table{font-size:13.5px}
.wkTabel th,.wkTabel td{padding:7px 6px;vertical-align:middle}
.wkTabel td b{font-size:13.5px;line-height:1.3}
.wkTabel td small{font-size:11.5px;color:var(--text-muted)}
.wkTabel .segGroup{display:flex;flex-wrap:nowrap;gap:5px}
.wkTabel .seg{flex:1 1 auto;white-space:nowrap;padding:7px 9px;font-size:12.5px;border-radius:999px;min-height:36px;box-shadow:none}
.wkTabel .seg.on.Setor,.wkTabel .seg.on.Hadir{background:#14532d;color:#fff}
.wkTabel .seg.on.Belum,.wkTabel .seg.on.Alpa{background:#fee2e2;color:#991b1b}
.wkTabel .seg.on.Izin{background:#dbeafe;color:#1d4ed8}
.wkTabel .seg.on.Sakit{background:#fef3c7;color:#92400e}
}
`}</style>
      <div className="titleRow">
        <div>
          <h2>Wali kelas</h2>
          <p className="muted">Catat setoran mufradhat, setoran vocabulary, dan kehadiran pembacaan khulasoh untuk kelas yang Anda ampu.</p>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div className="toolbar piketBar">
          <select className="selectInset" value={kelasId} onChange={(e) => pilihKelas(e.target.value)} aria-label="Kelas">
            {!kelas.length && <option value="">{loading ? "Memuat kelas..." : "Belum ada kelas aktif"}</option>}
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          <span className="sumChip">
            Jumlah siswa aktif: <b>{murid.length}</b>
          </span>
          <button className="secondary" onClick={cetakDaftarHadirRapor} disabled={!kelasId}>
            <Printer size={16} /> Daftar Hadir Pengambilan Rapor
          </button>
        </div>
      </div>

      <NavTabs
        tabs={[
          { key: "mufradhat", label: "Setoran Mufradhat" },
          { key: "vocabulary", label: "Setoran Vocabulary" },
          { key: "khulasoh", label: "Kehadiran Khulasoh" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "mufradhat" && (
        <CatatHarian
          key="mufradhat"
          kelasId={kelasId}
          kelasNama={kelasNama}
          murid={murid}
          setMsg={setMsg}
          tabel="mufradhat_harian"
          pilihan={["Setor", "Belum setor"]}
          awal="Belum setor"
          utama="Setor"
          judul="Rekap Setoran Mufradhat"
          semuaLabel="Setor semua"
          pakaiMateri
          materiLabel="mufradhat"
          lewatiLibur
        />
      )}
      {tab === "vocabulary" && (
        <CatatHarian
          key="vocabulary"
          kelasId={kelasId}
          kelasNama={kelasNama}
          murid={murid}
          setMsg={setMsg}
          tabel="vocabulary_harian"
          pilihan={["Setor", "Belum setor"]}
          awal="Belum setor"
          utama="Setor"
          judul="Rekap Setoran Vocabulary"
          semuaLabel="Setor semua"
          pakaiMateri
          materiLabel="vocabulary"
          lewatiLibur
        />
      )}
      {tab === "khulasoh" && (
        <CatatHarian
          key="khulasoh"
          kelasId={kelasId}
          kelasNama={kelasNama}
          murid={murid}
          setMsg={setMsg}
          tabel="khulasoh_hadir"
          pilihan={["Hadir", "Izin", "Sakit", "Alpa"]}
          awal="Hadir"
          utama="Hadir"
          judul="Rekap Kehadiran Pembacaan Khulasoh"
          semuaLabel="Hadir semua"
        />
      )}
    </section>
  );
}

/* -------- Pencatatan harian per siswa (dipakai mufradhat, vocabulary & khulasoh) -------- */

type Props = {
  kelasId: string;
  kelasNama: string;
  murid: Murid[];
  setMsg: (m: string) => void;
  tabel: "mufradhat_harian" | "vocabulary_harian" | "khulasoh_hadir";
  pilihan: string[];
  awal: string; // status bawaan sebelum dicatat
  utama: string; // status yang dihitung sebagai persen
  judul: string;
  semuaLabel: string;
  pakaiMateri?: boolean;
  materiLabel?: string;
  /** Jika true, hari libur mingguan (Minggu) tidak bisa dicatat dan tidak dihitung di rekap. */
  lewatiLibur?: boolean;
};

const kelasSeg = (s: string) => s.split(" ")[0]; // "Belum setor" -> "Belum"

function CatatHarian({ kelasId, kelasNama, murid, setMsg, tabel, pilihan, awal, utama, judul, semuaLabel, pakaiMateri, materiLabel, lewatiLibur }: Props) {
  const hariIni = iso(new Date());
  const [mode, setMode] = useState<"catat" | "rekap">("catat");
  const [tanggal, setTanggal] = useState(hariIni);
  const [bulan, setBulan] = useState(hariIni.slice(0, 7));
  const [status, setStatus] = useState<Record<string, string>>({});
  const [materi, setMateri] = useState("");
  const [sudahAda, setSudahAda] = useState(false);
  const [rekap, setRekap] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const salahTabel = (m: string) =>
    /relation|does not exist/i.test(m) ? "Tabel belum ada. Jalankan dulu file SQL menu Wali Kelas di Supabase SQL Editor." : m;

  useEffect(() => {
    if (mode !== "catat" || !kelasId) return;
    let batal = false;
    (async () => {
      const ids = murid.map((m) => m.id);
      const peta: Record<string, string> = {};
      ids.forEach((id) => (peta[id] = awal));
      let ada = false;
      let mt = "";
      if (ids.length) {
        const { data, error } = await db.from(tabel).select("*").eq("tanggal", tanggal).in("siswa_id", ids);
        if (batal) return;
        if (error) setMsg(salahTabel(error.message));
        (data ?? []).forEach((r: any) => {
          if (pilihan.includes(r.status)) {
            peta[r.siswa_id] = r.status;
            ada = true;
            if (r.materi && !mt) mt = r.materi;
          }
        });
      }
      setStatus(peta);
      setMateri(mt);
      setSudahAda(ada);
    })();
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, kelasId, tanggal, murid, tabel]);

  useEffect(() => {
    if (mode !== "rekap" || !murid.length) {
      setRekap([]);
      return;
    }
    let batal = false;
    (async () => {
      const [y, m] = bulan.split("-").map(Number);
      const { data, error } = await db
        .from(tabel)
        .select("*")
        .gte("tanggal", `${y}-${pad(m)}-01`)
        .lte("tanggal", iso(new Date(y, m, 0)))
        .in("siswa_id", murid.map((x) => x.id))
        .range(0, 9999);
      if (batal) return;
      if (error) setMsg(salahTabel(error.message));
      setRekap(data ?? []);
    })();
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, bulan, murid, tabel]);

  function semua(s: string) {
    const p: Record<string, string> = {};
    murid.forEach((m) => (p[m.id] = s));
    setStatus(p);
  }

  async function simpan() {
    if (lewatiLibur && adalahLibur(tanggal)) {
      setMsg("Hari Minggu libur — setoran tidak dicatat.");
      return;
    }
    setBusy(true);
    const rows = murid.map((m) => ({
      siswa_id: m.id,
      kelas_id: kelasId,
      tanggal,
      status: status[m.id] ?? awal,
      ...(pakaiMateri ? { materi: materi.trim() || null } : {}),
    }));
    const { error } = await db.from(tabel).upsert(rows, { onConflict: "tanggal,siswa_id" });
    setBusy(false);
    if (error) setMsg(salahTabel(error.message));
    else {
      catat("Wali kelas", `Simpan ${tabel}`, `${tanggal}: ${rows.length} siswa`);
      setSudahAda(true);
      setMsg("Data berhasil disimpan.");
    }
  }

  const hitung = (s: string) => murid.filter((m) => status[m.id] === s).length;

  const hasil = useMemo(() => {
    // Hari libur mingguan (Minggu) dikeluarkan dari hitungan rekap,
    // termasuk data Minggu yang telanjur tercatat sebelumnya.
    const efektif = lewatiLibur ? rekap.filter((r) => !adalahLibur(r.tanggal)) : rekap;
    const tgl = new Set(efektif.map((r) => r.tanggal));
    const daftarMateri = Array.from(
      new Map(efektif.filter((r) => r.materi).map((r) => [r.tanggal, `${tglPendek(r.tanggal)}: ${r.materi}`])).entries(),
    )
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map((x) => x[1]);
    return {
      pertemuan: tgl.size,
      materi: daftarMateri,
      data: murid.map((m) => {
        const c: Record<string, number> = {};
        pilihan.forEach((p) => (c[p] = 0));
        efektif.filter((r) => r.siswa_id === m.id).forEach((r) => (c[r.status] = (c[r.status] ?? 0) + 1));
        const total = pilihan.reduce((n, p) => n + c[p], 0);
        return { m, c, persen: total ? Math.round((c[utama] / total) * 100) : 0 };
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rekap, murid, lewatiLibur]);

  const liburHariIni = !!lewatiLibur && adalahLibur(tanggal);

  const [yy, mm] = bulan.split("-").map(Number);
  const namaBulan = `${BULAN[(mm || 1) - 1]} ${yy}`;

  async function unduh() {
    const XLSX = await import("xlsx");
    const aoa: any[][] = [
      [judul],
      [`Kelas ${kelasNama} - ${namaBulan}`],
      [],
      ["No", "Nama", ...pilihan, `% ${utama}`],
      ...hasil.data.map(({ m, c, persen }, i) => [i + 1, m.nama_lengkap, ...pilihan.map((p) => c[p]), persen]),
    ];
    if (hasil.materi.length) aoa.push([], ["Materi"], ...hasil.materi.map((x) => [x]));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap");
    XLSX.writeFile(wb, `${judul.replace(/\s+/g, "_")}_${kelasNama}_${bulan}.xlsx`);
  }

  function cetak() {
    const kepala = pilihan.map((p) => `<th>${esc(p)}</th>`).join("");
    const isi = hasil.data
      .map(({ m, c, persen }, i) => `<tr><td>${i + 1}</td><td class="n">${esc(m.nama_lengkap)}</td>${pilihan.map((p) => `<td>${c[p]}</td>`).join("")}<td>${persen}%</td></tr>`)
      .join("");
    const mt = hasil.materi.length ? `<p style="margin-top:14px"><b>Materi:</b></p><ul>${hasil.materi.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    bukaCetak(
      `${judul} ${kelasNama} ${namaBulan}`,
      `<div style="text-align:center;font-weight:bold;font-size:13pt">${esc(judul.toUpperCase())}</div>
       <div style="text-align:center;margin-bottom:14px">Kelas ${esc(kelasNama)} · ${esc(namaBulan)} · ${hasil.pertemuan} pertemuan</div>
       <table class="rk"><thead><tr><th>No</th><th>Nama</th>${kepala}<th>% ${esc(utama)}</th></tr></thead><tbody>${isi}</tbody></table>${mt}`,
      ".rk{width:100%;border-collapse:collapse;font-size:11pt}.rk th,.rk td{border:1px solid #000;padding:4px 6px;text-align:center}.rk td.n{text-align:left}",
    );
  }

  return (
    <div className="studentPanel">
      <div className="segGroup" style={{ marginBottom: 14 }}>
        <button type="button" className={"seg" + (mode === "catat" ? " on" : "")} onClick={() => setMode("catat")}>
          Catat
        </button>
        <button type="button" className={"seg" + (mode === "rekap" ? " on" : "")} onClick={() => setMode("rekap")}>
          Rekap bulanan
        </button>
      </div>

      {mode === "catat" && (
        <>
          <div className="toolbar piketBar">
            <div className="dayNav">
              <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, -1))} aria-label="Hari sebelumnya">
                <ChevronLeft size={18} />
              </button>
              <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
              <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, 1))} aria-label="Hari berikutnya">
                <ChevronRight size={18} />
              </button>
              {tanggal !== hariIni && (
                <Button variant="secondary" size="sm" onClick={() => setTanggal(hariIni)}>
                  Hari ini
                </Button>
              )}
            </div>
            <Button variant="secondary" onClick={() => semua(utama)} disabled={!murid.length || liburHariIni}>
              <CheckCheck size={16} aria-hidden="true" />
              {semuaLabel}
            </Button>
            <Button variant="primary" onClick={simpan} loading={busy} disabled={!murid.length || liburHariIni}>
              <Save size={16} aria-hidden="true" />
              Simpan
            </Button>
          </div>
          {liburHariIni && (
            <div className="notice" style={{ marginTop: 10 }}>
              Hari Minggu libur — setoran tidak perlu dicatat dan tidak dihitung di rekap bulanan.
            </div>
          )}
          {pakaiMateri && (
            <div className="recess" style={{ margin: "10px 0 0" }}>
              <input value={materi} onChange={(e) => setMateri(e.target.value)} placeholder={`Materi / bab ${materiLabel ?? "setoran"} hari ini (opsional)`} aria-label="Materi" />
            </div>
          )}
          <p className="muted" style={{ margin: "8px 0" }}>
            {tglPanjang(tanggal)}
            {sudahAda ? " · sudah tercatat" : " · belum dicatat"}
          </p>

          {!!murid.length && (
            <div className="sumRow">
              {pilihan.map((s) => (
                <span key={s} className="sumChip">
                  {s}: <b>{hitung(s)}</b>
                </span>
              ))}
            </div>
          )}

          <div className="studentTable wkTabel">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Siswa</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {murid.map((m, i) => (
                  <tr key={m.id}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{m.nama_lengkap}</b>
                      <br />
                      <small>NIS {m.nis || "-"}</small>
                    </td>
                    <td>
                      <div className="segGroup">
                        {pilihan.map((s) => (
                          <button key={s} type="button" className={"seg " + kelasSeg(s) + (status[m.id] === s ? " on" : "")} disabled={liburHariIni} onClick={() => setStatus((p) => ({ ...p, [m.id]: s }))}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {!murid.length && (
                  <tr>
                    <td colSpan={3} className="emptyRow">
                      {kelasId ? "Tidak ada siswa aktif di kelas ini." : "Pilih kelas terlebih dahulu."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {mode === "rekap" && (
        <>
          <div className="toolbar piketBar">
            <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
            <span className="sumChip">
              Pertemuan tercatat: <b>{hasil.pertemuan}</b>
            </span>
            {lewatiLibur && <span className="sumChip">Hari Minggu (libur) tidak dihitung</span>}
            <Button variant="secondary" onClick={unduh} disabled={!murid.length}>
              <Download size={16} aria-hidden="true" />
              Excel
            </Button>
            <Button variant="secondary" onClick={cetak} disabled={!murid.length}>
              <Printer size={16} aria-hidden="true" />
              Cetak
            </Button>
          </div>
          <div className="studentTable">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Siswa</th>
                  {pilihan.map((p) => (
                    <th key={p}>{p}</th>
                  ))}
                  <th>% {utama}</th>
                </tr>
              </thead>
              <tbody>
                {hasil.data.map(({ m, c, persen }, i) => (
                  <tr key={m.id}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{m.nama_lengkap}</b>
                    </td>
                    {pilihan.map((p) => (
                      <td key={p}>{c[p]}</td>
                    ))}
                    <td>
                      <b>{persen}%</b>
                    </td>
                  </tr>
                ))}
                {!murid.length && (
                  <tr>
                    <td colSpan={pilihan.length + 3} className="emptyRow">
                      Tidak ada siswa aktif di kelas ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {!!hasil.materi.length && (
            <div style={{ marginTop: 14 }}>
              <b>Materi bulan ini</b>
              <ul style={{ margin: "6px 0 0 18px" }}>
                {hasil.materi.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
