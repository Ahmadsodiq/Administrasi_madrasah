"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Plus, Pencil, UserRound, X, Save, RefreshCw, Upload, Award, Trash2 } from "lucide-react";
import { Button } from "./arc/button/button";
import { Dialog, DialogClose, DialogContent } from "./arc/dialog/dialog";
import PrestasiPenyakit from "./PrestasiPenyakit";
import { supabase } from "../lib/supabase";
import { catat } from "../lib/log";
import ImportSiswa from "./ImportSiswa";
import { fotoSrc } from "../lib/foto";
import { umurDari } from "../lib/umur";
import { ORTU_TEXT, SISWA_DATE, SISWA_INT, SISWA_TEXT } from "../lib/siswaLengkap";
import Halaman, { PER_HALAMAN } from "./Halaman";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };

// Tingkat (rombel) dari nama kelas: "7A", "VII B", "Kelas 8C", "IX-1" dan sejenisnya.
function tingkatDari(nama?: string | null): string {
  const t = (nama || "").toUpperCase();
  const m = t.match(/(?:^|[^0-9A-Z])(VIII|VII|IX|7|8|9)(?![0-9])/) || t.match(/^(VIII|VII|IX|7|8|9)/);
  if (!m) return "";
  return ({ VII: "7", VIII: "8", IX: "9" } as Record<string, string>)[m[1]] || m[1];
}
const TINGKAT = ["7", "8", "9"];

