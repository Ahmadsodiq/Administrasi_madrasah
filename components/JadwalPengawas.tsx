"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Download, Pencil, PenLine, Plus, Printer, Settings2, Trash2, Upload, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";

const db = supabase();

// Jadwal Pengawas ujian: satu pengawas per kelas (17 kelas).
// Tab di menu Ujian, mengikuti jenis ujian (ASTS/ASAS/ASAT) yang dipilih.
// Data di tabel jadwal_pengawas; saklar fitur di jadwal_pengawas_pengaturan
// (jalankan supabase/jadwal_pengawas.sql sekali di Supabase SQL Editor).

type Baris = {
  id: string;
  jenis_ujian: string;
  tanggal: string; // yyyy-mm-dd
  sesi: string;
  kelas: string;
  mapel: string | null;
  pengawas: string;
};

type Pengaturan = { kolom_mapel: boolean; kolom_ttd: boolean; fitur_import: boolean };
const PENGATURAN_AWAL: Pengaturan = { kolom_mapel: true, kolom_ttd: true, fitur_import: true };

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const pad = (n: number) => String(n).padStart(2, "0");

const tglPanjang = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return s;
  return `${HARI[new Date(y, m - 1, d).getDay()]}, ${d} ${BLN[m - 1]} ${y}`;
};
const tglPendek = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? `${d} ${BLN[m - 1]} ${y}` : s;
};
const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Samakan penulisan kelas dari Excel: "Kelas 7 A" / "7a" -> "7A".
const normalKelas = (s: unknown) =>
  String(s ?? "")
    .trim()
    .replace(/^kelas\s+/i, "")
    .replace(/\s+/g, "")
    .toUpperCase();

// Tanggal dari Excel bisa berupa Date, angka serial, atau teks.
function parseTanggal(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return null;
}

