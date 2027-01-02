"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Printer, FileDown, ArrowLeft, Pencil, Save, X, Eye, RefreshCw, Upload, Trophy } from "lucide-react";
import { supabase } from "../lib/supabase";
import { bukaCetak } from "../lib/cetak";
import QrToggle from "./QrToggle";
import ImportNilai from "./ImportNilai";
import RankingSiswa from "./RankingSiswa";
import { muatTambahanInduk } from "../lib/nilai";
import { bukuIndukHtml, BI_CSS, BI_PRINT_CSS } from "../lib/bukuIndukLayout";

const db = supabase();

type Murid = {
  id: string;
  nis: string | null;
  nisn: string | null;
  nama_lengkap: string;
  jenis_kelamin: string | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  agama: string | null;
  no_hp: string | null;
  alamat: string | null;
  status_siswa: string;
  kelas_id: string | null;
  kelas_nama: string | null;
};

type Extra = { name: string; label: string; type?: "text" | "date" | "textarea"; full?: boolean };

const EXTRA: Extra[] = [
  { name: "no_induk", label: "Nomor Induk" },
  { name: "tanggal_masuk", label: "Tanggal Masuk", type: "date" },
  { name: "asal_sekolah", label: "Asal Sekolah" },
  { name: "anak_ke", label: "Anak Ke-" },
  { name: "nama_ayah", label: "Nama Ayah" },
  { name: "pekerjaan_ayah", label: "Pekerjaan Ayah" },
  { name: "nama_ibu", label: "Nama Ibu" },
  { name: "pekerjaan_ibu", label: "Pekerjaan Ibu" },
  { name: "nama_wali", label: "Nama Wali" },
  { name: "pekerjaan_wali", label: "Pekerjaan Wali" },
  { name: "no_hp_ortu", label: "No. HP Orang Tua/Wali" },
  { name: "alamat_ortu", label: "Alamat Orang Tua/Wali", full: true },
  { name: "tanggal_keluar", label: "Tanggal Lulus / Keluar", type: "date" },
  { name: "keterangan_keluar", label: "Alasan Keluar / No. Ijazah" },
  { name: "catatan", label: "Catatan", type: "textarea", full: true },
];

const fmt = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";

const jk = (v?: string | null) => (v === "L" ? "Laki-laki" : v === "P" ? "Perempuan" : v || "");

function cetakInduk(s: Murid, b: any) {
  bukaCetak(`Buku Induk - ${s.nama_lengkap}`, bukuIndukHtml(s, b), BI_PRINT_CSS);
}

