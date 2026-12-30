"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, Pencil, Trash2, UserRound, X, Save, RefreshCw, Upload, Download, FileText, Settings2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { catat } from "../lib/log";
import { fotoSrc } from "../lib/foto";
import { umurDari } from "../lib/umur";
import { pecahTTL, toJK } from "../lib/siswaLengkap";
import { GURU_ALIAS, GURU_DATE, GURU_TEXT, bacaTabelGuru, toDate, txt } from "../lib/guruFields";
import Halaman, { PER_HALAMAN } from "./Halaman";

const db = supabase();

const kosong: Record<string, any> = {
  nama_lengkap: "", gelar_depan: "", gelar_belakang: "", nik: "", nip: "", nuptk: "", peg_id: "",
  jenis_kelamin: "L", tempat_lahir: "", tanggal_lahir: "", agama: "Islam", alamat: "", no_hp: "", email: "",
  status_kepegawaian: "", jabatan: "Guru", pendidikan_terakhir: "", mata_pelajaran: "", tugas_tambahan: "",
  golongan: "", tmt_mengajar: "", sertifikasi: "Belum", nrg: "", no_sertifikat: "", foto_url: "", aktif: "true", dokumen: {},
};

const TEMPLATE_HEADER = [
  "Nama Lengkap", "Gelar Depan", "Gelar Belakang", "NIK", "NIP", "NUPTK", "Peg ID", "Jenis Kelamin", "Tempat Lahir",
  "Tanggal Lahir", "Agama", "Alamat", "No HP", "Email", "Status Kepegawaian", "Jabatan",
  "Pendidikan Terakhir", "Mata Pelajaran", "Tugas Tambahan", "Golongan", "TMT Mengajar", "Sertifikasi", "NRG", "No Sertifikat",
  "Aktif", "Foto (link Google Drive)",
  "Link Ijazah", "Link Sertifikat Profesi", "Link Transkrip", "Link KTP", "Link KK",
  "Link SK Pengangkatan", "Link Dokumen Lainnya",
];

// Judul kolom Excel (setelah dinormalkan) -> jenis dokumen
const DOKUMEN_ALIAS: Record<string, string> = {
  linkijazah: "ijazah", ijazah: "ijazah",
  linksertifikatprofesi: "sertifikat_profesi", sertifikatprofesi: "sertifikat_profesi",
  linktranskrip: "transkrip", transkrip: "transkrip", transkripnilai: "transkrip",
  linkktp: "ktp",
  linkkk: "kk", kartukeluarga: "kk", linkkartukeluarga: "kk",
  linkskpengangkatan: "sk_pengangkatan", skpengangkatan: "sk_pengangkatan",
  linkdokumenlainnya: "lainnya", dokumenlainnya: "lainnya",
};

// Jenis dokumen guru: link Google Drive ditempel manual per guru (kolom gtk.dokumen jsonb).
// Saklar jenis yang dipakai disimpan di dokumen_guru_pengaturan (supabase/dokumen_guru.sql).
const JENIS_DOKUMEN = [
  { key: "ijazah", label: "Ijazah" },
  { key: "sertifikat_profesi", label: "Sertifikat Profesi" },
  { key: "transkrip", label: "Transkrip Nilai" },
  { key: "ktp", label: "KTP" },
  { key: "kk", label: "Kartu Keluarga" },
  { key: "sk_pengangkatan", label: "SK Pengangkatan" },
  { key: "lainnya", label: "Dokumen Lainnya" },
] as const;