function Saklar({ on, onChange, label, ket }: { on: boolean; onChange: (v: boolean) => void; label: string; ket?: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "10px 0",
        borderBottom: "1px solid var(--border-subtle, var(--border))",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{label}</div>
        {ket && <small className="muted">{ket}</small>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        style={{
          flex: "none",
          width: 48,
          height: 28,
          borderRadius: 999,
          border: "1px solid var(--border)",
          background: on ? "var(--accent)" : "var(--surface-muted)",
          position: "relative",
          cursor: "pointer",
          padding: 0,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: on ? 22 : 2,
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "#fff",
            boxShadow: "0 1px 3px rgba(0,0,0,.3)",
            transition: "left .2s",
          }}
        />
      </button>
    </div>
  );
}

type CalonImport = { tanggal: string; sesi: string; kelas: string; mapel: string; pengawas: string; masalah?: string };

export default function JadwalPengawas({
  jenis,
  jenisPenuh,
  semester,
  onSemester,
  tp,
  daftarKelas,
}: {
  jenis: string;
  jenisPenuh: string;
  semester: string;
  onSemester: (v: string) => void;
  tp: string;
  daftarKelas: string[];
}) {
  const [rows, setRows] = useState<Baris[]>([]);
  const [guru, setGuru] = useState<string[]>([]);
  const [atur, setAtur] = useState<Pengaturan>(PENGATURAN_AWAL);
  const [tampilAtur, setTampilAtur] = useState(false);
  const [filterTanggal, setFilterTanggal] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [tabelBelumAda, setTabelBelumAda] = useState(false);

  // Formulir tambah/ubah
  const [formBuka, setFormBuka] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [fTanggal, setFTanggal] = useState(hariIni());
  const [fSesi, setFSesi] = useState("Sesi 1");
  const [fKelas, setFKelas] = useState("");
  const [fMapel, setFMapel] = useState("");
  const [fPengawas, setFPengawas] = useState("");

  // Import Excel
  const [calon, setCalon] = useState<CalonImport[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const kelasUrut = useMemo(
    () => [...daftarKelas].sort((a, b) => a.localeCompare(b, "id", { numeric: true })),
    [daftarKelas]
  );

  const muat = useCallback(async () => {
    setLoading(true);
    const [jadwal, pengaturan, gtk] = await Promise.all([
      db.from("jadwal_pengawas").select("*").eq("jenis_ujian", jenis).order("tanggal").order("sesi").order("kelas"),
      db.from("jadwal_pengawas_pengaturan").select("*").eq("id", 1).maybeSingle(),
      db.from("gtk").select("nama_lengkap").order("nama_lengkap"),
    ]);
    if (jadwal.error) {
      if (/jadwal_pengawas/.test(jadwal.error.message) && /(does not exist|not find|schema cache)/i.test(jadwal.error.message)) {
        setTabelBelumAda(true);
      } else {
        setMsg(jadwal.error.message);
      }
      setRows([]);
    } else {
      setTabelBelumAda(false);
      setRows((jadwal.data ?? []) as Baris[]);
    }
    if (pengaturan.data) {
      const p = pengaturan.data as any;
      setAtur({ kolom_mapel: !!p.kolom_mapel, kolom_ttd: !!p.kolom_ttd, fitur_import: !!p.fitur_import });
    }
    setGuru(((gtk.data ?? []) as any[]).map((g) => g.nama_lengkap).filter(Boolean));
    setLoading(false);
  }, [jenis]);

  useEffect(() => {
    setFilterTanggal("");
    setCalon(null);
    setFormBuka(false);
    muat();
  }, [muat]);

  const tanggalAda = useMemo(() => [...new Set(rows.map((r) => r.tanggal))].sort(), [rows]);
  const tampil = useMemo(
    () => rows.filter((r) => !filterTanggal || r.tanggal === filterTanggal),
    [rows, filterTanggal]
  );

  // Kelompok per tanggal + sesi untuk tampilan dan cetakan.
  const kelompok = useMemo(() => {
    const peta = new Map<string, Baris[]>();
    [...tampil]
      .sort(
        (a, b) =>
          a.tanggal.localeCompare(b.tanggal) ||
          a.sesi.localeCompare(b.sesi, "id", { numeric: true }) ||
          a.kelas.localeCompare(b.kelas, "id", { numeric: true })
      )
      .forEach((r) => {
        const k = `${r.tanggal}|${r.sesi}`;
        if (!peta.has(k)) peta.set(k, []);
        peta.get(k)!.push(r);
      });
    return [...peta.entries()].map(([k, isi]) => {
      const [tanggal, sesi] = k.split("|");
      return { tanggal, sesi, isi };
    });
  }, [tampil]);

  async function simpanAtur(baru: Pengaturan) {
    setAtur(baru);
    const { error } = await db
      .from("jadwal_pengawas_pengaturan")
      .upsert({ id: 1, ...baru, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) setMsg(error.message);
  }

  function bukaTambah() {
    setEditId(null);
    setFTanggal(filterTanggal || hariIni());
    setFSesi("Sesi 1");
    setFKelas(kelasUrut[0] ?? "");
    setFMapel("");
    setFPengawas("");
    setFormBuka(true);
  }

  function bukaUbah(r: Baris) {
    setEditId(r.id);
    setFTanggal(r.tanggal);
    setFSesi(r.sesi);
    setFKelas(r.kelas);
    setFMapel(r.mapel ?? "");
    setFPengawas(r.pengawas);
    setFormBuka(true);
  }

  async function simpanForm() {
    if (!fTanggal || !fSesi.trim() || !fKelas || !fPengawas.trim()) {
      setMsg("Tanggal, sesi, kelas, dan pengawas wajib diisi.");
      return;
    }
    setBusy(true);
    const payload = {
      jenis_ujian: jenis,
      tanggal: fTanggal,
      sesi: fSesi.trim(),
      kelas: fKelas,
      mapel: fMapel.trim() || null,
      pengawas: fPengawas.trim(),
      updated_at: new Date().toISOString(),
    };
    const res = editId
      ? await db.from("jadwal_pengawas").update(payload).eq("id", editId)
      : await db.from("jadwal_pengawas").upsert(payload, { onConflict: "jenis_ujian,tanggal,sesi,kelas" });
    setBusy(false);
    if (res.error) {
      setMsg(res.error.message);
      return;
    }
    setFormBuka(false);
    setMsg(editId ? "Jadwal pengawas diperbarui." : "Jadwal pengawas ditambahkan.");
    muat();
  }

  async function hapus(r: Baris) {
    if (!confirm(`Hapus jadwal ${r.kelas} ${r.sesi} ${tglPendek(r.tanggal)} (${r.pengawas})?`)) return;
    const { error } = await db.from("jadwal_pengawas").delete().eq("id", r.id);
    if (error) setMsg(error.message);
    else {
      setMsg("Jadwal dihapus.");
      muat();
    }
  }

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const contohKelas = kelasUrut.slice(0, 2);
    const isi: any[][] = [
      ["Tanggal", "Sesi", "Kelas", "Mapel", "Pengawas"],
      [new Date(), "Sesi 1", contohKelas[0] ?? "7A", "Bahasa Indonesia", guru[0] ?? "Nama Pengawas"],
      [new Date(), "Sesi 1", contohKelas[1] ?? "7B", "Bahasa Indonesia", guru[1] ?? "Nama Pengawas"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(isi);
    ws["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 24 }, { wch: 34 }];
    ["A2", "A3"].forEach((sel) => {
      if (ws[sel]) ws[sel].z = "dd/mm/yyyy";
    });
    const petunjuk = XLSX.utils.aoa_to_sheet([
      ["Petunjuk pengisian template Jadwal Pengawas"],
      [""],
      ["Tanggal", "Tanggal ujian, mis. 15/12/2026"],
      ["Sesi", "Sesi ujian, mis. Sesi 1 / Sesi 2 (boleh juga jam, mis. 07.00-08.30)"],
      ["Kelas", `Salah satu dari: ${kelasUrut.join(", ")}`],
      ["Mapel", "Mata pelajaran yang diujikan (boleh kosong)"],
      ["Pengawas", "Nama pengawas, satu orang per kelas"],
      [""],
      [`Jadwal yang diimpor masuk ke jenis ujian yang sedang dibuka (${jenis}).`],
      ["Baris dengan tanggal + sesi + kelas yang sama akan menimpa data lama."],
    ]);
    petunjuk["!cols"] = [{ wch: 16 }, { wch: 90 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Jadwal Pengawas");
    XLSX.utils.book_append_sheet(wb, petunjuk, "Petunjuk");
    XLSX.writeFile(wb, `template_jadwal_pengawas_${jenis.toLowerCase()}.xlsx`);
  }

  async function pilihFile(f: File) {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      const namaSheet = wb.SheetNames.find((n) => n.toLowerCase() !== "petunjuk") ?? wb.SheetNames[0];
      const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[namaSheet], { header: 1, defval: "", raw: true });
      if (!aoa.length) {
        setMsg("File Excel kosong.");
        return;
      }
      const kepala = aoa[0].map((h) => String(h).trim().toLowerCase());
      const idx = (nama: string[]) => kepala.findIndex((h) => nama.some((n) => h.includes(n)));
      const iTgl = idx(["tanggal"]);
      const iSesi = idx(["sesi", "jam"]);
      const iKelas = idx(["kelas", "ruang"]);
      const iMapel = idx(["mapel", "mata pelajaran"]);
      const iPengawas = idx(["pengawas"]);
      if (iTgl < 0 || iKelas < 0 || iPengawas < 0) {
        setMsg("Kolom Tanggal, Kelas, dan Pengawas tidak ditemukan. Pakai template yang disediakan.");
        return;
      }
      const kelasSah = new Map(kelasUrut.map((k) => [normalKelas(k), k]));
      const hasil: CalonImport[] = [];
      aoa.slice(1).forEach((baris) => {
        if (baris.every((sel) => String(sel ?? "").trim() === "")) return;
        const tanggal = parseTanggal(baris[iTgl]);
        const sesi = iSesi >= 0 ? String(baris[iSesi] ?? "").trim() || "Sesi 1" : "Sesi 1";
        const kelasMentah = String(baris[iKelas] ?? "").trim();
        const kelas = kelasSah.get(normalKelas(kelasMentah)) ?? "";
        const mapel = iMapel >= 0 ? String(baris[iMapel] ?? "").trim() : "";
        const pengawas = String(baris[iPengawas] ?? "").trim();
        const masalah = !tanggal
          ? "Tanggal tidak terbaca"
          : !kelas
            ? `Kelas "${kelasMentah}" tidak dikenal`
            : !pengawas
              ? "Pengawas kosong"
              : undefined;
        hasil.push({ tanggal: tanggal ?? "", sesi, kelas: kelas || kelasMentah, mapel, pengawas, masalah });
      });
      if (!hasil.length) {
        setMsg("Tidak ada baris jadwal di file itu.");
        return;
      }
      setCalon(hasil);
    } catch (e: any) {
      setMsg(`Gagal membaca file: ${e?.message ?? e}`);
    }
  }

  async function jalankanImport() {
    if (!calon) return;
    const sah = calon.filter((c) => !c.masalah);
    if (!sah.length) {
      setMsg("Tidak ada baris yang bisa diimpor.");
      return;
    }
    setBusy(true);
    const payload = sah.map((c) => ({
      jenis_ujian: jenis,
      tanggal: c.tanggal,
      sesi: c.sesi,
      kelas: c.kelas,
      mapel: c.mapel || null,
      pengawas: c.pengawas,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await db
      .from("jadwal_pengawas")
      .upsert(payload, { onConflict: "jenis_ujian,tanggal,sesi,kelas" });
    setBusy(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    const dilewati = calon.length - sah.length;
    setCalon(null);
    setMsg(`Import selesai: ${sah.length} baris jadwal masuk${dilewati ? `, ${dilewati} baris bermasalah dilewati` : ""}.`);
    muat();
  }

  // Cetak daftar hadir pengawas format lembaga: matriks hari/sesi x kelas,
  // sel untuk TTD + nama manual. Tombol TTD Pengawas mencetak nama pengawas di sel;
  // Maksimal 3 hari per lembar F4 landscape, baris dibuat tinggi memenuhi lembar.
  function cetak(denganNama: boolean) {
    if (!kelompok.length) {
      setMsg("Tidak ada jadwal untuk dicetak.");
      return;
    }
    const kolomKelas = [...new Set(tampil.map((r) => r.kelas))].sort((a, b) =>
      a.localeCompare(b, "id", { numeric: true })
    );
    const perTanggal = new Map<string, typeof kelompok>();
    kelompok.forEach((g) => {
      if (!perTanggal.has(g.tanggal)) perTanggal.set(g.tanggal, []);
      perTanggal.get(g.tanggal)!.push(g);
    });
    const entri = [...perTanggal.entries()];
    const lembar: (typeof entri)[] = [];
    for (let i = 0; i < entri.length; i += 3) lembar.push(entri.slice(i, i + 3));
    const kepalaTabel = `<thead><tr><th>NO</th><th>HARI / TANGGAL</th><th>JAM</th><th class="label">TTD<br/>Nama</th>${kolomKelas
      .map((k) => `<th>${esc(k.replace(/^(\d)([A-Z])$/, "$1 $2"))}</th>`)
      .join("")}</tr></thead>`;
    const body = lembar
      .map((isiLembar, li) => {
        const jumlahBaris = isiLembar.reduce((n, [, grup]) => n + grup.length, 0);
        const tinggi = Math.max(1.55, Math.min(2.6, 16.6 / Math.max(1, jumlahBaris)));
        const baris = isiLembar
          .map(([tanggal, grup], ti) => {
            const [y, m, d] = tanggal.split("-").map(Number);
            const hari = HARI[new Date(y, m - 1, d).getDay()];
            return grup
              .map((g, gi) => {
                // Sesi bersama (mis. Sabtu Kompetensi Program Unggulan): semua kelas
                // mapel dan pengawasnya sama, jadi selnya digabung satu baris penuh
                // seperti format lembaga, bukan nama yang sama diulang 17 kali.
                const bersama =
                  g.isi.length >= kolomKelas.length &&
                  new Set(g.isi.map((r) => r.pengawas)).size === 1 &&
                  new Set(g.isi.map((r) => r.mapel || "")).size === 1 &&
                  Boolean(g.isi[0]?.mapel);
                const sel = bersama
                  ? `<td class="sel bersama" colspan="${kolomKelas.length}" style="height:${tinggi.toFixed(2)}cm"><span>${esc(g.isi[0].mapel || "")} — ${esc(g.isi[0].pengawas)}</span></td>`
                  : kolomKelas
                      .map((k) => {
                        const r = g.isi.find((x) => x.kelas === k);
                        return `<td class="sel" style="height:${tinggi.toFixed(2)}cm">${denganNama && r ? `<span>${esc(r.pengawas)}</span>` : ""}</td>`;
                      })
                      .join("");
                const kepalaBaris =
                  gi === 0
                    ? `<td class="no" rowspan="${grup.length}">${li * 3 + ti + 1}</td><td class="hari" rowspan="${grup.length}">${esc(hari)}<br/><br/>${d} ${BLN[m - 1]} ${y}</td>`
                    : "";
                return `<tr>${kepalaBaris}<td class="jam">${esc(g.sesi)}</td><td class="label">TTD<br/>Nama</td>${sel}</tr>`;
              })
              .join("");
          })
          .join("");
        return `<div class="lembar${li === lembar.length - 1 ? " akhir" : ""}"><div class="jd">DAFTAR HADIR PENGAWAS ${esc(jenis)} MTs. &quot;UNGGULAN&quot; AL QODIRI I JEMBER<br/>TAHUN PELAJARAN ${esc(tp || "....................")}</div>
<table class="dh">${kepalaTabel}<tbody>${baris}</tbody></table></div>`;
      })
      .join("");
    const css = `
@page{size:330mm 215mm;margin:8mm}
body{font-family:Arial,Helvetica,sans-serif;padding:0}
.lembar{page-break-after:always;break-after:page}
.lembar.akhir{page-break-after:auto;break-after:auto}
.jd{text-align:center;font-weight:700;font-size:13pt;line-height:1.35;margin-bottom:10px}
table.dh{width:100%;border-collapse:collapse;table-layout:fixed}
table.dh th,table.dh td{border:1px solid #000;padding:3px 4px;text-align:center;vertical-align:middle}
table.dh thead th{font-size:8.5pt;border-bottom:2.5px solid #0a8a4a}
table.dh th:nth-child(1){width:1cm}
table.dh th:nth-child(2){width:3.4cm}
table.dh th:nth-child(3){width:2.6cm}
table.dh th.label,table.dh td.label{width:1.6cm;background:#d9d9d9;font-size:7.5pt;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table.dh td.no,table.dh td.hari{font-weight:700;font-size:9.5pt}
table.dh td.jam{font-weight:700;font-size:9pt}
table.dh td.sel{vertical-align:top;text-align:left}
table.dh td.sel span{font-size:7pt;line-height:1.2;display:block}
table.dh td.sel.bersama{vertical-align:middle;text-align:center}
table.dh td.sel.bersama span{font-size:10pt;font-weight:700}
`;
    bukaCetak(`Daftar Hadir Pengawas ${jenis}`, body, css, false);
  }

  const th: CSSProperties = { border: "1px solid rgba(128,128,128,.45)", padding: "6px 8px", textAlign: "center", fontSize: 12, fontWeight: 700 };
  const td: CSSProperties = { border: "1px solid rgba(128,128,128,.45)", padding: "6px 8px", fontSize: 13 };
  const tdC: CSSProperties = { ...td, textAlign: "center" };

  if (tabelBelumAda) {
    return (
      <div className="studentPanel">
        <p style={{ marginTop: 0 }}>
          Fitur Jadwal Pengawas butuh tabel baru di Supabase. Jalankan file <b>supabase/jadwal_pengawas.sql</b> sekali di
          Supabase SQL Editor, lalu buka lagi tab ini.
        </p>
        <button className="secondary" onClick={muat}>
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div>
      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select
            className="selectInset"
            value={filterTanggal}
            onChange={(e) => setFilterTanggal(e.target.value)}
            aria-label="Tanggal"
            style={{ minWidth: 190 }}
          >
            <option value="">Semua tanggal</option>
            {tanggalAda.map((t) => (
              <option key={t} value={t}>
                {tglPanjang(t)}
              </option>
            ))}
          </select>
          {jenis !== "ASAT" && (
            <select className="selectInset" value={semester} onChange={(e) => onSemester(e.target.value)} aria-label="Semester">
              <option value="GANJIL">Semester Ganjil</option>
              <option value="GENAP">Semester Genap</option>
            </select>
          )}
          <button className="primary" onClick={bukaTambah}>
            <Plus size={16} /> Tambah jadwal
          </button>
          {atur.fitur_import && (
            <>
              <button className="secondary" onClick={unduhTemplate}>
                <Download size={16} /> Unduh template
              </button>
              <button className="secondary" onClick={() => fileRef.current?.click()}>
                <Upload size={16} /> Import Excel
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) pilihFile(f);
                  e.target.value = "";
                }}
              />
            </>
          )}
          <button className="secondary" onClick={() => cetak(false)} disabled={!kelompok.length}>
            <Printer size={16} /> Cetak daftar hadir
          </button>
          <button className="secondary" onClick={() => cetak(true)} disabled={!kelompok.length}>
            <PenLine size={16} /> TTD Pengawas
          </button>
          <button className="secondary" onClick={() => setTampilAtur((v) => !v)} aria-expanded={tampilAtur}>
            <Settings2 size={16} /> Pengaturan
          </button>
          <span className="sumChip">
            Jadwal {jenis}: <b>{tampil.length}</b> baris
          </span>
        </div>

        {tampilAtur && (
          <div style={{ marginTop: 8 }}>
            <Saklar
              label="Kolom Mata Pelajaran"
              ket="Tampil di tabel jadwal."
              on={atur.kolom_mapel}
              onChange={(v) => simpanAtur({ ...atur, kolom_mapel: v })}
            />
            <Saklar
              label="Fitur Import Excel"
              ket="Tombol unduh template dan import jadwal dari Excel."
              on={atur.fitur_import}
              onChange={(v) => simpanAtur({ ...atur, fitur_import: v })}
            />
          </div>
        )}

        {formBuka && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              <input type="date" className="selectInset" value={fTanggal} onChange={(e) => setFTanggal(e.target.value)} aria-label="Tanggal" />
              <input
                className="selectInset"
                value={fSesi}
                onChange={(e) => setFSesi(e.target.value)}
                placeholder="Sesi, mis. Sesi 1"
                aria-label="Sesi"
                list="jp-sesi"
              />
              <datalist id="jp-sesi">
                <option value="Sesi 1" />
                <option value="Sesi 2" />
                <option value="Sesi 3" />
              </datalist>
              <select className="selectInset" value={fKelas} onChange={(e) => setFKelas(e.target.value)} aria-label="Kelas">
                {kelasUrut.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
              {atur.kolom_mapel && (
                <input className="selectInset" value={fMapel} onChange={(e) => setFMapel(e.target.value)} placeholder="Mata pelajaran" aria-label="Mata pelajaran" />
              )}
              <input
                className="selectInset"
                value={fPengawas}
                onChange={(e) => setFPengawas(e.target.value)}
                placeholder="Nama pengawas"
                aria-label="Pengawas"
                list="jp-guru"
              />
              <datalist id="jp-guru">
                {guru.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button className="primary" onClick={simpanForm} disabled={busy}>
                {busy ? "Menyimpan..." : editId ? "Simpan perubahan" : "Tambahkan"}
              </button>
              <button className="secondary" onClick={() => setFormBuka(false)}>
                <X size={16} /> Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {calon && (
        <div className="studentPanel" style={{ marginBottom: 16 }}>
          <h4 style={{ margin: "0 0 4px" }}>Pratinjau import ({jenis})</h4>
          <p className="muted" style={{ marginTop: 0 }}>
            {calon.filter((c) => !c.masalah).length} baris siap diimpor
            {calon.some((c) => c.masalah) ? `, ${calon.filter((c) => c.masalah).length} baris bermasalah akan dilewati` : ""}.
            Baris dengan tanggal + sesi + kelas yang sama menimpa data lama.
          </p>
          <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={th}>Tanggal</th>
                  <th style={th}>Sesi</th>
                  <th style={th}>Kelas</th>
                  {atur.kolom_mapel && <th style={th}>Mapel</th>}
                  <th style={th}>Pengawas</th>
                  <th style={th}>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {calon.map((c, i) => (
                  <tr key={i} style={c.masalah ? { opacity: 0.55 } : undefined}>
                    <td style={tdC}>{c.tanggal ? tglPendek(c.tanggal) : "-"}</td>
                    <td style={tdC}>{c.sesi}</td>
                    <td style={tdC}>{c.kelas}</td>
                    {atur.kolom_mapel && <td style={td}>{c.mapel || "-"}</td>}
                    <td style={td}>{c.pengawas || "-"}</td>
                    <td style={td}>{c.masalah ?? "Siap"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="primary" onClick={jalankanImport} disabled={busy || !calon.some((c) => !c.masalah)}>
              {busy ? "Mengimpor..." : `Import ${calon.filter((c) => !c.masalah).length} baris`}
            </button>
            <button className="secondary" onClick={() => setCalon(null)}>
              <X size={16} /> Batal
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="muted">Memuat jadwal pengawas...</p>
      ) : !kelompok.length ? (
        <p className="muted">
          Belum ada jadwal pengawas {jenis}. Tambahkan manual lewat tombol Tambah jadwal
          {atur.fitur_import ? ", atau import sekaligus dari Excel (unduh template dulu)" : ""}.
        </p>
      ) : (
        kelompok.map(({ tanggal, sesi, isi }) => (
          <div key={`${tanggal}|${sesi}`} style={{ marginBottom: 24 }}>
            <h4 style={{ margin: "0 0 8px" }}>
              {tglPanjang(tanggal)} — {sesi}{" "}
              <span className="muted" style={{ fontWeight: 400 }}>({isi.length} kelas)</span>
            </h4>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={th}>No</th>
                    <th style={th}>Kelas</th>
                    {atur.kolom_mapel && <th style={{ ...th, textAlign: "left" }}>Mata Pelajaran</th>}
                    <th style={{ ...th, textAlign: "left" }}>Pengawas</th>
                    {atur.kolom_ttd && <th style={th}>Tanda Tangan</th>}
                    <th style={th}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {isi.map((r, i) => (
                    <tr key={r.id}>
                      <td style={tdC}>{i + 1}</td>
                      <td style={tdC}>{r.kelas}</td>
                      {atur.kolom_mapel && <td style={td}>{r.mapel || "-"}</td>}
                      <td style={td}>{r.pengawas}</td>
                      {atur.kolom_ttd && <td style={{ ...td, minWidth: 130, height: 38 }}></td>}
                      <td style={{ ...tdC, whiteSpace: "nowrap" }}>
                        <button className="editBtn" onClick={() => bukaUbah(r)} title="Ubah" aria-label="Ubah">
                          <Pencil size={15} />
                        </button>{" "}
                        <button className="editBtn" onClick={() => hapus(r)} title="Hapus" aria-label="Hapus">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