// "Jember, 7 Februari 2012" dari tempat_lahir + tanggal_lahir (YYYY-MM-DD).
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
function ttl(tempat?: string | null, tanggal?: string | null): string {
  const t = (tempat || "").trim();
  const m = (tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const tgl = m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : "";
  if (t && tgl) return `${t}, ${tgl}`;
  return t || tgl || "-";
}

type Student = {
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
  muqim: boolean | null;
  kelas_id: string | null;
  kelas: { nama_kelas: string } | null;
};

const emptyStudent = {
  nis: "",
  nisn: "",
  nama_lengkap: "",
  jenis_kelamin: "L",
  tempat_lahir: "",
  tanggal_lahir: "",
  agama: "",
  no_hp: "",
  alamat: "",
  status_siswa: "Aktif",
  muqim: "true",
  kelas_id: "",
  nism: "",
  anak_ke: "",
  jumlah_saudara: "",
  status_dalam_keluarga: "",
  sekolah_asal: "",
  alamat_sekolah_asal: "",
  tanggal_masuk: "",
  tahun_ijazah_sd: "",
  nomor_ijazah_sd: "",
  tanggal_keluar: "",
  alasan_keluar: "",
  melanjutkan_ke: "",
  foto_url: "",
  nama_ayah: "",
  pekerjaan_ayah: "",
  pendidikan_ayah: "",
  nama_ibu: "",
  pekerjaan_ibu: "",
  pendidikan_ibu: "",
  nama_wali: "",
  hubungan_wali: "",
  pekerjaan_wali: "",
  no_hp_wali: "",
  alamat_wali: "",
  alamat_orang_tua: "",
};

export default function DataSiswa() {
  const [rows, setRows] = useState<Student[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [q, setQ] = useState("");
  const [fotoBesar, setFotoBesar] = useState<{ src: string; nama: string } | null>(null);
  const [filterKelas, setFilterKelas] = useState("");
  const [filterMuqim, setFilterMuqim] = useState("");
  const [tingkat, setTingkat] = useState("");
  const [modal, setModal] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [ppSiswa, setPpSiswa] = useState<Student | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>(emptyStudent);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [foto, setFoto] = useState<Record<string, string>>({});
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [hapusIds, setHapusIds] = useState<string[] | null>(null);
  const [menghapus, setMenghapus] = useState(false);
  const [halaman, setHalaman] = useState(0);

  async function load() {
    // Data terakhir tampil dulu sambil diperbarui (sinyal lemah).
    try {
      const c = JSON.parse(localStorage.getItem("am-siswa-cache") ?? "null");
      if (c?.rows?.length) { setRows(c.rows); setKelas(c.kelas ?? []); }
    } catch {}
    setBusy(true);

    const [{ data: siswaData, error }, { data: kelasData }] = await Promise.all([
      db
        .from("siswa")
        .select(
          "id,nis,nisn,nama_lengkap,jenis_kelamin,tempat_lahir,tanggal_lahir,agama,no_hp,alamat,status_siswa,muqim,kelas_id,kelas(nama_kelas)"
        )
        .order("nama_lengkap"),
      db.from("kelas").select("id,nama_kelas").eq("aktif", true).order("nama_kelas"),
    ]);

    setBusy(false);

    if (error) {
      setMsg(error.message);
      return;
    }

    const normalized = (siswaData ?? []).map((s: any) => ({
      ...s,
      kelas: Array.isArray(s.kelas) ? s.kelas[0] ?? null : s.kelas ?? null,
    })) as Student[];

    setRows(normalized);
    setKelas((kelasData ?? []) as Kelas[]);
    try { localStorage.setItem("am-siswa-cache", JSON.stringify({ rows: normalized, kelas: kelasData ?? [] })); } catch {}

    // foto dimuat terpisah agar daftar tetap tampil walau kolom foto_url belum ada
    const f: any = await db.from("siswa").select("id,foto_url").not("foto_url", "is", null);
    if (!f.error) {
      const m: Record<string, string> = {};
      (f.data ?? []).forEach((r: any) => r.foto_url && (m[r.id] = r.foto_url));
      setFoto(m);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    return rows.filter((s) => {
      const keyword = (s.nama_lengkap + " " + (s.nis || "") + " " + (s.nisn || "")).toLowerCase();
      const matchSearch = keyword.includes(q.toLowerCase());
      const matchKelas = !filterKelas || s.kelas_id === filterKelas;
      const matchTingkat = !tingkat || tingkatDari(s.kelas?.nama_kelas) === tingkat;
      const matchMuqim = !filterMuqim || (filterMuqim === "muqim" ? s.muqim !== false : s.muqim === false);
      return matchSearch && matchKelas && matchTingkat && matchMuqim;
    });
  }, [rows, q, filterKelas, tingkat, filterMuqim]);

  const jumlahTingkat = useMemo(() => {
    const m: Record<string, number> = { "": rows.length };
    rows.forEach((s) => {
      const t = tingkatDari(s.kelas?.nama_kelas);
      if (t) m[t] = (m[t] || 0) + 1;
    });
    return m;
  }, [rows]);

  useEffect(() => { setHalaman(0); }, [q, filterKelas, tingkat, filterMuqim]);
  const halamanAman = Math.min(halaman, Math.max(0, Math.ceil(shown.length / PER_HALAMAN) - 1));
  const shownPage = shown.slice(halamanAman * PER_HALAMAN, (halamanAman + 1) * PER_HALAMAN);

  const kelasTampil = useMemo(() => (tingkat ? kelas.filter((k) => tingkatDari(k.nama_kelas) === tingkat) : kelas), [kelas, tingkat]);

  function pilihTingkat(t: string) {
    setTingkat(t);
    setFilterKelas("");
  }

  function openNew() {
    setEditId(null);
    setForm(emptyStudent);
    setModal(true);
  }

  async function openEdit(student: Student) {
    setEditId(student.id);
    const base: any = {
      ...emptyStudent,
      nis: student.nis || "",
      nisn: student.nisn || "",
      nama_lengkap: student.nama_lengkap || "",
      jenis_kelamin: student.jenis_kelamin || "L",
      tempat_lahir: student.tempat_lahir || "",
      tanggal_lahir: student.tanggal_lahir || "",
      agama: student.agama || "",
      no_hp: student.no_hp || "",
      alamat: student.alamat || "",
      status_siswa: student.status_siswa || "Aktif",
      muqim: student.muqim === false ? "false" : "true",
      kelas_id: student.kelas_id || "",
    };
    setForm(base);
    setModal(true);

    // data lengkap (kolom tambahan + orang tua/wali), tidak fatal bila gagal
    const [s2, o2]: any[] = await Promise.all([
      db.from("siswa").select("*").eq("id", student.id).maybeSingle(),
      db.from("orang_tua_wali").select("*").eq("siswa_id", student.id).maybeSingle(),
    ]);
    setForm((f: any) => {
      const n = { ...f };
      [...SISWA_TEXT, ...SISWA_INT, ...SISWA_DATE].forEach((k) => {
        if (s2.data?.[k] != null) n[k] = s2.data[k];
      });
      ORTU_TEXT.forEach((k) => {
        if (o2.data?.[k] != null) n[k] = o2.data[k];
      });
      return n;
    });
  }

  function togglePilih(id: string) {
    setPilih((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  async function hapusSiswa(ids: string[]) {
    setMenghapus(true);
    // Data orang tua ikut dihapus lebih dulu agar tidak menghalangi penghapusan.
    await db.from("orang_tua_wali").delete().in("siswa_id", ids);
    const { error } = await db.from("siswa").delete().in("id", ids);
    setMenghapus(false);
    setHapusIds(null);
    if (error) {
      setMsg(
        /foreign key|violates/i.test(error.message)
          ? "Siswa masih punya data terkait (absensi, pelanggaran, layanan BK, atau surat). Hapus data tersebut dulu, atau ubah status siswa menjadi nonaktif."
          : "Gagal menghapus: " + error.message,
      );
      return;
    }
    setPilih(new Set());
    setMsg(ids.length > 1 ? `${ids.length} siswa berhasil dihapus.` : "Siswa berhasil dihapus.");
    load();
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg("");

    const siswaPayload: any = {};
    [...SISWA_TEXT, ...SISWA_DATE].forEach((k) => (siswaPayload[k] = form[k] === "" ? null : form[k]));
    SISWA_INT.forEach((k) => (siswaPayload[k] = form[k] === "" || form[k] == null ? null : Number(form[k])));
    siswaPayload.jenis_kelamin = form.jenis_kelamin;
    siswaPayload.status_siswa = form.status_siswa;
    siswaPayload.muqim = form.muqim !== "false";
    siswaPayload.kelas_id = form.kelas_id || null;

    const ortuPayload: any = {};
    ORTU_TEXT.forEach((k) => (ortuPayload[k] = form[k] === "" ? null : form[k]));

    let result: any;
    if (editId) {
      result = await db.from("siswa").update(siswaPayload).eq("id", editId);
      if (!result.error) result = await db.from("orang_tua_wali").upsert({ siswa_id: editId, ...ortuPayload }, { onConflict: "siswa_id" });
    } else {
      result = await db.from("siswa").insert(siswaPayload).select("id").single();
      if (!result.error)
        result = await db.from("orang_tua_wali").upsert({ siswa_id: result.data.id, ...ortuPayload }, { onConflict: "siswa_id" });
    }

    setBusy(false);

    if (result.error) {
      setMsg(result.error.message);
      return;
    }

    setModal(false);
    catat("Data siswa", editId ? "Ubah data siswa" : "Tambah siswa", String(form.nama_lengkap ?? ""));
    setMsg(editId ? "Data siswa berhasil diperbarui." : "Data siswa berhasil ditambahkan.");
    load();
  }

  return (
    <section className="studentsPage siswaGeser">
      <div className="titleRow">
        <div>
          <p className="eyebrow">KESISWAAN</p>
          <h2>Data Siswa</h2>
          <p className="muted">Kelola data induk siswa yang terhubung ke Supabase.</p>
        </div>
        <div className="rowActions">
          <button className="secondary" onClick={() => setImportOpen(true)}>
            <Upload size={18} />
            Import Excel
          </button>
          <button className="primary" onClick={openNew}>
            <Plus size={18} />
            Tambah Siswa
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
        <div className="rombelFilter" role="group" aria-label="Filter rombongan belajar">
          {["", ...TINGKAT].map((t) => (
            <button
              key={t || "semua"}
              type="button"
              className={tingkat === t ? "rombel on" : "rombel"}
              aria-pressed={tingkat === t}
              onClick={() => pilihTingkat(t)}
            >
              {t ? `Kelas ${t}` : "Semua"}
              <span>{jumlahTingkat[t] || 0}</span>
            </button>
          ))}
        </div>
        <div className="toolbar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari siswa..." />
          </div>

          <select className="selectInset" value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)}>
            <option value="">Semua Kelas</option>
            {kelasTampil.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>

          <select className="selectInset" value={filterMuqim} onChange={(e) => setFilterMuqim(e.target.value)} aria-label="Saring Muqim">
            <option value="">Muqim & Non Muqim</option>
            <option value="muqim">Muqim</option>
            <option value="non">Non Muqim</option>
          </select>

          <button className="iconBtn" onClick={load}>
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="amStatistik" style={{ display: "flex", flexWrap: "wrap", gap: 10, margin: "12px 0 4px" }} aria-label="Jumlah putra dan putri">
          <span className="sumChip">
            Total <b>{shown.length}</b>
          </span>
          <span className="sumChip">
            Putra (L) <b>{shown.filter((x) => String(x.jenis_kelamin ?? "").trim().toUpperCase().startsWith("L")).length}</b>
          </span>
          <span className="sumChip">
            Putri (P) <b>{shown.filter((x) => String(x.jenis_kelamin ?? "").trim().toUpperCase().startsWith("P")).length}</b>
          </span>
          <span className="sumChip">
            Non Muqim <b>{shown.filter((x) => x.muqim === false).length}</b>
          </span>
        </div>

        {pilih.size > 0 && (
          <div className="bulkBar" role="status">
            <span>{pilih.size} siswa dipilih</span>
            <div className="rowActions">
              <Button variant="secondary" size="sm" onClick={() => setPilih(new Set())}>
                Batal pilih
              </Button>
              <Button variant="danger" size="sm" onClick={() => setHapusIds(Array.from(pilih))}>
                <Trash2 size={15} aria-hidden="true" />
                Hapus terpilih
              </Button>
            </div>
          </div>
        )}
        <div className="studentTable amSembunyiHP">
          <table>
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input
                    type="checkbox"
                    aria-label="Pilih semua siswa yang tampil"
                    checked={shown.length > 0 && shown.every((x) => pilih.has(x.id))}
                    onChange={(e) => setPilih(e.target.checked ? new Set(shown.map((x) => x.id)) : new Set())}
                  />
                </th>
                <th style={{ width: 44 }}>No</th>
                <th>Siswa</th>
                <th>NIS</th>
                <th>NISN</th>
                <th>Tempat, Tanggal Lahir</th>
                <th>Kelas</th>
                <th>JK</th>
                <th>Status</th>
                <th>Muqim</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shownPage.map((s, i) => (
                <tr key={s.id} className={pilih.has(s.id) ? "picked" : undefined}>
                  <td>
                    <input type="checkbox" aria-label={`Pilih ${s.nama_lengkap}`} checked={pilih.has(s.id)} onChange={() => togglePilih(s.id)} />
                  </td>
                  <td>{halamanAman * PER_HALAMAN + i + 1}</td>
                  <td>
                    <div className="studentName">
                      <button type="button" className="avatar" title={foto[s.id] ? "Lihat foto" : "Edit siswa"} aria-label={foto[s.id] ? `Lihat foto ${s.nama_lengkap}` : `Edit ${s.nama_lengkap}`}
                        onClick={() => (foto[s.id] ? setFotoBesar({ src: fotoSrc(foto[s.id], 800), nama: s.nama_lengkap }) : openEdit(s))}
                        style={{ overflow: "hidden", cursor: "pointer", border: 0, padding: 0 }}>
                        {foto[s.id] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" src={fotoSrc(foto[s.id], 80)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} referrerPolicy="no-referrer" />
                        ) : (
                          <UserRound size={17} />
                        )}
                      </button>
                      <div>
                        <button type="button" onClick={() => openEdit(s)} title="Edit siswa"
                          style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "#15803d", font: "inherit", textAlign: "left", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>
                          <b>{s.nama_lengkap}</b>
                        </button>
                      </div>
                    </div>
                  </td>
                  <td>{s.nis || "-"}</td>
                  <td>{s.nisn || "-"}</td>
                  <td>{ttl(s.tempat_lahir, s.tanggal_lahir)}{umurDari(s.tanggal_lahir) && (<><br /><small>{umurDari(s.tanggal_lahir)}</small></>)}</td>
                  <td>{s.kelas?.nama_kelas || "Belum diatur"}</td>
                  <td>{s.jenis_kelamin || "-"}</td>
                  <td>
                    <span className="statusPill">{s.status_siswa}</span>
                  </td>
                  <td><span className={s.muqim === false ? "statusPill nonMuqim" : "statusPill"}>{s.muqim === false ? "Non Muqim" : "Muqim"}</span></td>
                  <td>
                    <div className="rowActions">
                      <button className="editBtn" onClick={() => openEdit(s)} title="Edit">
                        <Pencil size={15} />
                      </button>
                      <button className="editBtn" onClick={() => setPpSiswa(s)} title="Prestasi & riwayat penyakit">
                        <Award size={15} />
                      </button>
                      <button className="editBtn dangerBtn" onClick={() => setHapusIds([s.id])} title="Hapus siswa" aria-label={`Hapus ${s.nama_lengkap}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!shown.length && !busy && (
                <tr>
                  <td colSpan={9} className="emptyRow">
                    Belum ada data siswa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="amKartuList" aria-label="Daftar siswa">
          {shownPage.map((s) => (
            <div className="amKartu" key={s.id}>
              <button type="button" className="avatar" title={foto[s.id] ? "Lihat foto" : "Edit siswa"}
                aria-label={foto[s.id] ? `Lihat foto ${s.nama_lengkap}` : `Edit ${s.nama_lengkap}`}
                onClick={() => (foto[s.id] ? setFotoBesar({ src: fotoSrc(foto[s.id], 800), nama: s.nama_lengkap }) : openEdit(s))}
                style={{ overflow: "hidden", cursor: "pointer", border: 0, padding: 0, flex: "none" }}>
                {foto[s.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" src={fotoSrc(foto[s.id], 80)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} referrerPolicy="no-referrer" />
                ) : (<UserRound size={17} />)}
              </button>
              <div className="isi">
                <button type="button" onClick={() => openEdit(s)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "#15803d", font: "inherit", textAlign: "left", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>
                  <b>{s.nama_lengkap}</b>
                </button>
                <small>{s.kelas?.nama_kelas || "Belum diatur"} · NIS {s.nis || "-"} <span className="statusMini">{s.status_siswa}</span></small>
                <small className="ttlKartu">{ttl(s.tempat_lahir, s.tanggal_lahir)}{umurDari(s.tanggal_lahir) ? ` · ${umurDari(s.tanggal_lahir)}` : ""}</small>
              </div>
              <div className="aksi">
                <button className="editBtn" onClick={() => openEdit(s)} title="Edit" aria-label={`Edit ${s.nama_lengkap}`}><Pencil size={15} /></button>
                <button className="editBtn dangerBtn" onClick={() => setHapusIds([s.id])} title="Hapus siswa" aria-label={`Hapus ${s.nama_lengkap}`}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          {!shown.length && !busy && <p className="muted">Belum ada data siswa.</p>}
        </div>
        <Halaman total={shown.length} halaman={halamanAman} setHalaman={setHalaman} menyegarkan={busy && rows.length > 0} />
      </div>

      {ppSiswa && <PrestasiPenyakit siswaId={ppSiswa.id} nama={ppSiswa.nama_lengkap} onClose={() => setPpSiswa(null)} />}

      {importOpen && (
        <ImportSiswa
          kelas={kelas}
          existing={rows.map((r) => ({ id: r.id, nis: r.nis, nisn: r.nisn }))}
          onClose={() => setImportOpen(false)}
          onDone={load}
        />
      )}

      {modal && (
        <div className="modalShade" onMouseDown={() => setModal(false)}>
          <form className="studentModal" onSubmit={save} onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">FORM SISWA</p>
                <h3>{editId ? "Edit Siswa" : "Tambah Siswa"}</h3>
              </div>
              <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>

            <div className="formGrid">
              <Field label="Nama Lengkap *" name="nama_lengkap" form={form} setForm={setForm} required />
              <Field label="NISN" name="nisn" form={form} setForm={setForm} />
              <Field label="NIS" name="nis" form={form} setForm={setForm} />
              <Field label="Tempat Lahir" name="tempat_lahir" form={form} setForm={setForm} />
              <Field label="Tanggal Lahir" name="tanggal_lahir" type="date" form={form} setForm={setForm} />
              <Field label="Agama" name="agama" form={form} setForm={setForm} />
              <Field label="No. HP" name="no_hp" form={form} setForm={setForm} />
              <Field label="Alamat" name="alamat" form={form} setForm={setForm} />

              <label>
                Jenis Kelamin
                <select
                  value={form.jenis_kelamin}
                  onChange={(e) => setForm((f: any) => ({ ...f, jenis_kelamin: e.target.value }))}
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </label>

              <label>
                Kelas
                <select
                  value={form.kelas_id}
                  onChange={(e) => setForm((f: any) => ({ ...f, kelas_id: e.target.value }))}
                >
                  <option value="">Belum diatur</option>
                  {kelas.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Status
                <select
                  value={form.status_siswa}
                  onChange={(e) => setForm((f: any) => ({ ...f, status_siswa: e.target.value }))}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Lulus">Lulus</option>
                  <option value="Pindah">Pindah</option>
                  <option value="Keluar">Keluar</option>
                </select>
              </label>

              <label>
                Muqim
                <select value={form.muqim} onChange={(e) => setForm((f: any) => ({ ...f, muqim: e.target.value }))}>
                  <option value="true">Muqim</option>
                  <option value="false">Non Muqim</option>
                </select>
              </label>

              <Field label="NISM" name="nism" form={form} setForm={setForm} />
              <Field label="Anak Ke-" name="anak_ke" type="number" form={form} setForm={setForm} />
              <Field label="Jumlah Saudara" name="jumlah_saudara" type="number" form={form} setForm={setForm} />
              <Field label="Status dalam Keluarga" name="status_dalam_keluarga" form={form} setForm={setForm} />
            </div>

            <h4 className="subTitle">Asal Sekolah &amp; Ijazah SD/MI</h4>
            <div className="formGrid">
              <Field label="Asal Sekolah (SD/MI)" name="sekolah_asal" form={form} setForm={setForm} />
              <Field label="Alamat Sekolah Asal" name="alamat_sekolah_asal" form={form} setForm={setForm} />
              <Field label="Tanggal Masuk" name="tanggal_masuk" type="date" form={form} setForm={setForm} />
              <Field label="Tahun Ijazah" name="tahun_ijazah_sd" form={form} setForm={setForm} />
              <Field label="No. Ijazah" name="nomor_ijazah_sd" form={form} setForm={setForm} />
            </div>

            <h4 className="subTitle">Orang Tua / Wali</h4>
            <div className="formGrid">
              <Field label="Nama Ayah" name="nama_ayah" form={form} setForm={setForm} />
              <Field label="Nama Ibu" name="nama_ibu" form={form} setForm={setForm} />
              <Field label="Pekerjaan Ayah" name="pekerjaan_ayah" form={form} setForm={setForm} />
              <Field label="Pekerjaan Ibu" name="pekerjaan_ibu" form={form} setForm={setForm} />
              <Field label="Pendidikan Ayah" name="pendidikan_ayah" form={form} setForm={setForm} />
              <Field label="Pendidikan Ibu" name="pendidikan_ibu" form={form} setForm={setForm} />
              <Field label="Alamat Orang Tua (kosong = sama dengan alamat siswa)" name="alamat_orang_tua" form={form} setForm={setForm} />
              <Field label="Nama Wali" name="nama_wali" form={form} setForm={setForm} />
              <Field label="Status Wali" name="hubungan_wali" form={form} setForm={setForm} />
              <Field label="Pekerjaan Wali" name="pekerjaan_wali" form={form} setForm={setForm} />
              <Field label="Alamat Wali" name="alamat_wali" form={form} setForm={setForm} />
              <Field label="No. HP Wali" name="no_hp_wali" form={form} setForm={setForm} />
            </div>

            <h4 className="subTitle">Lulus / Keluar</h4>
            <div className="formGrid">
              <Field label="Tanggal Lulus / Keluar" name="tanggal_keluar" type="date" form={form} setForm={setForm} />
              <Field label="Alasan Keluar" name="alasan_keluar" form={form} setForm={setForm} />
              <Field label="Melanjutkan ke" name="melanjutkan_ke" form={form} setForm={setForm} />
            </div>

            <h4 className="subTitle">Foto Siswa</h4>
            <div className="formGrid">
              <label className="fullSpan">
                Link foto (Google Drive: Bagikan → &quot;Siapa saja yang memiliki link&quot; → salin link)
                <input
                  value={form.foto_url ?? ""}
                  onChange={(e) => setForm((f: any) => ({ ...f, foto_url: e.target.value }))}
                  placeholder="https://drive.google.com/file/d/.../view"
                />
              </label>
              {form.foto_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={fotoSrc(form.foto_url, 200)}
                  alt="Foto siswa"
                  referrerPolicy="no-referrer"
                  style={{ width: 90, height: 120, objectFit: "cover", border: "1px solid #ccc", borderRadius: 6 }}
                />
              )}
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

      <Dialog open={!!hapusIds} onOpenChange={(o) => !o && !menghapus && setHapusIds(null)}>
        <DialogContent
          title={hapusIds && hapusIds.length > 1 ? `Hapus ${hapusIds.length} siswa?` : "Hapus siswa ini?"}
          description="Data siswa beserta data orang tua akan dihapus permanen dan tidak bisa dikembalikan."
        >
          <div className="actions" style={{ marginTop: 0 }}>
            <DialogClose asChild>
              <Button variant="secondary" disabled={menghapus}>
                Batal
              </Button>
            </DialogClose>
            <Button variant="danger" loading={menghapus} onClick={() => hapusIds && hapusSiswa(hapusIds)}>
              Hapus data
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Field({
  label,
  name,
  form,
  setForm,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  form: any;
  setForm: React.Dispatch<React.SetStateAction<any>>;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        required={required}
        value={form[name] ?? ""}
        onChange={(e) => setForm((f: any) => ({ ...f, [name]: e.target.value }))}
      />
    </label>
  );
}