function SaklarDok({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid var(--border-subtle, var(--border))" }}>
      <div style={{ fontWeight: 500 }}>{label}</div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        style={{ flex: "none", width: 48, height: 28, borderRadius: 999, border: "1px solid var(--border)", background: on ? "var(--accent)" : "var(--surface-muted)", position: "relative", cursor: "pointer", padding: 0 }}
      >
        <span style={{ position: "absolute", top: 2, left: on ? 22 : 2, width: 22, height: 22, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .2s" }} />
      </button>
    </div>
  );
}

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglBulan = (v: any) => {
  if (!v) return "-";
  const [y, b, t] = String(v).split("-").map(Number);
  return b && t ? `${t} ${NAMA_BULAN[b - 1]} ${y}` : "-";
};
const nm = (g: any) => [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "");

export default function DataGuru() {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterBulan, setFilterBulan] = useState("");
  const [fotoBesar, setFotoBesar] = useState<{ src: string; nama: string } | null>(null);
  const [modal, setModal] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (modal) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [modal]);
  const [importOpen, setImportOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>(kosong);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [jenisAktif, setJenisAktif] = useState<Record<string, boolean>>({});
  const [tampilAturDok, setTampilAturDok] = useState(false);
  const dokAktif = (key: string) => jenisAktif[key] !== false;
  const [halaman, setHalaman] = useState(0);

  useEffect(() => {
    (async () => {
      const { data } = await db.from("dokumen_guru_pengaturan").select("jenis_aktif").eq("id", 1).maybeSingle();
      if (data?.jenis_aktif) setJenisAktif(data.jenis_aktif as Record<string, boolean>);
    })();
  }, []);

  async function ubahJenisAktif(key: string, v: boolean) {
    const baru = { ...jenisAktif, [key]: v };
    setJenisAktif(baru);
    const { error } = await db
      .from("dokumen_guru_pengaturan")
      .upsert({ id: 1, jenis_aktif: baru, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) setMsg(error.message + " (jalankan supabase/dokumen_guru.sql sekali di Supabase SQL Editor)");
  }

  async function load() {
    try {
      const c = JSON.parse(localStorage.getItem("am-guru-cache") ?? "null");
      if (Array.isArray(c) && c.length) setRows(c);
    } catch {}
    setBusy(true);
    const { data, error } = await db.from("gtk").select("*").order("nama_lengkap");
    setBusy(false);
    if (error) return setMsg(error.message);
    setRows(data ?? []);
    try { localStorage.setItem("am-guru-cache", JSON.stringify(data ?? [])); } catch {}
  }
  useEffect(() => {
    load();
  }, []);

  const statusList = useMemo(
    () => [...new Set(rows.map((r) => r.status_kepegawaian).filter(Boolean))].sort() as string[],
    [rows]
  );

  const shown = useMemo(() => {
    const k = q.toLowerCase();
    const bulanCari = filterBulan === "ini" ? new Date().getMonth() + 1 : Number(filterBulan) || 0;
    return rows.filter(
      (r) =>
        (!bulanCari || Number(String(r.tanggal_lahir ?? "").split("-")[1]) === bulanCari) &&
        (!filterStatus || r.status_kepegawaian === filterStatus) &&
        [r.nama_lengkap, r.nip, r.nuptk, r.nik, r.mata_pelajaran, r.jabatan].join(" ").toLowerCase().includes(k)
    );
  }, [rows, q, filterStatus, filterBulan]);

  useEffect(() => { setHalaman(0); }, [q, filterStatus, filterBulan]);
  const halamanAman = Math.min(halaman, Math.max(0, Math.ceil(shown.length / PER_HALAMAN) - 1));
  const shownPage = shown.slice(halamanAman * PER_HALAMAN, (halamanAman + 1) * PER_HALAMAN);

  function openNew() {
    setEditId(null);
    setForm(kosong);
    setModal(true);
  }
  function openEdit(r: any) {
    setEditId(r.id);
    const f: Record<string, any> = { ...kosong };
    Object.keys(kosong).forEach((k) => {
      if (k === "aktif") f[k] = r.aktif === false ? "false" : "true";
      else if (k === "dokumen") f[k] = { ...(r.dokumen ?? {}) };
      else if (r[k] != null) f[k] = r[k];
    });
    setForm(f);
    setModal(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const payload: any = {};
    [...GURU_TEXT, ...GURU_DATE].forEach((k) => (payload[k] = form[k] === "" ? null : form[k]));
    payload.nama_lengkap = form.nama_lengkap;
    payload.jenis_kelamin = form.jenis_kelamin;
    payload.aktif = form.aktif !== "false";
    payload.dokumen = Object.fromEntries(
      Object.entries((form.dokumen ?? {}) as Record<string, string>).filter(([, v]) => String(v ?? "").trim() !== "")
    );
    const res = editId ? await db.from("gtk").update(payload).eq("id", editId) : await db.from("gtk").insert(payload);
    setBusy(false);
    if (res.error)
      return setMsg(
        res.error.message +
          (/dokumen/i.test(res.error.message) ? " (jalankan supabase/dokumen_guru.sql sekali di Supabase SQL Editor)" : "")
      );
    setModal(false);
    catat("Data guru", editId ? "Ubah data guru" : "Tambah guru", String(payload.nama_lengkap ?? ""));
    setMsg(editId ? "Data guru diperbarui." : "Data guru ditambahkan.");
    load();
  }

  async function hapus(r: any) {
    if (!confirm(`Hapus data ${r.nama_lengkap}? Bila masih terhubung ke data lain (mis. wali kelas), sebaiknya nonaktifkan saja.`)) return;
    const { error } = await db.from("gtk").delete().eq("id", r.id);
    if (error) return setMsg(error.message);
    setMsg("Data guru dihapus.");
    load();
  }

  const F = (label: string, name: string, type = "text", full = false) => (
    <label className={full ? "fullSpan" : undefined}>
      {label}
      <input type={type} placeholder="Belum diisi" value={form[name] ?? ""} onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))} />
    </label>
  );

  const DAFTAR_ISIAN: [string, string][] = [
    ["Nama Lengkap", "nama_lengkap"], ["Gelar Depan", "gelar_depan"], ["Gelar Belakang", "gelar_belakang"],
    ["NIK", "nik"], ["NIP", "nip"], ["NUPTK / NPK", "nuptk"], ["Peg ID", "peg_id"], ["Tempat Lahir", "tempat_lahir"],
    ["Tanggal Lahir", "tanggal_lahir"], ["Agama", "agama"], ["No. HP", "no_hp"], ["Email", "email"],
    ["Alamat", "alamat"], ["Status Kepegawaian", "status_kepegawaian"], ["Jabatan", "jabatan"],
    ["Pendidikan Terakhir", "pendidikan_terakhir"], ["Golongan / Pangkat", "golongan"],
    ["Mata Pelajaran", "mata_pelajaran"], ["Tugas Tambahan", "tugas_tambahan"], ["TMT Mengajar", "tmt_mengajar"],
    ["Link foto", "foto_url"],
  ];
  const kosongIsian = DAFTAR_ISIAN.filter(([, k]) => !String(form[k] ?? "").trim());
  const persenIsian = Math.round(((DAFTAR_ISIAN.length - kosongIsian.length) / DAFTAR_ISIAN.length) * 100);

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">KEPEGAWAIAN</p>
          <h2>Data Guru &amp; Tenaga Kependidikan</h2>
          <p className="muted">Kelola data guru lengkap. Bisa diisi satu per satu atau impor dari Excel.</p>
        </div>
        <div className="rowActions">
          <button className="secondary" onClick={() => setImportOpen(true)}>
            <Upload size={18} />
            Import Excel
          </button>
          <button className="primary" onClick={openNew}>
            <Plus size={18} />
            Tambah Guru
          </button>
        </div>
      </div>

      {modal && (
        <div className="formInline" ref={formRef}>
          <form className="studentModal formGuru" onSubmit={save}>
            <style>{`
.formGuru .formGrid label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
.formGuru input,.formGuru select{border:1.5px solid var(--border);background:var(--surface);border-radius:12px;padding:11px 13px;font-size:14.5px;color:var(--foreground);width:100%}
.formGuru input::placeholder{color:#b45309;opacity:.85;font-style:italic}
.formGuru input:placeholder-shown{border-style:dashed;border-color:#d97706;background:rgba(217,119,6,.07)}
.formGuru input:focus,.formGuru select:focus{outline:2px solid #15803d;outline-offset:1px;border-color:#15803d}
`}</style>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">FORM GURU</p>
                <h3>{editId ? "Edit Guru" : "Tambah Guru"}</h3>
              </div>
              <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>

            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px", marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700 }}>
                <span>Kelengkapan data</span><span>{DAFTAR_ISIAN.length - kosongIsian.length} dari {DAFTAR_ISIAN.length} terisi · {persenIsian}%</span>
              </div>
              <div style={{ height: 9, borderRadius: 99, background: "var(--border)", margin: "8px 0" }}>
                <div style={{ height: "100%", width: `${persenIsian}%`, borderRadius: 99, background: persenIsian === 100 ? "#15803d" : "#d97706" }} />
              </div>
              {kosongIsian.length ? (
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  Belum diisi: <b>{kosongIsian.map(([l]) => l).join(", ")}</b>. Kotak kosong bergaris putus-putus oranye di bawah ini.
                </p>
              ) : (
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>Semua isian sudah lengkap.</p>
              )}
            </div>
            <div className="formGrid">
              <label className="fullSpan">
                Nama Lengkap (tanpa gelar) *
                <input required value={form.nama_lengkap} onChange={(e) => setForm((f) => ({ ...f, nama_lengkap: e.target.value }))} />
              </label>
              {F("Gelar Depan", "gelar_depan")}
              {F("Gelar Belakang", "gelar_belakang")}
              {F("NIK", "nik")}
              {F("NIP", "nip")}
              {F("NUPTK / NPK", "nuptk")}
              {F("Peg ID", "peg_id")}
              <label>
                Jenis Kelamin
                <select value={form.jenis_kelamin} onChange={(e) => setForm((f) => ({ ...f, jenis_kelamin: e.target.value }))}>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </label>
              {F("Tempat Lahir", "tempat_lahir")}
              {F("Tanggal Lahir", "tanggal_lahir", "date")}
              {F("Agama", "agama")}
              {F("No. HP", "no_hp")}
              {F("Email", "email", "email")}
              {F("Alamat", "alamat", "text", true)}
              {F("Status Kepegawaian (PNS / PPPK / GTY / GTT ...)", "status_kepegawaian")}
              {F("Jabatan", "jabatan")}
              {F("Pendidikan Terakhir", "pendidikan_terakhir")}
              {F("Golongan / Pangkat", "golongan")}
              {F("Mata Pelajaran yang Diajarkan", "mata_pelajaran")}
              {F("Tugas Tambahan (wali kelas, kepala lab, ...)", "tugas_tambahan")}
              {F("TMT Mengajar", "tmt_mengajar", "date")}
              {F("NRG", "nrg")}
              {F("No. Sertifikat Pendidik", "no_sertifikat")}
              <label>
                Sertifikasi
                <select value={form.sertifikasi} onChange={(e) => setForm((f) => ({ ...f, sertifikasi: e.target.value }))}>
                  <option>Belum</option>
                  <option>Sudah</option>
                </select>
              </label>
              <label>
                Status
                <select value={form.aktif} onChange={(e) => setForm((f) => ({ ...f, aktif: e.target.value }))}>
                  <option value="true">Aktif</option>
                  <option value="false">Nonaktif</option>
                </select>
              </label>
              {F("Link foto (Google Drive, dibagikan ke \"siapa saja yang memiliki link\")", "foto_url", "text", true)}
            </div>

            <h4 style={{ margin: "18px 0 4px" }}>Dokumen Guru (link Google Drive)</h4>
            <p className="muted" style={{ marginTop: 0 }}>
              Upload file ke Google Drive, atur berbagi ke &quot;Siapa saja yang memiliki link&quot;, lalu tempel
              link-nya di sini. Nama file di Drive bebas; disarankan satu folder per guru, mis. 01_Ijazah.pdf.
            </p>
            <div className="formGrid">
              {JENIS_DOKUMEN.filter((j) => dokAktif(j.key)).map((j) => (
                <label key={j.key} className="fullSpan">
                  Link {j.label}
                  <input
                    type="text"
                    placeholder="https://drive.google.com/file/d/.../view"
                    value={(form.dokumen ?? {})[j.key] ?? ""}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dokumen: { ...(f.dokumen ?? {}), [j.key]: e.target.value } }))
                    }
                  />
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

      {msg && (
        <div className="notice">
          {msg}
          <button onClick={() => setMsg("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {fotoBesar && (
        <div role="dialog" aria-label={`Foto ${fotoBesar.nama}`} onClick={() => setFotoBesar(null)}
          style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(10,20,14,.82)", display: "grid", placeItems: "center", padding: 20, cursor: "zoom-out" }}>
          <figure style={{ margin: 0, textAlign: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fotoBesar.src} alt={fotoBesar.nama} referrerPolicy="no-referrer"
              style={{ maxWidth: "min(92vw, 520px)", maxHeight: "78vh", borderRadius: 18, objectFit: "contain" }} />
            <figcaption style={{ color: "#fff", marginTop: 12, fontWeight: 700 }}>{fotoBesar.nama}</figcaption>
            <figcaption style={{ color: "rgba(255,255,255,.75)", fontSize: 12.5 }}>Ketuk di mana saja untuk menutup</figcaption>
          </figure>
        </div>
      )}
      <div className="studentPanel">
        <div className="toolbar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, NIP, NUPTK, mapel..." />
          </div>
          <select className="selectInset" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Semua Status</option>
            {statusList.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {dokAktif("__ultah") && (
            <select className="selectInset" value={filterBulan} onChange={(e) => setFilterBulan(e.target.value)} aria-label="Filter ulang tahun" style={{ minWidth: 170 }}>
              <option value="">Ulang tahun: semua bulan</option>
              <option value="ini">Ulang tahun bulan ini</option>
              {NAMA_BULAN.map((b, i) => (
                <option key={b} value={i + 1}>{b}</option>
              ))}
            </select>
          )}
          <span className="muted">{shown.length} orang</span>
          <button className="secondary" onClick={() => setTampilAturDok((v) => !v)} aria-expanded={tampilAturDok}>
            <Settings2 size={16} /> Dokumen
          </button>
          <button className="iconBtn" onClick={load}>
            <RefreshCw size={17} />
          </button>
        </div>

        {tampilAturDok && (
          <div style={{ marginBottom: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>
              Jenis dokumen yang dipakai di form dan tabel Data Guru. Mematikan jenis tidak menghapus link yang
              sudah tersimpan.
            </p>
            {JENIS_DOKUMEN.map((j) => (
              <SaklarDok key={j.key} label={j.label} on={dokAktif(j.key)} onChange={(v) => ubahJenisAktif(j.key, v)} />
            ))}
            <SaklarDok label="Kolom tanggal lahir, filter ulang tahun & kartu dashboard" on={dokAktif("__ultah")} onChange={(v) => ubahJenisAktif("__ultah", v)} />
          </div>
        )}

        <div className="studentTable amSembunyiHP">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                {dokAktif("__ultah") && <th>Tanggal Lahir</th>}
                <th>NIP / NUPTK</th>
                <th>Jabatan</th>
                <th>Mata Pelajaran</th>
                <th>Status</th>
                <th>Dokumen</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shownPage.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="studentName">
                      <button type="button" className="avatar" title={r.foto_url ? "Lihat foto" : "Edit guru"} aria-label={r.foto_url ? `Lihat foto ${nm(r)}` : `Edit ${nm(r)}`}
                        onClick={() => (r.foto_url ? setFotoBesar({ src: fotoSrc(r.foto_url, 800), nama: nm(r) }) : openEdit(r))}
                        style={{ overflow: "hidden", cursor: "pointer", border: 0, padding: 0 }}>
                        {r.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" src={fotoSrc(r.foto_url, 80)} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <UserRound size={17} />
                        )}
                      </button>
                      <div>
                        <button type="button" onClick={() => openEdit(r)} title="Edit guru"
                          style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "#15803d", font: "inherit", textAlign: "left", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>
                          <b>{nm(r)}</b>
                        </button>
                        <small>{r.aktif === false ? "Nonaktif" : r.jenis_kelamin === "P" ? "Perempuan" : "Laki-laki"}</small>
                      </div>
                    </div>
                  </td>
                  {dokAktif("__ultah") && (<td>{tglBulan(r.tanggal_lahir)}{umurDari(r.tanggal_lahir) && (<><br /><small>{umurDari(r.tanggal_lahir)}</small></>)}</td>)}
                  <td>
                    {r.nip || "-"}
                    <br />
                    <small>{r.nuptk || "-"}</small>
                  </td>
                  <td>{r.jabatan || "-"}</td>
                  <td>{r.mata_pelajaran || "-"}</td>
                  <td>
                    <span className="statusPill">{r.status_kepegawaian || "-"}</span>
                  </td>
                  <td>
                    <div className="rowActions">
                      {JENIS_DOKUMEN.filter((j) => dokAktif(j.key) && (r.dokumen ?? {})[j.key]).map((j) => (
                        <a
                          key={j.key}
                          className="editBtn"
                          href={(r.dokumen ?? {})[j.key]}
                          target="_blank"
                          rel="noreferrer"
                          title={`${j.label} — ${nm(r)}`}
                          aria-label={`${j.label} ${nm(r)}`}
                          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
                        >
                          <FileText size={15} />
                        </a>
                      ))}
                      {!JENIS_DOKUMEN.some((j) => dokAktif(j.key) && (r.dokumen ?? {})[j.key]) && (
                        <span className="muted">-</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="rowActions">
                      <button className="editBtn" onClick={() => openEdit(r)} title="Edit">
                        <Pencil size={15} />
                      </button>
                      <button className="editBtn" onClick={() => hapus(r)} title="Hapus">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!shown.length && !busy && (
                <tr>
                  <td colSpan={7} className="emptyRow">
                    Belum ada data guru.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="amKartuList" aria-label="Daftar guru">
          {shownPage.map((r) => (
            <div className="amKartu" key={r.id}>
              <button type="button" className="avatar" title={r.foto_url ? "Lihat foto" : "Edit guru"}
                aria-label={r.foto_url ? `Lihat foto ${nm(r)}` : `Edit ${nm(r)}`}
                onClick={() => (r.foto_url ? setFotoBesar({ src: fotoSrc(r.foto_url, 800), nama: nm(r) }) : openEdit(r))}
                style={{ overflow: "hidden", cursor: "pointer", border: 0, padding: 0, flex: "none" }}>
                {r.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" src={fotoSrc(r.foto_url, 80)} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (<UserRound size={17} />)}
              </button>
              <div className="isi">
                <button type="button" onClick={() => openEdit(r)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "#15803d", font: "inherit", textAlign: "left", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>
                  <b>{nm(r)}</b>
                </button>
                <small>{r.jabatan || "-"} · {r.mata_pelajaran || "-"} <span className="statusMini">{r.status_kepegawaian || "-"}</span></small>
              </div>
              <div className="aksi">
                <button className="editBtn" onClick={() => openEdit(r)} title="Edit" aria-label={`Edit ${nm(r)}`}><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(r)} title="Hapus" aria-label={`Hapus ${nm(r)}`}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          {!shown.length && !busy && <p className="muted">Belum ada data guru.</p>}
        </div>
        <Halaman total={shown.length} halaman={halamanAman} setHalaman={setHalaman} menyegarkan={busy && rows.length > 0} />
      </div>

      {importOpen && <ImportGuru existing={rows} onClose={() => setImportOpen(false)} onDone={load} />}

    </section>
  );
}

type P = { rowNo: number; data: Record<string, any>; matchId: string | null; warns: string[] };

function ImportGuru({ existing, onClose, onDone }: { existing: any[]; onClose: () => void; onDone: () => void }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<P[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState("");

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const contoh = [
      "Ahmad Fauzi", "", "S.Pd.I", "3509010101800001", "198001012005011001", "1234567890123456", "L", "Jember",
      "01/01/1980", "Islam", "Jl. Contoh No. 1 Jember", "081234567890", "ahmad@contoh.com", "PNS", "Guru",
      "S1", "Matematika", "Wali Kelas 8A", "III/c", "01/07/2005", "Sudah", "Ya",
      "https://drive.google.com/file/d/xxxxxxxxxxxxxxxxxxxx/view",
      "https://drive.google.com/file/d/xxxxxxxxxxxxxxxxxxxx/view", "", "", "", "", "", "",
    ];
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADER, contoh]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Guru");
    XLSX.writeFile(wb, "template_import_guru.xlsx");
  }

  async function onFile(file: File) {
    setMsg("");
    setResult("");
    setRows([]);
    setFileName(file.name);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const nama = wb.SheetNames.find((n) => /guru|gtk|pegawai/i.test(n)) ?? wb.SheetNames[0];
      const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: "", raw: true });
      const t = bacaTabelGuru(aoa);
      if (!t) return setMsg('Judul kolom tidak ditemukan. Pastikan ada kolom "Nama Lengkap" dan kolom lain seperti NIP / Jabatan.');

      const colField: (string | null)[] = [];
      const used = new Set<string>();
      t.headers.forEach((h) => {
        let f = GURU_ALIAS[h] ?? null;
        if (f && used.has(f)) f = null;
        if (f) used.add(f);
        colField.push(f);
      });

      const byNip = new Map(existing.filter((e) => e.nip).map((e) => [String(e.nip).replace(/\s/g, ""), e.id]));
      const byNik = new Map(existing.filter((e) => e.nik).map((e) => [String(e.nik), e.id]));
      const byNuptk = new Map(existing.filter((e) => e.nuptk).map((e) => [String(e.nuptk), e.id]));
      const byNama = new Map(existing.map((e) => [String(e.nama_lengkap).toLowerCase().trim(), e.id]));

      const out: P[] = [];
      t.rows.forEach(({ rowNo, cells }) => {
        const rec: Record<string, any> = {};
        colField.forEach((f, j) => {
          if (f && rec[f] === undefined) rec[f] = cells[j];
        });
        if (txt(rec.nama_lengkap) === "") return;

        const warns: string[] = [];
        const data: Record<string, any> = {};
        GURU_TEXT.forEach((k) => (data[k] = txt(rec[k]) || null));
        data.nama_lengkap = txt(rec.nama_lengkap);

        let tgl = rec.tanggal_lahir;
        if (txt(rec.ttl)) {
          const t2 = pecahTTL(rec.ttl);
          if (!data.tempat_lahir) data.tempat_lahir = t2.tempat || null;
          if (txt(tgl) === "") tgl = t2.tanggal;
        }
        GURU_DATE.forEach((k) => {
          const d = toDate(k === "tanggal_lahir" ? tgl : rec[k]);
          if (d.bad) warns.push(`Format ${k.replace("_", " ")} tidak dikenali`);
          data[k] = d.value;
        });

        data.jenis_kelamin = toJK(rec.jenis_kelamin);
        if (txt(rec.jenis_kelamin) && !data.jenis_kelamin) warns.push("Jenis kelamin harus L/P");
        const akt = txt(rec.aktif).toLowerCase();
        data.aktif = akt === "" ? true : !["tidak", "nonaktif", "false", "0", "t"].includes(akt);

        const dokumen: Record<string, string> = {};
        t.headers.forEach((h, j) => {
          const jenis = DOKUMEN_ALIAS[h];
          const link = txt(cells[j]);
          if (jenis && link) dokumen[jenis] = link;
        });
        if (Object.keys(dokumen).length) data.dokumen = dokumen;

        const matchId =
          (data.nip && byNip.get(String(data.nip).replace(/\s/g, ""))) ||
          (data.nik && byNik.get(String(data.nik))) ||
          (data.nuptk && byNuptk.get(String(data.nuptk))) ||
          byNama.get(data.nama_lengkap.toLowerCase().trim()) ||
          null;
        out.push({ rowNo, data, matchId, warns });
      });
      if (!out.length) setMsg("Tidak ada data guru yang terbaca.");
      setRows(out);
    } catch (e: any) {
      setMsg("Gagal membaca file: " + (e?.message ?? "format tidak dikenali"));
    }
  }

  async function jalankan() {
    setBusy(true);
    setMsg("");
    const baru = rows.filter((r) => !r.matchId);
    const ubah = rows.filter((r) => r.matchId);
    let nIns = 0;
    let nUpd = 0;
    const errs: string[] = [];

    for (let i = 0; i < baru.length; i += 100) {
      const chunk = baru.slice(i, i + 100);
      const { error } = await db.from("gtk").insert(chunk.map((c) => ({ ...c.data, jenis_kelamin: c.data.jenis_kelamin ?? null })));
      if (error) errs.push(`Data baru ${i + 1}-${i + chunk.length}: ${error.message}`);
      else nIns += chunk.length;
    }
    for (let i = 0; i < ubah.length; i += 10) {
      const chunk = ubah.slice(i, i + 10);
      const res = await Promise.all(
        chunk.map((u) => {
          // sel kosong tidak menimpa data lama
          const payload: Record<string, any> = Object.fromEntries(
            Object.entries(u.data).filter(([, v]) => v !== null && v !== "")
          );
          if (payload.dokumen) {
            const lama = existing.find((e) => e.id === u.matchId);
            payload.dokumen = { ...(lama?.dokumen ?? {}), ...payload.dokumen };
          }
          return db.from("gtk").update(payload).eq("id", u.matchId!);
        })
      );
      res.forEach((r: any, j) => (r.error ? errs.push(`Baris ${chunk[j].rowNo}: ${r.error.message}`) : nUpd++));
    }
    setBusy(false);
    setResult(
      `Selesai. ${nIns} guru baru ditambahkan, ${nUpd} diperbarui.` +
        (errs.length
          ? ` ${errs.length} gagal: ${errs.slice(0, 3).join(" | ")}` +
            (errs.some((e) => /column/i.test(e)) ? ". Jalankan dulu supabase/guru_kelas.sql di Supabase." : "")
          : "")
    );
    if (nIns || nUpd) onDone();
  }

  const baruN = rows.filter((r) => !r.matchId).length;

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div>
            <p className="eyebrow">IMPORT EXCEL</p>
            <h3>Import Data Guru</h3>
          </div>
          <button className="iconBtn" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="muted">
          Judul kolom dikenali otomatis (Nama, NIP, NUPTK, NIK, Jabatan, Mata Pelajaran, Status, dst.). Guru dengan
          NIP / NIK / NUPTK / nama yang sama diperbarui, selebihnya ditambahkan. Sel kosong tidak menimpa data lama.
        </p>

        <div className="rowActions" style={{ margin: "10px 0" }}>
          <button className="secondary" onClick={unduhTemplate}>
            <Download size={16} />
            Unduh Template
          </button>
          <label className="secondary" style={{ cursor: "pointer" }}>
            <Upload size={16} /> Pilih File Excel
            <input type="file" accept=".xlsx,.xls,.xlsm,.csv" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
          {fileName && <span className="muted">{fileName}</span>}
        </div>

        {msg && <div className="notice">{msg}</div>}
        {result && <div className="notice">{result}</div>}

        {rows.length > 0 && (
          <>
            <p className="muted">
              {rows.length} baris terbaca: <b>{baruN}</b> baru, <b>{rows.length - baruN}</b> diperbarui.
            </p>
            <div className="studentTable" style={{ maxHeight: 280, overflow: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Baris</th>
                    <th>Nama</th>
                    <th>NIP</th>
                    <th>Jabatan</th>
                    <th>Mapel</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((r) => (
                    <tr key={r.rowNo}>
                      <td>{r.rowNo}</td>
                      <td>{r.data.nama_lengkap}</td>
                      <td>{r.data.nip || "-"}</td>
                      <td>{r.data.jabatan || "-"}</td>
                      <td>{r.data.mata_pelajaran || "-"}</td>
                      <td>
                        <span className="statusPill">{r.matchId ? "Perbarui" : "Baru"}</span>
                        {r.warns.length > 0 && <small> ⚠ {r.warns.join(", ")}</small>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && <p className="muted">Menampilkan 50 dari {rows.length} baris.</p>}
          </>
        )}

        <div className="actions">
          <button className="secondary" onClick={onClose}>
            Tutup
          </button>
          <button className="primary" disabled={busy || !rows.length || !!result} onClick={jalankan}>
            <Upload size={16} />
            {busy ? "Mengimpor..." : `Impor ${rows.length} Guru`}
          </button>
        </div>
      </div>
    </div>
  );
}
