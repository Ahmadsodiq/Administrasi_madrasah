"use client";

import { useEffect, useMemo, useState } from "react";
import { FileDown, Printer } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";

const db = supabase();

type Baris = Record<string, any>;

// Kolom yang bisa dipilih. "wajib" = selalu ikut (nomor urut).
const KOLOM: { key: string; label: string; awal: boolean; lebar?: number }[] = [
  { key: "nama_lengkap", label: "Nama Lengkap", awal: true, lebar: 26 },
  { key: "nis", label: "NIS", awal: false },
  { key: "nisn", label: "NISN", awal: true },
  { key: "jenis_kelamin", label: "L/P", awal: true },
  { key: "tempat_lahir", label: "Tempat Lahir", awal: true },
  { key: "tanggal_lahir", label: "Tanggal Lahir", awal: true },
  { key: "agama", label: "Agama", awal: false },
  { key: "kelas_nama", label: "Kelas", awal: true },
  { key: "status_siswa", label: "Status", awal: false },
  { key: "alamat", label: "Alamat", awal: false, lebar: 30 },
  { key: "no_hp", label: "No HP", awal: false },
  { key: "nama_ayah", label: "Nama Ayah", awal: false, lebar: 22 },
  { key: "nama_ibu", label: "Nama Ibu", awal: false, lebar: 22 },
  { key: "nama_wali", label: "Nama Wali", awal: false, lebar: 22 },
];

const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglId = (v?: string | null) => {
  if (!v) return "";
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return y && m && d ? `${d} ${BLN[m - 1]} ${y}` : String(v);
};
const nilai = (r: Baris, k: string) => (k === "tanggal_lahir" ? tglId(r[k]) : r[k] ?? "");