export default function BukuInduk() {
  const [rows, setRows] = useState<Murid[]>([]);
  const [kelas, setKelas] = useState<{ id: string; nama_kelas: string }[]>([]);
  const [induk, setInduk] = useState<Record<string, any>>({});
  const [ortu, setOrtu] = useState<Record<string, any>>({});
  const [extra, setExtra] = useState<Record<string, any>>({});
  const [q, setQ] = useState("");
  const [filterKelas, setFilterKelas] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [importNilai, setImportNilai] = useState(false);
  const [ranking, setRanking] = useState(false);
  const [tambahan, setTambahan] = useState<Record<string, any>>({}); // nilai, tapel, prestasi per siswa (dimuat saat dibuka/cetak)
  const [, setQrTick] = useState(0); // paksa pratinjau digambar ulang saat saklar QR berubah
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setBusy(true);
    const [s, k, b]: any[] = await Promise.all([
      db
        .from("siswa")
        .select(
          "id,nis,nisn,nama_lengkap,jenis_kelamin,tempat_lahir,tanggal_lahir,agama,no_hp,alamat,status_siswa,kelas_id,kelas(nama_kelas)"
        )
        .order("nama_lengkap"),
      db.from("kelas").select("id,nama_kelas").eq("aktif", true).order("nama_kelas"),
      db.from("buku_induk").select("*"),
    ]);
    setBusy(false);

    if (s.error) {
      setMsg(s.error.message);
      return;
    }
    if (b.error) setMsg(b.error.message);

    setRows(
      (s.data ?? []).map((x: any) => ({
        ...x,
        kelas_nama: Array.isArray(x.kelas) ? x.kelas[0]?.nama_kelas ?? null : x.kelas?.nama_kelas ?? null,
      }))
    );
    setKelas(k.data ?? []);
    const map: Record<string, any> = {};
    (b.data ?? []).forEach((r: any) => {
      map[r.siswa_id] = r;
    });
    setInduk(map);

    // Data tambahan dari tabel bawaan (tidak fatal bila gagal / kolom belum ada).
    const [o, x]: any[] = await Promise.all([
      db.from("orang_tua_wali").select("*"),
      db.from("siswa").select("*"),
    ]);
    const om: Record<string, any> = {};
    (o.data ?? []).forEach((r: any) => (om[r.siswa_id] = r));
    setOrtu(om);
    const xm: Record<string, any> = {};
    (x.data ?? []).forEach((r: any) => (xm[r.id] = r));
    setExtra(xm);
  }

  // Gabungkan: isian buku_induk diutamakan, lalu orang_tua_wali, lalu kolom siswa.
  function gabung(id: string) {
    const bi = induk[id] ?? {};
    const ot = ortu[id] ?? {};
    const sx = extra[id] ?? {};
    const pick = (...v: any[]) => v.find((y) => y !== null && y !== undefined && y !== "") ?? null;
    return {
      ...bi,
      anak_ke: pick(bi.anak_ke, sx.anak_ke),
      jumlah_saudara: pick(sx.jumlah_saudara),
      asal_sekolah: pick(bi.asal_sekolah, sx.sekolah_asal),
      tanggal_masuk: pick(bi.tanggal_masuk, sx.tanggal_masuk),
      nomor_ijazah: pick(sx.nomor_ijazah),
      nama_ayah: pick(bi.nama_ayah, ot.nama_ayah),
      pekerjaan_ayah: pick(bi.pekerjaan_ayah, ot.pekerjaan_ayah),
      pendidikan_ayah: pick(ot.pendidikan_ayah),
      nama_ibu: pick(bi.nama_ibu, ot.nama_ibu),
      pekerjaan_ibu: pick(bi.pekerjaan_ibu, ot.pekerjaan_ibu),
      pendidikan_ibu: pick(ot.pendidikan_ibu),
      nama_wali: pick(bi.nama_wali, ot.nama_wali),
      pekerjaan_wali: pick(bi.pekerjaan_wali, ot.pekerjaan_wali),
      alamat_ortu: pick(bi.alamat_ortu, ot.alamat_orang_tua),
      alamat_wali: pick(ot.alamat_wali),
      hubungan_wali: pick(ot.hubungan_wali),
      nism: pick(sx.nism),
      foto_url: pick(sx.foto_url),
      alamat_sekolah_asal: pick(sx.alamat_sekolah_asal),
      nomor_ijazah_sd: pick(sx.nomor_ijazah_sd),
      tahun_ijazah_sd: pick(sx.tahun_ijazah_sd),
      status_dalam_keluarga: pick(sx.status_dalam_keluarga),
      tanggal_keluar: pick(bi.tanggal_keluar, sx.tanggal_keluar),
      keterangan_keluar: pick(bi.keterangan_keluar, sx.alasan_keluar),
      melanjutkan_ke: pick(sx.melanjutkan_ke),
    };
  }

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const k = q.toLowerCase();
    return rows.filter(
      (s) =>
        (!filterKelas || s.kelas_id === filterKelas) &&
        (s.nama_lengkap + " " + (s.nis || "") + " " + (s.nisn || "")).toLowerCase().includes(k)
    );
  }, [rows, q, filterKelas]);

  const sel = rows.find((r) => r.id === selId) ?? null;
  const b = sel ? { ...gabung(sel.id), ...(tambahan[sel.id] ?? {}) } : null;

  useEffect(() => {
    if (!selId) return;
    muatTambahanInduk(selId).then((t) => setTambahan((p) => ({ ...p, [selId]: t })));
  }, [selId]);

  async function cetakDariDaftar(s: Murid) {
    const t = tambahan[s.id] ?? (await muatTambahanInduk(s.id));
    cetakInduk(s, { ...gabung(s.id), ...t });
  }

  function openEdit() {
    const f: Record<string, string> = {};
    EXTRA.forEach((x) => {
      f[x.name] = b?.[x.name] ?? "";
    });
    setForm(f);
    setModal(true);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sel) return;
    setBusy(true);
    setMsg("");

    const payload: any = { siswa_id: sel.id, updated_at: new Date().toISOString() };
    EXTRA.forEach((x) => {
      payload[x.name] = form[x.name] === "" ? null : form[x.name];
    });

    const { error } = await db.from("buku_induk").upsert(payload, { onConflict: "siswa_id" });
    setBusy(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    setModal(false);
    setMsg("Buku induk berhasil disimpan.");
    load();
  }

  async function ekspor() {
    const XLSX = await import("xlsx");
    const data = shown.map((s) => {
      const x = induk[s.id] ?? {};
      return {
        "Nomor Induk": x.no_induk ?? "",
        "Nama Lengkap": s.nama_lengkap,
        NIS: s.nis ?? "",
        NISN: s.nisn ?? "",
        "Jenis Kelamin": s.jenis_kelamin ?? "",
        "Tempat Lahir": s.tempat_lahir ?? "",
        "Tanggal Lahir": s.tanggal_lahir ?? "",
        Agama: s.agama ?? "",
        Alamat: s.alamat ?? "",
        "No HP": s.no_hp ?? "",
        Kelas: s.kelas_nama ?? "",
        Status: s.status_siswa,
        "Anak Ke": x.anak_ke ?? "",
        "Nama Ayah": x.nama_ayah ?? "",
        "Pekerjaan Ayah": x.pekerjaan_ayah ?? "",
        "Nama Ibu": x.nama_ibu ?? "",
        "Pekerjaan Ibu": x.pekerjaan_ibu ?? "",
        "Nama Wali": x.nama_wali ?? "",
        "Pekerjaan Wali": x.pekerjaan_wali ?? "",
        "No HP Orang Tua": x.no_hp_ortu ?? "",
        "Alamat Orang Tua": x.alamat_ortu ?? "",
        "Asal Sekolah": x.asal_sekolah ?? "",
        "Tanggal Masuk": x.tanggal_masuk ?? "",
        "Tanggal Keluar": x.tanggal_keluar ?? "",
        "Alasan Keluar": x.keterangan_keluar ?? "",
        Catatan: x.catatan ?? "",
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Buku Induk");
    XLSX.writeFile(wb, "buku_induk_siswa.xlsx");
  }

  // ---------- Tampilan detail satu siswa ----------
  if (sel) {
    return (
      <section className="studentsPage">
        <div className="titleRow">
          <div>
            <p className="eyebrow">BUKU INDUK</p>
            <h2>{sel.nama_lengkap}</h2>
            <p className="muted">
              NIS {sel.nis || "-"} · NISN {sel.nisn || "-"} · {sel.kelas_nama || "Belum ada kelas"}
            </p>
          </div>
          <div className="rowActions">
            <button className="secondary" onClick={() => setSelId(null)}>
              <ArrowLeft size={16} /> Kembali
            </button>
            <QrToggle onChange={() => setQrTick((n) => n + 1)} />
            <button className="secondary" onClick={() => cetakInduk(sel, b)}>
              <Printer size={16} /> Cetak
            </button>
            <button className="primary" onClick={openEdit}>
              <Pencil size={16} /> Lengkapi Data
            </button>
          </div>
        </div>

        {msg && (
          <div className="notice">
            {msg}
            <button onClick={() => setMsg("")}>
              <X size={16} />
            </button>
          </div>
        )}

        <div className="studentPanel">
          <p className="muted">Pratinjau format Buku Induk (sama dengan hasil cetak, kertas A4 landscape).</p>
          <div className="biScroll">
            <style>{BI_CSS}</style>
            <div className="biPaper" dangerouslySetInnerHTML={{ __html: bukuIndukHtml(sel, b) }} />
          </div>
        </div>

        {modal && (
          <div className="modalShade" onMouseDown={() => setModal(false)}>
            <form className="studentModal" onSubmit={save} onMouseDown={(e) => e.stopPropagation()}>
              <div className="modalTitle">
                <div>
                  <p className="eyebrow">BUKU INDUK</p>
                  <h3>Lengkapi Data Siswa</h3>
                </div>
                <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                  <X />
                </button>
              </div>

              <p className="muted">
                Identitas dasar (nama, NIS, NISN, TTL, alamat) diubah lewat menu Data Siswa. Di sini hanya data
                tambahan buku induk.
              </p>

              <div className="formGrid">
                {EXTRA.map((x) => (
                  <label key={x.name} className={x.full ? "fullSpan" : undefined}>
                    {x.label}
                    {x.type === "textarea" ? (
                      <textarea
                        rows={3}
                        value={form[x.name] ?? ""}
                        onChange={(e) => setForm((p) => ({ ...p, [x.name]: e.target.value }))}
                      />
                    ) : (
                      <input
                        type={x.type ?? "text"}
                        value={form[x.name] ?? ""}
                        onChange={(e) => setForm((p) => ({ ...p, [x.name]: e.target.value }))}
                      />
                    )}
                  </label>
                ))}
              </div>

              <div className="actions">
                <button type="button" className="secondary" onClick={() => setModal(false)}>
                  Batal
                </button>
                <button className="primary" disabled={busy}>
                  <Save size={16} />
                  {busy ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    );
  }

  // ---------- Tampilan daftar ----------
  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">KESISWAAN</p>
          <h2>Buku Induk</h2>
          <p className="muted">Data induk lengkap siswa: identitas, orang tua, dan riwayat pendidikan.</p>
        </div>
        <div className="rowActions">
          <button className="secondary" onClick={() => setRanking(true)}>
            <Trophy size={18} />
            Ranking
          </button>
          <button className="secondary" onClick={() => setImportNilai(true)}>
            <Upload size={18} />
            Import Nilai
          </button>
          <button className="secondary" onClick={ekspor}>
            <FileDown size={18} />
            Ekspor Excel
          </button>
        </div>
      </div>

      {msg && (
        <div className="notice">
          {msg}
          <button onClick={() => setMsg("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="studentPanel">
        <div className="toolbar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari siswa..." />
          </div>
          <select className="selectInset" value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)}>
            <option value="">Semua Kelas</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
          <button className="iconBtn" onClick={load}>
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Nama</th>
                <th>NIS</th>
                <th>NISN</th>
                <th>Kelas</th>
                <th>Data Induk</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s, i) => (
                <tr key={s.id}>
                  <td style={{ textAlign: "center", color: "var(--text-muted)" }}>{i + 1}</td>
                  <td>
                    <button type="button" onClick={() => setSelId(s.id)} title="Lihat data induk"
                      style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "#15803d", font: "inherit", textAlign: "left", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>
                      <b>{s.nama_lengkap}</b>
                    </button>
                  </td>
                  <td>{s.nis || "-"}</td>
                  <td>{s.nisn || "-"}</td>
                  <td>{s.kelas_nama || "-"}</td>
                  <td>
                    <span className="statusPill">{induk[s.id] ? "Terisi" : "Belum"}</span>
                  </td>
                  <td>
                    <div className="rowActions">
                      <button className="editBtn" onClick={() => setSelId(s.id)} title="Lihat">
                        <Eye size={15} />
                      </button>
                      <button className="editBtn" onClick={() => cetakDariDaftar(s)} title="Cetak">
                        <Printer size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!shown.length && !busy && (
                <tr>
                  <td colSpan={7} className="emptyRow">
                    Belum ada data siswa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {ranking && <RankingSiswa onClose={() => setRanking(false)} />}
      {importNilai && (
        <ImportNilai
          siswa={rows.map((r) => ({ id: r.id, nama_lengkap: r.nama_lengkap, nis: r.nis, nisn: r.nisn }))}
          onClose={() => setImportNilai(false)}
          onDone={() => setTambahan({})}
        />
      )}
    </section>
  );
}
