"use client";

import { useState } from "react";
import { X, Upload, Download } from "lucide-react";
import { supabase } from "../lib/supabase";
import { norm, txt } from "../lib/siswaLengkap";
import { ALIAS_MAPEL, NAMA_SEMESTER, SEMUA_MAPEL, bacaSemester } from "../lib/mapel";

const db = supabase();

type Murid = { id: string; nama_lengkap: string; nis: string | null; nisn: string | null };
type Baris = { sheet: string; rowNo: number; nama: string; siswaId: string | null; semester: number; nilai: Record<string, number>; warns: string[]; error: string };

const angka = (v: any): number | null | "bad" => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : "bad";
};

export default function ImportNilai({ siswa, onClose, onDone, tabel = "nilai_siswa", judul = "Import Nilai Siswa (Semester 1–6)", tapelAwal = "" }: { siswa: Murid[]; onClose: () => void; onDone: () => void; tabel?: "nilai_siswa" | "nilai_asts"; judul?: string; tapelAwal?: string }) {
  const [semester, setSemester] = useState(1);
  const [tapel, setTapel] = useState(tapelAwal);
  const [fileName, setFileName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Baris[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState("");

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const contoh = ["Ahmad Fauzi", "0012345678", ...SEMUA_MAPEL.map((_, i) => 80 + (i % 15))];
    const ws = XLSX.utils.aoa_to_sheet([["Nama", "NISN", ...SEMUA_MAPEL], contoh]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Semester 1");
    XLSX.writeFile(wb, "template_nilai_siswa.xlsx");
  }

  // Semester tiap baris: kolom "Semester" bila ada > nama sheet ("Semester 3", "Smt 4", ...) > pilihan di atas.
  async function baca(f: File, smtPilihan: number) {
    setMsg("");
    setResult("");
    setRows([]);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const byNisn = new Map(siswa.filter((s) => s.nisn).map((s) => [String(s.nisn).trim(), s.id]));
      const byNis = new Map(siswa.filter((s) => s.nis).map((s) => [String(s.nis).trim(), s.id]));
      const namaCount = new Map<string, number>();
      siswa.forEach((s) => namaCount.set(norm(s.nama_lengkap), (namaCount.get(norm(s.nama_lengkap)) ?? 0) + 1));
      const byNama = new Map(siswa.map((s) => [norm(s.nama_lengkap), s.id]));

      const out: Baris[] = [];
      const kolomAsing = new Set<string>();

      for (const sheet of wb.SheetNames) {
        const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: "", raw: true });
        // cari baris judul: ada kolom nama/nis/nisn DAN minimal satu mapel dikenali
        let h = -1;
        for (let i = 0; i < Math.min(aoa.length, 25); i++) {
          const c = aoa[i].map(norm);
          if (c.some((x) => x === "nama" || x === "namalengkap" || x === "namasiswa" || x === "nisn" || x === "nis") && c.some((x) => ALIAS_MAPEL[x])) {
            h = i;
            break;
          }
        }
        if (h < 0) continue;
        const head = aoa[h].map(norm);
        const iNama = head.findIndex((x) => x === "nama" || x === "namalengkap" || x === "namasiswa");
        const iNisn = head.findIndex((x) => x === "nisn");
        const iNis = head.findIndex((x) => x === "nis");
        const iSmt = head.findIndex((x) => x === "semester" || x === "smt");
        const iTapel = head.findIndex((x) => x === "tapel" || x === "tahunpelajaran" || x === "tahunajaran");
        const smtSheet = bacaSemester(sheet);
        const kolMapel = head.map((x) => ALIAS_MAPEL[x] ?? null);
        head.forEach((x, j) => {
          if (x && !kolMapel[j] && ![iNama, iNisn, iNis, iSmt, iTapel].includes(j) && !["no", "nomor", "kelas", "jk", "nomorinduk", "noinduk"].includes(x)) kolomAsing.add(String(aoa[h][j]));
        });

        for (let r = h + 1; r < aoa.length; r++) {
          const c = aoa[r];
          if (!c.some((v) => txt(v) !== "")) continue;
          const nama = iNama >= 0 ? txt(c[iNama]) : "";
          const nisn = iNisn >= 0 ? txt(c[iNisn]) : "";
          const nis = iNis >= 0 ? txt(c[iNis]) : "";
          if (!nama && !nisn && !nis) continue;

          const warns: string[] = [];
          let error = "";
          let id = (nisn && byNisn.get(nisn)) || (nis && byNis.get(nis)) || null;
          if (!id && nama) {
            if ((namaCount.get(norm(nama)) ?? 0) > 1) error = "Nama kembar, isi NISN/NIS";
            else id = byNama.get(norm(nama)) ?? null;
          }
          if (!id && !error) error = "Siswa tidak ditemukan di Data Siswa";

          const smt = (iSmt >= 0 ? bacaSemester(c[iSmt]) : null) ?? smtSheet ?? smtPilihan;
          const nilai: Record<string, number> = {};
          kolMapel.forEach((m, j) => {
            if (!m) return;
            const v = angka(c[j]);
            if (v === "bad") warns.push(`${m}: "${txt(c[j])}" bukan nilai 0–100`);
            else if (v !== null) nilai[m] = v;
          });
          if (!error && !Object.keys(nilai).length) error = "Tidak ada nilai terisi";
          out.push({ sheet, rowNo: r + 1, nama: nama || nisn || nis, siswaId: id, semester: smt, nilai, warns, error });
          if (iTapel >= 0 && txt(c[iTapel])) (out[out.length - 1] as any).tapel = txt(c[iTapel]);
        }
      }
      if (!out.length) {
        setMsg('Tidak ada data nilai. Pastikan ada judul kolom "Nama"/"NISN" dan nama mata pelajaran (mis. Matematika, IPA, Fikih…).');
        return;
      }
      if (kolomAsing.size) setMsg(`Kolom tidak dikenali dan dilewati: ${Array.from(kolomAsing).slice(0, 8).join(", ")}`);
      setRows(out);
    } catch (e: any) {
      setMsg("Gagal membaca file: " + (e?.message ?? e));
    }
  }

  async function pilihFile(f: File) {
    setFile(f);
    setFileName(f.name);
    await baca(f, semester);
  }

  async function jalankan() {
    setBusy(true);
    setMsg("");
    const valid = rows.filter((r) => !r.error && r.siswaId);
    const data: any[] = [];
    valid.forEach((r) =>
      Object.entries(r.nilai).forEach(([mapel, nilai]) =>
        data.push({ siswa_id: r.siswaId, semester: r.semester, mapel, nilai, tapel: (r as any).tapel || tapel.trim() || null })
      )
    );
    let ok = 0;
    const errs: string[] = [];
    for (let i = 0; i < data.length; i += 500) {
      const { error } = await db.from(tabel).upsert(data.slice(i, i + 500), { onConflict: "siswa_id,semester,mapel" });
      if (error) errs.push(error.message);
      else ok += Math.min(500, data.length - i);
    }
    setBusy(false);
    const sqlHint = tabel === "nilai_asts" ? "supabase/nilai_asts.sql" : "supabase/nilai_prestasi_penyakit.sql";
    setResult(
      `Selesai. ${ok} nilai dari ${valid.length} baris tersimpan.` +
        (errs.length ? ` Gagal: ${errs[0]}${/relation|does not exist/i.test(errs[0]) ? `. Jalankan dulu ${sqlHint}.` : ""}` : "")
    );
    if (ok) onDone();
  }

  const valid = rows.filter((r) => !r.error);
  const ringkas = Array.from(new Set(valid.map((r) => r.semester))).sort().map((n) => NAMA_SEMESTER[n]).join(", ");

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" style={{ maxWidth: 900, width: "96%" }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div>
            <p className="eyebrow">IMPORT DATA</p>
            <h3>{judul}</h3>
          </div>
          <button type="button" className="iconBtn" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="muted">
          Satu file Excel berisi daftar siswa (kolom Nama dan/atau NISN/NIS) dengan kolom nilai per mata pelajaran. Judul
          mapel dikenali otomatis (Matematika, IPA, B. Arab, Fikih, dst). Semester dibaca dari kolom &quot;Semester&quot;
          bila ada, atau dari nama sheet (mis. &quot;Semester 3&quot; — satu file bisa memuat banyak sheet sekaligus),
          jika tidak ada dipakai pilihan di bawah. Mengimpor ulang menimpa nilai semester yang sama.
        </p>

        <div className="formGrid" style={{ marginTop: 8 }}>
          <label>
            Semester (bila tidak terbaca dari file)
            <select
              value={semester}
              onChange={(e) => {
                setSemester(Number(e.target.value));
                if (file) baca(file, Number(e.target.value));
              }}
            >
              {Object.entries(NAMA_SEMESTER).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tahun pelajaran (opsional, mis. 2023/2024)
            <input value={tapel} onChange={(e) => setTapel(e.target.value)} placeholder="2023/2024" />
          </label>
        </div>

        <div className="actions" style={{ justifyContent: "flex-start", margin: "12px 0" }}>
          <button type="button" className="secondary" onClick={unduhTemplate}>
            <Download size={16} /> Unduh template
          </button>
          <label className="primary" style={{ cursor: "pointer", display: "inline-flex", gap: 8, alignItems: "center" }}>
            <Upload size={16} /> Pilih file Excel
            <input type="file" accept=".xlsx,.xls,.csv" style={{ display: "none" }} onChange={(e) => e.target.files?.[0] && pilihFile(e.target.files[0])} />
          </label>
          {fileName && <span className="muted">{fileName}</span>}
        </div>

        {msg && <div className="notice">{msg}</div>}
        {result && <div className="notice">{result}</div>}

        {!!rows.length && (
          <>
            <div className="sumRow">
              <span className="sumChip">Siswa/baris siap: <b>{valid.length}</b></span>
              <span className="sumChip">Dilewati: <b>{rows.length - valid.length}</b></span>
              {ringkas && <span className="sumChip">{ringkas}</span>}
            </div>
            <div className="studentTable" style={{ maxHeight: 280, overflow: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Sheet/Baris</th>
                    <th>Siswa</th>
                    <th>Semester</th>
                    <th>Jml mapel</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 60).map((r, i) => (
                    <tr key={i}>
                      <td>{r.sheet} / {r.rowNo}</td>
                      <td>{r.nama}</td>
                      <td>{NAMA_SEMESTER[r.semester]}</td>
                      <td>{Object.keys(r.nilai).length}</td>
                      <td>{[r.error, ...r.warns].filter(Boolean).join("; ") || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 60 && <p className="muted">Menampilkan 60 dari {rows.length} baris.</p>}
          </>
        )}

        <div className="actions">
          <button type="button" className="secondary" onClick={onClose}>
            Tutup
          </button>
          <button type="button" className="primary" disabled={busy || !valid.length || !!result} onClick={jalankan}>
            {busy ? "Menyimpan..." : `Import ${valid.length} baris`}
          </button>
        </div>
      </div>
    </div>
  );
}
