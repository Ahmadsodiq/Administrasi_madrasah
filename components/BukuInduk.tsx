"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Printer, FileDown, ArrowLeft, Pencil, Save, X, Eye, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { bukaCetak, esc } from "../lib/cetak";
import { NAMA_MADRASAH } from "../lib/identitas";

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
  const row = (l: string, v: any) => `<tr><td class="l">${esc(l)}</td><td>: ${esc(v || "-")}</td></tr>`;
  const sec = (t: string, rows: string) =>
    `<p style="text-align:left;margin-top:14px"><b>${esc(t)}</b></p><table class="data" style="margin-left:0">${rows}</table>`;

  bukaCetak(
    `Buku Induk - ${s.nama_lengkap}`,
    `<div class="judul">BUKU INDUK SISWA</div><div class="nomor">${esc(NAMA_MADRASAH)}</div>` +
      sec(
        "A. Identitas Siswa",
        row("Nomor Induk", b?.no_induk) +
          row("NIS / NISN", `${s.nis || "-"} / ${s.nisn || "-"}`) +
          row("Nama Lengkap", s.nama_lengkap) +
          row("Jenis Kelamin", jk(s.jenis_kelamin)) +
          row("Tempat, Tanggal Lahir", [s.tempat_lahir, fmt(s.tanggal_lahir)].filter(Boolean).join(", ")) +
          row("Agama", s.agama) +
          row("Anak ke-", b?.anak_ke) +
          row("Alamat", s.alamat) +
          row("No. HP", s.no_hp) +
          row("Kelas", s.kelas_nama) +
          row("Status", s.status_siswa)
      ) +
      sec(
        "B. Data Orang Tua / Wali",
        row("Nama Ayah", b?.nama_ayah) +
          row("Pekerjaan Ayah", b?.pekerjaan_ayah) +
          row("Nama Ibu", b?.nama_ibu) +
          row("Pekerjaan Ibu", b?.pekerjaan_ibu) +
          row("Nama Wali", b?.nama_wali) +
          row("Pekerjaan Wali", b?.pekerjaan_wali) +
          row("No. HP Orang Tua/Wali", b?.no_hp_ortu) +
          row("Alamat Orang Tua/Wali", b?.alamat_ortu)
      ) +
      sec(
        "C. Riwayat Pendidikan",
        row("Asal Sekolah", b?.asal_sekolah) +
          row("Tanggal Masuk", fmt(b?.tanggal_masuk)) +
          row("Tanggal Lulus / Keluar", fmt(b?.tanggal_keluar)) +
          row("Alasan Keluar / No. Ijazah", b?.keterangan_keluar)
      ) +
      sec("D. Catatan", row("Catatan", b?.catatan))
  );
}

export default function BukuInduk() {
  const [rows, setRows] = useState<Murid[]>([]);
  const [kelas, setKelas] = useState<{ id: string; nama_kelas: string }[]>([]);
  const [induk, setInduk] = useState<Record<string, any>>({});
  const [q, setQ] = useState("");
  const [filterKelas, setFilterKelas] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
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
  const b = sel ? induk[sel.id] : null;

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

  const kv = (label: string, value: any) => (
    <div className="kv" key={label}>
      <small>{label}</small>
      <b>{value || "—"}</b>
    </div>
  );

  // ---------- Tampilan detail satu siswa ----------
  if (sel) {
    return (
      <section className="studentsPage">
        <div className="titleRow">
          <div>
            <p className="eyebrow">BUKU INDUK</p>
            <h2>{sel.nama_lengkap}</h2>
            <p className="muted">
              NIS {sel.nis || "—"} · NISN {sel.nisn || "—"} · {sel.kelas_nama || "Belum ada kelas"}
            </p>
          </div>
          <div className="rowActions">
            <button className="secondary" onClick={() => setSelId(null)}>
              <ArrowLeft size={16} /> Kembali
            </button>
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
          <h3 className="subTitle">Identitas Siswa</h3>
          <div className="detailGrid">
            {kv("Nomor Induk", b?.no_induk)}
            {kv("Jenis Kelamin", jk(sel.jenis_kelamin))}
            {kv("Tempat, Tanggal Lahir", [sel.tempat_lahir, fmt(sel.tanggal_lahir)].filter(Boolean).join(", "))}
            {kv("Agama", sel.agama)}
            {kv("Anak ke-", b?.anak_ke)}
            {kv("No. HP", sel.no_hp)}
            {kv("Alamat", sel.alamat)}
            {kv("Status", sel.status_siswa)}
          </div>

          <h3 className="subTitle">Orang Tua / Wali</h3>
          <div className="detailGrid">
            {kv("Nama Ayah", b?.nama_ayah)}
            {kv("Pekerjaan Ayah", b?.pekerjaan_ayah)}
            {kv("Nama Ibu", b?.nama_ibu)}
            {kv("Pekerjaan Ibu", b?.pekerjaan_ibu)}
            {kv("Nama Wali", b?.nama_wali)}
            {kv("Pekerjaan Wali", b?.pekerjaan_wali)}
            {kv("No. HP Orang Tua/Wali", b?.no_hp_ortu)}
            {kv("Alamat Orang Tua/Wali", b?.alamat_ortu)}
          </div>

          <h3 className="subTitle">Riwayat Pendidikan</h3>
          <div className="detailGrid">
            {kv("Asal Sekolah", b?.asal_sekolah)}
            {kv("Tanggal Masuk", fmt(b?.tanggal_masuk))}
            {kv("Tanggal Lulus / Keluar", fmt(b?.tanggal_keluar))}
            {kv("Alasan Keluar / No. Ijazah", b?.keterangan_keluar)}
            {kv("Catatan", b?.catatan)}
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
        <button className="secondary" onClick={ekspor}>
          <FileDown size={18} />
          Ekspor Excel
        </button>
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
                <th>Nama</th>
                <th>NIS</th>
                <th>NISN</th>
                <th>Kelas</th>
                <th>Data Induk</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>
                    <b>{s.nama_lengkap}</b>
                  </td>
                  <td>{s.nis || "—"}</td>
                  <td>{s.nisn || "—"}</td>
                  <td>{s.kelas_nama || "—"}</td>
                  <td>
                    <span className="statusPill">{induk[s.id] ? "Terisi" : "Belum"}</span>
                  </td>
                  <td>
                    <div className="rowActions">
                      <button className="editBtn" onClick={() => setSelId(s.id)} title="Lihat">
                        <Eye size={15} />
                      </button>
                      <button className="editBtn" onClick={() => cetakInduk(s, induk[s.id])} title="Cetak">
                        <Printer size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!shown.length && !busy && (
                <tr>
                  <td colSpan={6} className="emptyRow">
                    Belum ada data siswa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
