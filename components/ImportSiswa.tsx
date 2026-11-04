"use client";

import { useState } from "react";
import { X, Upload, Download } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };
type Existing = { id: string; nis: string | null; nisn: string | null };

type Parsed = {
  rowNo: number;
  data: Record<string, any>;
  matchId: string | null;
  warns: string[];
  error: string;
};

// Nama kolom Excel (huruf kecil, tanpa spasi/simbol) -> kolom database
const ALIAS: Record<string, string> = {
  namalengkap: "nama_lengkap",
  nama: "nama_lengkap",
  nis: "nis",
  nisn: "nisn",
  jeniskelamin: "jenis_kelamin",
  jk: "jenis_kelamin",
  lp: "jenis_kelamin",
  tempatlahir: "tempat_lahir",
  tanggallahir: "tanggal_lahir",
  tgllahir: "tanggal_lahir",
  agama: "agama",
  nohp: "no_hp",
  hp: "no_hp",
  telepon: "no_hp",
  alamat: "alamat",
  status: "status_siswa",
  statussiswa: "status_siswa",
  kelas: "kelas",
  namakelas: "kelas",
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const txt = (v: any) => String(v ?? "").trim();

function toJK(v: any): string | null {
  const s = txt(v).toUpperCase();
  if (s.startsWith("L")) return "L";
  if (s.startsWith("P")) return "P";
  return null;
}

function toDate(v: any): { value: string | null; bad: boolean } {
  if (v === "" || v == null) return { value: null, bad: false };
  if (v instanceof Date && !isNaN(v.getTime())) {
    return { value: new Date(v.getTime() + 12 * 3600 * 1000).toISOString().slice(0, 10), bad: false };
  }
  const s = txt(v);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { value: `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`, bad: false };
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return { value: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, bad: false };
  return { value: null, bad: true };
}

export default function ImportSiswa({
  kelas,
  existing,
  onClose,
  onDone,
}: {
  kelas: Kelas[];
  existing: Existing[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Parsed[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState("");

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const header = [
      "Nama Lengkap",
      "NIS",
      "NISN",
      "Jenis Kelamin",
      "Tempat Lahir",
      "Tanggal Lahir",
      "Agama",
      "No HP",
      "Alamat",
      "Kelas",
      "Status",
    ];
    const contoh = [
      "Ahmad Fauzi",
      "1001",
      "0012345678",
      "L",
      "Jember",
      "15/03/2012",
      "Islam",
      "081234567890",
      "Jl. Contoh No. 1",
      kelas[0]?.nama_kelas ?? "7A",
      "Aktif",
    ];
    const ws = XLSX.utils.aoa_to_sheet([header, contoh]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Siswa");
    XLSX.writeFile(wb, "template_import_siswa.xlsx");
  }

  async function onFile(file: File) {
    setMsg("");
    setResult("");
    setRows([]);
    setFileName(file.name);

    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const raw: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });

      const kelasMap = new Map(kelas.map((k) => [k.nama_kelas.trim().toLowerCase(), k.id]));
      const nisnMap = new Map(existing.filter((e) => e.nisn).map((e) => [String(e.nisn), e.id]));
      const nisMap = new Map(existing.filter((e) => e.nis).map((e) => [String(e.nis), e.id]));

      const out: Parsed[] = [];

      raw.forEach((r, i) => {
        if (!Object.values(r).some((v) => txt(v) !== "")) return;

        const rec: Record<string, any> = {};
        Object.entries(r).forEach(([k, v]) => {
          const f = ALIAS[norm(k)];
          if (f) rec[f] = v;
        });

        const warns: string[] = [];
        const nama = txt(rec.nama_lengkap);
        const nis = txt(rec.nis) || null;
        const nisn = txt(rec.nisn) || null;

        const tgl = toDate(rec.tanggal_lahir);
        if (tgl.bad) warns.push("Format tanggal lahir tidak dikenali");

        const jk = toJK(rec.jenis_kelamin);
        if (txt(rec.jenis_kelamin) && !jk) warns.push("Jenis kelamin harus L/P");

        const kelasNama = txt(rec.kelas);
        let kelasId: string | null = null;
        if (kelasNama) {
          kelasId = kelasMap.get(kelasNama.toLowerCase()) ?? null;
          if (!kelasId) warns.push(`Kelas "${kelasNama}" tidak ditemukan`);
        }

        const matchId = (nisn && nisnMap.get(nisn)) || (nis && nisMap.get(nis)) || null;

        out.push({
          rowNo: i + 2,
          matchId,
          warns,
          error: nama ? "" : "Nama kosong",
          data: {
            nama_lengkap: nama,
            nis,
            nisn,
            jenis_kelamin: jk,
            tempat_lahir: txt(rec.tempat_lahir) || null,
            tanggal_lahir: tgl.value,
            agama: txt(rec.agama) || null,
            no_hp: txt(rec.no_hp) || null,
            alamat: txt(rec.alamat) || null,
            status_siswa: txt(rec.status_siswa) || "Aktif",
            kelas_id: kelasId,
          },
        });
      });

      if (!out.length) setMsg("Tidak ada data. Pastikan baris pertama berisi judul kolom.");
      setRows(out);
    } catch (e: any) {
      setMsg("Gagal membaca file: " + (e?.message ?? "format tidak dikenali"));
    }
  }

  async function jalankan() {
    setBusy(true);
    setMsg("");
    setResult("");

    const ok = rows.filter((r) => !r.error);
    const inserts = ok.filter((r) => !r.matchId).map((r) => r.data);
    const updates = ok.filter((r) => r.matchId);

    let nIns = 0;
    let nUpd = 0;
    const errs: string[] = [];

    for (let i = 0; i < inserts.length; i += 100) {
      const chunk = inserts.slice(i, i + 100);
      const { error } = await db.from("siswa").insert(chunk);
      if (error) errs.push(`Data baru ${i + 1}-${i + chunk.length}: ${error.message}`);
      else nIns += chunk.length;
    }

    for (let i = 0; i < updates.length; i += 10) {
      const chunk = updates.slice(i, i + 10);
      const res = await Promise.all(
        chunk.map((u) => {
          // jangan timpa data lama dengan sel kosong
          const payload = Object.fromEntries(
            Object.entries(u.data).filter(([, v]) => v !== null && v !== "")
          );
          return db.from("siswa").update(payload).eq("id", u.matchId!);
        })
      );
      res.forEach((r, j) => {
        if (r.error) errs.push(`Baris ${chunk[j].rowNo}: ${r.error.message}`);
        else nUpd++;
      });
    }

    setBusy(false);
    setResult(
      `Selesai. ${nIns} siswa baru ditambahkan, ${nUpd} siswa diperbarui.` +
        (errs.length ? ` ${errs.length} gagal: ${errs.slice(0, 3).join(" | ")}` : "")
    );
    if (nIns || nUpd) onDone();
  }

  const valid = rows.filter((r) => !r.error);
  const nBaru = valid.filter((r) => !r.matchId).length;
  const nUbah = valid.filter((r) => r.matchId).length;
  const nBad = rows.length - valid.length;

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div
        className="studentModal"
        style={{ maxWidth: 900, width: "96%" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modalTitle">
          <div>
            <p className="eyebrow">IMPORT DATA</p>
            <h3>Import Siswa dari Excel</h3>
          </div>
          <button type="button" className="iconBtn" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="muted">
          Baris pertama harus berisi judul kolom. Siswa yang NISN/NIS-nya sudah ada akan diperbarui, selebihnya
          ditambahkan sebagai siswa baru. Tulis NIS dan NISN sebagai teks agar angka 0 di depan tidak hilang.
        </p>

        <div className="actions" style={{ justifyContent: "flex-start", margin: "12px 0" }}>
          <button type="button" className="secondary" onClick={unduhTemplate}>
            <Download size={16} /> Unduh template
          </button>
          <label className="primary" style={{ cursor: "pointer", display: "inline-flex", gap: 8, alignItems: "center" }}>
            <Upload size={16} /> Pilih file Excel
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: "none" }}
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            />
          </label>
          {fileName && <span className="muted">{fileName}</span>}
        </div>

        {msg && <div className="notice">{msg}</div>}
        {result && <div className="notice">{result}</div>}

        {!!rows.length && (
          <>
            <div className="sumRow">
              <span className="sumChip">Siswa baru: <b>{nBaru}</b></span>
              <span className="sumChip">Diperbarui: <b>{nUbah}</b></span>
              <span className="sumChip">Dilewati (error): <b>{nBad}</b></span>
            </div>

            <div className="studentTable" style={{ maxHeight: 280, overflow: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Baris</th>
                    <th>Nama</th>
                    <th>NISN</th>
                    <th>Aksi</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((r) => (
                    <tr key={r.rowNo}>
                      <td>{r.rowNo}</td>
                      <td>{r.data.nama_lengkap || "—"}</td>
                      <td>{r.data.nisn || "—"}</td>
                      <td>{r.error ? "Dilewati" : r.matchId ? "Perbarui" : "Baru"}</td>
                      <td>{[r.error, ...r.warns].filter(Boolean).join("; ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && <p className="muted">Menampilkan 50 dari {rows.length} baris.</p>}
          </>
        )}

        <div className="actions">
          <button type="button" className="secondary" onClick={onClose}>
            Tutup
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || !valid.length || !!result}
            onClick={jalankan}
          >
            {busy ? "Mengimpor..." : `Import ${valid.length} data`}
          </button>
        </div>
      </div>
    </div>
  );
}
