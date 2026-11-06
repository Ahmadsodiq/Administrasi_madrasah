"use client";

import { useState } from "react";
import { X, Upload, Download } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  ALIAS, ORTU_TEXT, SISWA_DATE, SISWA_INT, SISWA_TEXT,
  bacaTabel, norm, pecahTTL, toDate, toInt, toJK, txt,
} from "../lib/siswaLengkap";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };
type Existing = { id: string; nis: string | null; nisn: string | null };

type Parsed = {
  rowNo: number;
  data: Record<string, any>;
  ortu: Record<string, any>;
  matchId: string | null;
  warns: string[];
  error: string;
};

const TEMPLATE_HEADER = [
  "Nama Lengkap", "NIS", "NISM", "NISN", "Jenis Kelamin", "Tempat Lahir", "Tanggal Lahir", "Agama",
  "Anak Ke", "Jml Saudara", "Status dlm Keluarga", "Alamat", "No HP", "Kelas", "Status",
  "Asal Sekolah", "Alamat Sekolah Asal", "Tanggal Masuk", "Tahun Ijazah", "No. Ijazah",
  "Nama Ayah", "Pekerjaan Ayah", "Pendidikan Ayah", "Nama Ibu", "Pekerjaan Ibu", "Pendidikan Ibu",
  "Nama Wali", "Pekerjaan Wali", "Alamat Wali", "Status Wali", "No HP Wali", "Alamat Orang Tua",
  "Tanggal Keluar", "Alasan Keluar", "Melanjutkan Ke", "Foto (link Google Drive)",
];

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
    const contoh = [
      "Ahmad Fauzi", "1001", "121235090001", "0012345678", "L", "Jember", "15/03/2012", "Islam",
      "2", "3", "Anak kandung", "Jl. Contoh No. 1", "081234567890", kelas[0]?.nama_kelas ?? "7A", "Aktif",
      "MI Al-Hidayah", "Jl. Mawar 5", "15/07/2024", "2024", "MI-123456",
      "Budi", "Petani", "SD", "Siti", "IRT", "SMP",
      "", "", "", "", "", "Jl. Contoh No. 1",
      "", "", "", "https://drive.google.com/file/d/xxxxxxxxxxxxxxxxxxxx/view",
    ];
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADER, contoh]);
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

      // pakai sheet "DASIS" bila ada, kalau tidak sheet pertama
      const nama = wb.SheetNames.find((n) => n.toUpperCase().includes("DASIS")) ?? wb.SheetNames[0];
      const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: "", raw: true });

      const tabel = bacaTabel(aoa);
      if (!tabel) {
        setMsg('Judul kolom tidak ditemukan. Pastikan ada kolom "Nama Lengkap" dan "NIS" atau "NISN".');
        return;
      }

      // petakan kolom; "NIS" kedua (mis. kolom NISM 18 digit di DASIS) dianggap NISM
      const colField: (string | null)[] = [];
      const dipakai = new Set<string>();
      tabel.headers.forEach((h) => {
        let f = ALIAS[h] ?? null;
        if (f && dipakai.has(f)) f = f === "nis" ? "nism" : null;
        if (f) dipakai.add(f);
        colField.push(f);
      });

      const kelasMap = new Map(kelas.map((k) => [norm(k.nama_kelas), k.id]));
      const nisnMap = new Map(existing.filter((e) => e.nisn).map((e) => [String(e.nisn), e.id]));
      const nisMap = new Map(existing.filter((e) => e.nis).map((e) => [String(e.nis), e.id]));

      const out: Parsed[] = [];

      tabel.rows.forEach(({ rowNo, cells }) => {
        if (!cells.some((v) => txt(v) !== "")) return;

        const rec: Record<string, any> = {};
        colField.forEach((f, j) => {
          if (f && rec[f] === undefined) rec[f] = cells[j];
        });
        if (txt(rec.nama_lengkap) === "") return; // baris kosong / nomor urut saja

        const warns: string[] = [];
        const data: Record<string, any> = {};

        SISWA_TEXT.forEach((k) => (data[k] = txt(rec[k]) || null));
        SISWA_INT.forEach((k) => (data[k] = toInt(rec[k])));

        // Tempat, tanggal lahir gabungan (format DASIS)
        let tglMentah = rec.tanggal_lahir;
        if (rec.ttl !== undefined && txt(rec.ttl)) {
          const t = pecahTTL(rec.ttl);
          if (!data.tempat_lahir) data.tempat_lahir = t.tempat || null;
          if (txt(tglMentah) === "") tglMentah = t.tanggal;
        }
        SISWA_DATE.forEach((k) => {
          const src = k === "tanggal_lahir" ? tglMentah : rec[k];
          const d = toDate(src);
          if (d.bad) warns.push(`Format ${k.replace("_", " ")} tidak dikenali`);
          data[k] = d.value;
        });

        data.nama_lengkap = txt(rec.nama_lengkap);
        data.jenis_kelamin = toJK(rec.jenis_kelamin);
        if (txt(rec.jenis_kelamin) && !data.jenis_kelamin) warns.push("Jenis kelamin harus L/P");
        data.status_siswa = txt(rec.status_siswa) || "Aktif";

        const kelasNama = txt(rec.kelas);
        data.kelas_id = null;
        if (kelasNama) {
          data.kelas_id = kelasMap.get(norm(kelasNama)) ?? null;
          if (!data.kelas_id) warns.push(`Kelas "${kelasNama}" tidak ditemukan`);
        }

        const ortu: Record<string, any> = {};
        ORTU_TEXT.forEach((k) => {
          const v = txt(rec[k]);
          if (v) ortu[k] = v;
        });
        // data wali hanya dipakai bila nama wali terisi (di DASIS kolom wali sering berisi data lain)
        if (!ortu.nama_wali) ["hubungan_wali", "pekerjaan_wali", "alamat_wali", "no_hp_wali"].forEach((k) => delete ortu[k]);
        // alamat orang tua kosong → pakai alamat siswa (sama seperti rumus di Excel)
        if (!ortu.alamat_orang_tua && data.alamat && (ortu.nama_ayah || ortu.nama_ibu)) ortu.alamat_orang_tua = data.alamat;

        const matchId =
          (data.nisn && nisnMap.get(String(data.nisn))) || (data.nis && nisMap.get(String(data.nis))) || null;

        out.push({ rowNo, matchId, warns, error: "", data, ortu });
      });

      if (!out.length) setMsg("Tidak ada data siswa yang terbaca.");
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
    const baru = ok.filter((r) => !r.matchId);
    const ubah = ok.filter((r) => r.matchId);

    let nIns = 0;
    let nUpd = 0;
    const errs: string[] = [];

    for (let i = 0; i < baru.length; i += 100) {
      const chunk = baru.slice(i, i + 100);
      const { data, error } = await db
        .from("siswa")
        .insert(chunk.map((c) => c.data))
        .select("id");
      if (error) {
        errs.push(`Data baru ${i + 1}-${i + chunk.length}: ${error.message}`);
        continue;
      }
      nIns += chunk.length;
      const ortuRows = chunk
        .map((c, j) => (Object.keys(c.ortu).length && data?.[j] ? { siswa_id: data[j].id, ...c.ortu } : null))
        .filter(Boolean) as any[];
      if (ortuRows.length) {
        const r = await db.from("orang_tua_wali").upsert(ortuRows, { onConflict: "siswa_id" });
        if (r.error) errs.push(`Orang tua ${i + 1}-${i + chunk.length}: ${r.error.message}`);
      }
    }

    for (let i = 0; i < ubah.length; i += 10) {
      const chunk = ubah.slice(i, i + 10);
      const res = await Promise.all(
        chunk.map(async (u) => {
          // jangan timpa data lama dengan sel kosong
          const payload = Object.fromEntries(Object.entries(u.data).filter(([, v]) => v !== null && v !== ""));
          const a = await db.from("siswa").update(payload).eq("id", u.matchId!);
          if (a.error) return a.error;
          if (Object.keys(u.ortu).length) {
            const b = await db
              .from("orang_tua_wali")
              .upsert({ siswa_id: u.matchId!, ...u.ortu }, { onConflict: "siswa_id" });
            if (b.error) return b.error;
          }
          return null;
        })
      );
      res.forEach((r, j) => {
        if (r) errs.push(`Baris ${chunk[j].rowNo}: ${r.message}`);
        else nUpd++;
      });
    }

    setBusy(false);
    setResult(
      `Selesai. ${nIns} siswa baru ditambahkan, ${nUpd} siswa diperbarui.` +
        (errs.length
          ? ` ${errs.length} gagal: ${errs.slice(0, 3).join(" | ")}` +
            (errs.some((e) => /column|relation/i.test(e)) ? " — jalankan dulu supabase/siswa_lengkap.sql di Supabase." : "")
          : "")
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
          Bisa langsung memakai file DASIS / data induk Anda (judul kolom dikenali otomatis, termasuk judul dua baris
          seperti "Pekerjaan → Ayah/Ibu" dan "WALI"), atau pakai template. Data siswa, orang tua/wali, asal sekolah,
          dan link foto Google Drive ikut masuk, jadi Buku Induk langsung terisi. Siswa yang NISN/NIS-nya sudah ada
          diperbarui, selebihnya ditambahkan baru.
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
