"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Pencil, Trash2, X, Save, RefreshCw, Printer, ExternalLink } from "lucide-react";
import DriveButton from "./DriveButton";
import StempelButton from "./StempelButton";
import Combobox from "./Combobox";
import { supabase } from "../lib/supabase";
import { catat } from "../lib/log";
import { KODE_MADRASAH } from "../lib/identitas";
import { formatNomor, FORMAT_DEFAULT } from "../lib/nomorSurat";
import { cetakSurat } from "../lib/cetak";
import QrButton from "./QrButton";
import QrToggle from "./QrToggle";
import { qrSurat } from "../lib/qrData";
import type { Template, SiswaInfo } from "../lib/templateSurat";

const db = supabase();

const today = () => new Date().toLocaleDateString("sv-SE");
const fmt = (v: any) =>
  v ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-";

type SiswaOpt = SiswaInfo & { id: string };

export default function SuratTemplate({ template }: { template: Template }) {
  const [rows, setRows] = useState<any[]>([]);
  const [siswa, setSiswa] = useState<SiswaOpt[]>([]);
  const [guru, setGuru] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (modal) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [modal]);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [autoNomor, setAutoNomor] = useState("");

  async function load() {
    setBusy(true);
    const res: any = await db
      .from("surat")
      .select("*, siswa(nama_lengkap)")
      .eq("jenis_surat", template.key)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false });
    setBusy(false);
    if (res.error) {
      setMsg(res.error.message);
      return;
    }
    setRows(res.data ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.key]);

  useEffect(() => {
    if (!template.needGuru) return;
    db.from("gtk")
      .select("id,nama_lengkap,gelar_depan,gelar_belakang,nip,nuptk,jabatan")
      .order("nama_lengkap")
      .then((res: any) => setGuru(res.data ?? []));
  }, [template.needGuru]);

  function pilihGuru(id: string) {
    const g = guru.find((x) => x.id === id);
    setForm((p) => ({
      ...p,
      guru_id: id,
      ...(g
        ? {
            nama_petugas: [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? `, ${g.gelar_belakang}` : ""),
            nip: g.nip || g.nuptk || "",
            jabatan: g.jabatan || p.jabatan || "",
          }
        : {}),
    }));
  }

  useEffect(() => {
    if (!template.needSiswa) return;
    db.from("siswa")
      .select("id,nama_lengkap,nis,nisn,tempat_lahir,tanggal_lahir,alamat,kelas(nama_kelas)")
      .order("nama_lengkap")
      .then(async (res: any) => {
        // data orang tua/wali dari Data Siswa (tidak fatal bila gagal)
        const ortu: Record<string, { nama: string; kerja: string }> = {};
        try {
          for (let dari = 0; ; dari += 1000) {
            const o: any = await db.from("orang_tua_wali").select("*").range(dari, dari + 999);
            if (o.error) break;
            (o.data ?? []).forEach((r: any) => {
              const nama = r.nama_ayah || r.nama_ibu || r.nama_wali || "";
              const kerja = r.nama_ayah ? r.pekerjaan_ayah : r.nama_ibu ? r.pekerjaan_ibu : r.pekerjaan_wali;
              ortu[r.siswa_id] = { nama, kerja: kerja || "" };
            });
            if ((o.data ?? []).length < 1000) break;
          }
        } catch {}
        setSiswa(
          (res.data ?? []).map((s: any) => ({
            ...s,
            kelas: Array.isArray(s.kelas) ? s.kelas[0]?.nama_kelas ?? null : s.kelas?.nama_kelas ?? null,
            nama_ortu: ortu[s.id]?.nama || null,
            pekerjaan_ortu: ortu[s.id]?.kerja || null,
          }))
        );
      });
  }, [template.needSiswa]);

  // SP otomatis: panggilan ke-N untuk siswa yang sama = jumlah surat sebelumnya + 1.
  const spBerikut = (siswaId: string, kecuali?: string | null) =>
    rows.filter((r) => r.siswa_id === siswaId && r.id !== kecuali).length + 1;

  useEffect(() => {
    if (!template.sp || editId || !modal || !form.siswa_id) return;
    setForm((p) => ({ ...p, sp_ke: String(spBerikut(form.siswa_id)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.siswa_id, modal, editId, rows]);

  const sel = useMemo(() => siswa.find((s) => s.id === form.siswa_id) ?? null, [siswa, form.siswa_id]);
  const preview = useMemo(() => template.body(form, sel), [template, form, sel]);

  // Kode klasifikasi untuk jenis surat ini (dari menu Nomor & Klasifikasi).
  async function kodeKlasifikasi() {
    const { data } = await db.from("klasifikasi_surat").select("kode").eq("template_key", template.key).limit(1);
    return (data as any)?.[0]?.kode ?? template.kode;
  }

  // Hanya MELIHAT nomor berikutnya; nomor baru dipakai saat surat disimpan.
  async function nextNomor(tanggal: string) {
    const kls = await kodeKlasifikasi();
    const rpc: any = await db.rpc("ambil_nomor_surat", { p_klasifikasi: kls, p_tanggal: tanggal, p_pakai: false, p_kategori: template.kategori === "BK" ? "BK" : "Umum" });
    if (!rpc.error && rpc.data) return rpc.data as string;

    // Cadangan bila SQL penomoran belum dijalankan.
    const d = new Date(tanggal);
    const y = d.getFullYear();
    const { count } = await db
      .from("surat")
      .select("*", { count: "exact", head: true })
      .eq("jenis", "Surat Keluar")
      .gte("tanggal", `${y}-01-01`)
      .lte("tanggal", `${y}-12-31`);
    return formatNomor(
      { kode_madrasah: KODE_MADRASAH, format_nomor: FORMAT_DEFAULT, digit: 3, urut_per: "semua", reset_tahunan: true },
      (count ?? 0) + 1,
      kls,
      d
    );
  }

  async function openNew() {
    const f: Record<string, string> = {
      siswa_id: "",
      guru_id: "",
      tanggal: today(),
      nomor_surat: "",
      drive_url: "",
      status: "Draft",
    };
    template.fields.forEach((x) => {
      f[x.name] = x.default ?? "";
    });
    setEditId(null);
    setForm(f);
    setModal(true);
    const nomor = await nextNomor(f.tanggal);
    setAutoNomor(nomor);
    setForm((p) => ({ ...p, nomor_surat: p.nomor_surat || nomor }));
  }

  function openEdit(r: any) {
    const f: Record<string, string> = {
      siswa_id: r.siswa_id ?? "",
      guru_id: r.guru_id ?? "",
      tanggal: r.tanggal ?? today(),
      nomor_surat: r.nomor_surat ?? "",
      drive_url: r.drive_url ?? "",
      status: r.status ?? "Draft",
    };
    template.fields.forEach((x) => {
      f[x.name] = (r.data?.[x.name] ?? x.default ?? "") as string;
    });
    setEditId(r.id);
    setForm(f);
    setModal(true);
  }

  const setField = (name: string, value: string) => setForm((p) => ({ ...p, [name]: value }));

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg("");

    const data: Record<string, string> = {};
    template.fields.forEach((f) => {
      data[f.name] = form[f.name] ?? "";
    });

    // Surat baru dengan nomor otomatis: ambil nomor resmi sekarang (atomik, tidak bisa dobel).
    let nomorFinal = form.nomor_surat;
    if (!editId && autoNomor && form.nomor_surat === autoNomor) {
      const kls = await kodeKlasifikasi();
      const rpc: any = await db.rpc("ambil_nomor_surat", { p_klasifikasi: kls, p_tanggal: form.tanggal, p_pakai: true, p_kategori: template.kategori === "BK" ? "BK" : "Umum" });
      if (!rpc.error && rpc.data) nomorFinal = rpc.data as string;
    }

    const payload = {
      jenis: "Surat Keluar",
      kategori: template.kategori,
      jenis_surat: template.key,
      nomor_surat: nomorFinal || null,
      tanggal: form.tanggal,
      pihak: template.pihak?.(form, sel) || null,
      perihal: template.sp && form.sp_ke ? `${template.perihal} (SP ${form.sp_ke})` : template.perihal,
      isi: preview,
      data,
      siswa_id: template.needSiswa ? form.siswa_id || null : null,
      guru_id: template.needGuru ? form.guru_id || null : null,
      drive_url: form.drive_url || null,
      status: form.status || "Draft",
    };

    const res = editId
      ? await db.from("surat").update(payload).eq("id", editId)
      : await db.from("surat").insert(payload);

    setBusy(false);
    if (res.error) {
      setMsg(res.error.message);
      return;
    }
    catat("Persuratan", editId ? "Ubah surat" : "Buat surat", `${template.label} | ${payload.nomor_surat ?? "tanpa nomor"} | ${payload.pihak ?? ""}`);
    setModal(false);
    setMsg(editId ? "Surat berhasil diperbarui." : "Surat berhasil disimpan.");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Hapus surat ini?")) return;
    const { error } = await db.from("surat").delete().eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg("Surat berhasil dihapus.");
    load();
  }

  function cetak(r: any) {
    cetakSurat({
      id: r.id,
      nomor_surat: r.nomor_surat,
      perihal: r.perihal,
      pihak: r.pihak,
      tanggal: r.tanggal,
      isi: r.isi,
      judul: template.judul,
      jenis_surat: template.key,
      data: r.data ?? {},
      jenis: r.jenis ?? "Surat Keluar",
      status: r.status,
      siswa: r.siswa?.nama_lengkap ?? null,
    });
  }

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">SURAT KELUAR</p>
          <h2>{template.label}</h2>
          <p className="muted">Buat, simpan, dan cetak {template.perihal.toLowerCase()}.</p>
        </div>
        <div className="rowActions" style={{ alignItems: "center" }}>
          <QrToggle />
          <button className="primary" onClick={openNew}>
            <Plus size={18} />
            Buat Surat
          </button>
        </div>
      </div>

      {modal && (
        <div className="formInline" ref={formRef}>
          <form className="studentModal" onSubmit={save}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">FORM SURAT</p>
                <h3>{editId ? "Edit " : "Buat "}{template.label}</h3>
              </div>
              <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>

            <div className="formGrid">
              {template.needSiswa && (
                <div className="fullSpan">
                  <Combobox
                    label="Siswa *"
                    required
                    placeholder="Ketik nama siswa"
                    value={form.siswa_id ?? ""}
                    onChange={(v) => setField("siswa_id", v)}
                    options={siswa.map((x) => ({ value: x.id, label: x.nama_lengkap, hint: x.kelas ? x.kelas : undefined }))}
                  />
                </div>
              )}

              {template.needGuru && (
                <label className="fullSpan">
                  Guru (dari Data Guru)
                  <select value={form.guru_id ?? ""} onChange={(e) => pilihGuru(e.target.value)}>
                    <option value="">Pilih guru</option>
                    {guru.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama_lengkap}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                Tanggal Surat *
                <input type="date" required value={form.tanggal ?? ""} onChange={(e) => setField("tanggal", e.target.value)} />
              </label>

              <label>
                Nomor Surat
                <input value={form.nomor_surat ?? ""} onChange={(e) => setField("nomor_surat", e.target.value)} />
              </label>

              {template.fields.map((f) => (
                <label key={f.name} className={f.full ? "fullSpan" : undefined}>
                  {f.label}
                  {f.type === "textarea" ? (
                    <textarea rows={3} value={form[f.name] ?? ""} onChange={(e) => setField(f.name, e.target.value)} />
                  ) : f.type === "select" ? (
                    <select value={form[f.name] ?? f.default ?? ""} onChange={(e) => setField(f.name, e.target.value)}>
                      {(f.options ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.type ?? "text"}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
                    />
                  )}
                </label>
              ))}

              <label>
                Status
                <select value={form.status ?? "Draft"} onChange={(e) => setField("status", e.target.value)}>
                  <option value="Draft">Draft</option>
                  <option value="Dikirim">Dikirim</option>
                  <option value="Arsip">Arsip</option>
                </select>
              </label>

              <label className="fullSpan">
                Tautan Google Drive (opsional)
                <input
                  value={form.drive_url ?? ""}
                  onChange={(e) => setField("drive_url", e.target.value)}
                  placeholder="https://drive.google.com/..."
                />
              </label>
            </div>

            <p className="eyebrow" style={{ marginTop: 16 }}>PRATINJAU ISI SURAT</p>
            <pre className="preview">{preview.replace(/ :: /g, " : ").replace(/\*\*/g, "")}</pre>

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

      <div className="studentPanel">
        <div className="toolbar">
          <span className="muted">{rows.length} surat</span>
          <button className="iconBtn" onClick={load} title="Muat ulang">
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nomor</th>
                <th>{template.needSiswa ? "Siswa" : "Tujuan"}</th>
                {template.sp && <th>SP</th>}
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmt(r.tanggal)}</td>
                  <td>{r.nomor_surat || "-"}</td>
                  <td>{r.siswa?.nama_lengkap || r.pihak || "-"}</td>
                  {template.sp && (
                    <td>
                      <span className="statusPill">SP {r.data?.sp_ke ?? "-"}</span>
                    </td>
                  )}
                  <td>
                    <span className="statusPill">{r.status || "Draft"}</span>
                  </td>
                  <td>
                    <div className="rowActions">
                      <QrButton
                        isi={qrSurat({ id: r.id, jenis: r.jenis ?? "Surat Keluar", nomor_surat: r.nomor_surat, tanggal: r.tanggal, perihal: r.perihal, pihak: r.pihak, siswa: r.siswa?.nama_lengkap, status: r.status })}
                        judul={r.nomor_surat || template.label}
                        keterangan={r.perihal}
                      />
                      <StempelButton id={r.id} />
                      <DriveButton
                        row={r}
                        jenisLabel={template.sp && r.data?.sp_ke ? `${template.label} SP ${r.data.sp_ke}` : template.label}
                        build={() => ({
                          id: r.id,
                          nomor_surat: r.nomor_surat,
                          perihal: r.perihal,
                          pihak: r.pihak,
                          tanggal: r.tanggal,
                          isi: r.isi,
                          judul: template.judul,
      jenis_surat: template.key,
      data: r.data ?? {},
                          jenis: r.jenis ?? "Surat Keluar",
                          status: r.status,
                          siswa: r.siswa?.nama_lengkap ?? null,
                        })}
                        onDone={(m) => {
                          setMsg(m);
                          load();
                        }}
                      />
                      <button className="editBtn" onClick={() => cetak(r)} title="Cetak / simpan PDF">
                        <Printer size={15} />
                      </button>
                      {r.drive_url && (
                        <a
                          className="editBtn"
                          href={r.drive_url}
                          target="_blank"
                          rel="noreferrer"
                          title="Buka di Google Drive"
                        >
                          <ExternalLink size={15} />
                        </a>
                      )}
                      <button className="editBtn" onClick={() => openEdit(r)} title="Edit">
                        <Pencil size={15} />
                      </button>
                      <button className="editBtn" onClick={() => remove(r.id)} title="Hapus">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!rows.length && !busy && (
                <tr>
                  <td colSpan={template.sp ? 6 : 5} className="emptyRow">
                    Belum ada surat.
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