export default function EksporSiswa() {
  const [semua, setSemua] = useState<Baris[]>([]);
  const [kelas, setKelas] = useState<{ id: string; nama_kelas: string }[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [pilih, setPilih] = useState<string[]>(KOLOM.filter((k) => k.awal).map((k) => k.key));
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const k = await db.from("kelas").select("id,nama_kelas").order("nama_kelas");
      setKelas((k.data ?? []) as any[]);

      const data: Baris[] = [];
      for (let dari = 0; ; dari += 1000) {
        const r: any = await db
          .from("siswa")
          .select("id,nis,nisn,nama_lengkap,jenis_kelamin,tempat_lahir,tanggal_lahir,agama,no_hp,alamat,status_siswa,kelas_id,kelas(nama_kelas)")
          .order("nama_lengkap")
          .range(dari, dari + 999);
        if (r.error) {
          setMsg(r.error.message);
          break;
        }
        data.push(...(r.data ?? []));
        if ((r.data ?? []).length < 1000) break;
      }

      // data orang tua/wali (tidak fatal bila gagal)
      const ortu: Record<string, Baris> = {};
      try {
        for (let dari = 0; ; dari += 1000) {
          const o: any = await db.from("orang_tua_wali").select("*").range(dari, dari + 999);
          if (o.error) break;
          (o.data ?? []).forEach((x: any) => (ortu[x.siswa_id] = x));
          if ((o.data ?? []).length < 1000) break;
        }
      } catch {}

      setSemua(
        data.map((s) => ({
          ...s,
          kelas_nama: Array.isArray(s.kelas) ? s.kelas[0]?.nama_kelas : s.kelas?.nama_kelas,
          nama_ayah: ortu[s.id]?.nama_ayah ?? "",
          nama_ibu: ortu[s.id]?.nama_ibu ?? "",
          nama_wali: ortu[s.id]?.nama_wali ?? "",
        }))
      );
      setLoading(false);
    })();
  }, []);

  const daftarStatus = useMemo(() => Array.from(new Set(semua.map((s) => s.status_siswa).filter(Boolean))) as string[], [semua]);

  const data = useMemo(
    () =>
      semua
        .filter((s) => !kelasId || s.kelas_id === kelasId)
        .filter((s) => !status || s.status_siswa === status)
        .sort((a, b) => String(a.kelas_nama ?? "").localeCompare(String(b.kelas_nama ?? ""), "id", { numeric: true }) || a.nama_lengkap.localeCompare(b.nama_lengkap, "id")),
    [semua, kelasId, status]
  );

  const kolom = KOLOM.filter((k) => pilih.includes(k.key));
  const namaKelas = kelas.find((k) => k.id === kelasId)?.nama_kelas;
  const judul = `Data Siswa${namaKelas ? ` Kelas ${namaKelas}` : ""}${status ? ` (${status})` : ""}`;

  function toggle(key: string) {
    setPilih((p) => (p.includes(key) ? p.filter((x) => x !== key) : [...p, key]));
  }

  async function excel() {
    if (!data.length) return setMsg("Tidak ada data untuk diekspor.");
    const XLSX = await import("xlsx");
    const rows = data.map((r, i) => {
      const o: Baris = { No: i + 1 };
      kolom.forEach((k) => (o[k.label] = nilai(r, k.key)));
      return o;
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 5 }, ...kolom.map((k) => ({ wch: k.lebar ?? 14 }))];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Siswa");
    XLSX.writeFile(wb, `data_siswa${namaKelas ? `_kelas_${namaKelas}` : ""}.xlsx`);
  }

  function pdf() {
    if (!data.length) return setMsg("Tidak ada data untuk dicetak.");
    const kepala = `<th>No</th>${kolom.map((k) => `<th>${esc(k.label)}</th>`).join("")}`;
    const isi = data
      .map((r, i) => `<tr><td>${i + 1}</td>${kolom.map((k) => `<td${k.key === "nama_lengkap" || k.key === "alamat" ? ' class="n"' : ""}>${esc(nilai(r, k.key))}</td>`).join("")}</tr>`)
      .join("");
    // Pada jendela cetak pilih "Simpan sebagai PDF" untuk mendapatkan file PDF.
    bukaCetak(
      judul,
      `<div style="text-align:center;font-weight:bold;font-size:13pt;font-family:Arial,sans-serif">${esc(judul.toUpperCase())}</div>
       <div style="text-align:center;margin-bottom:12px;font-family:Arial,sans-serif;font-size:10pt">Jumlah: ${data.length} siswa</div>
       <table class="ex"><thead><tr>${kepala}</tr></thead><tbody>${isi}</tbody></table>`,
      `@page{size:A4 landscape;margin:10mm}.ex{width:100%;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:9pt}.ex th,.ex td{border:1px solid #000;padding:3px 5px;text-align:center}.ex th{background:#eee}.ex td.n{text-align:left}.ex thead{display:table-header-group}.ex tr{page-break-inside:avoid}`
    );
  }

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>Ekspor siswa</h2>
          <p className="muted">Unduh data siswa ke Excel atau PDF. Pilih kelas, status, dan kolom yang diinginkan.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button onClick={excel} disabled={!data.length}>
            <FileDown size={16} /> Ekspor Excel
          </Button>
          <Button onClick={pdf} disabled={!data.length}>
            <Printer size={16} /> Ekspor PDF
          </Button>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div className="toolbar piketBar">
          <select className="selectInset" value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label="Kelas">
            <option value="">Semua kelas</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          <select className="selectInset" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status siswa">
            <option value="">Semua status</option>
            {daftarStatus.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="sumChip">
            Jumlah siswa: <b>{data.length}</b>
          </span>
        </div>
        <p className="muted" style={{ margin: "12px 0 6px" }}>
          Kolom yang diekspor:
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px" }}>
          {KOLOM.map((k) => (
            <label key={k.key} style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={pilih.includes(k.key)} onChange={() => toggle(k.key)} />
              {k.label}
            </label>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="muted">Memuat data siswa...</p>
      ) : !data.length ? (
        <p className="muted">Tidak ada siswa yang sesuai.</p>
      ) : (
        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>No</th>
                {kolom.map((k) => (
                  <th key={k.key}>{k.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 10).map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td>
                  {kolom.map((k) => (
                    <td key={k.key}>{String(nilai(r, k.key))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {data.length > 10 && <p className="muted">Pratinjau 10 baris pertama. File ekspor memuat semua {data.length} siswa.</p>}
        </div>
      )}
    </section>
  );
}
