"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, RefreshCw, Inbox, Paperclip } from "lucide-react";
import { Button } from "./arc/button/button";
import { Dialog, DialogClose, DialogContent } from "./arc/dialog/dialog";
import { Input } from "./arc/input/input";
import { Textarea } from "./arc/textarea/textarea";
import Combobox from "./Combobox";
import { Select } from "./arc/select/select";
import { SearchField } from "./arc/search-field/search-field";
import { Badge } from "./arc/badge/badge";
import { EmptyState } from "./arc/empty-state/empty-state";
import { Skeleton } from "./arc/skeleton/skeleton";
import Notice from "./Notice";
import { sc } from "../lib/teks";
import { supabase } from "../lib/supabase";

const db = supabase();

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "number" | "select" | "siswa" | "file";
  options?: string[];
  required?: boolean;
  defaultValue?: string | number;
  full?: boolean;
  // Pilihan diambil dari tabel lain. "fill" mengisi kolom lain dari baris yang dipilih
  // (mis. { poin: "poin" }). Jika tabel kosong/gagal dimuat, isian berubah jadi teks bebas.
  source?: {
    table: string;
    value: string;
    label?: string; // kolom tambahan yang ditampilkan di samping nilai
    fill?: Record<string, string>;
    order?: string;
    filter?: { column: string; values: string[] };
  };
};

export type ColumnDef = { key: string; label: string; date?: boolean };

type Props = {
  eyebrow: string;
  title: string;
  subtitle: string;
  table: string;
  fields: FieldDef[];
  columns: ColumnDef[];
  orderBy?: string;
  ascending?: boolean;
  fixed?: Record<string, string>;
  addLabel?: string;
  rowAction?: (row: any, ctx: { reload: () => void; notify: (m: string) => void }) => React.ReactNode;
  headerExtra?: React.ReactNode;
  // Nomor surat otomatis dari klasifikasi (fungsi ambil_nomor_surat di Supabase).
  numbering?: { nomorField: string; klasifikasiField: string; dateField: string; jenisField: string; kategori?: string };
  // Batasi isi daftar: kolom bernilai salah satu dari values (mis. kategori Umum/Semua).
  listFilter?: { column: string; values: string[] };
};

const NONE = "__kosong";
const nadaStatus = (v: string): "success" | "warning" | "danger" | "info" | "neutral" => {
  if (/^(hadir|diterima|dikirim|aktif|selesai|lulus|terisi)$/i.test(v)) return "success";
  if (/^(izin|sakit|proses|diproses|menunggu)$/i.test(v)) return "warning";
  if (/^(alpa|ditolak|nonaktif|gagal)$/i.test(v)) return "danger";
  if (/^(draft|arsip|belum)$/i.test(v)) return "neutral";
  return "info";
};

const today = () => new Date().toLocaleDateString("sv-SE");

const BUCKET_BERKAS = "berkas-surat";
const MAKS_BERKAS = 10 * 1024 * 1024;

// Kolom tipe "file": berkas disimpan di Supabase Storage (bucket privat), yang tersimpan di tabel hanya lokasinya.
function BerkasField({ label, value, uploading, onPick, onOpen }: { label: string; value: string; uploading: boolean; onPick: (f: File) => void; onOpen: () => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <input
        type="file"
        accept="application/pdf,image/*"
        disabled={uploading}
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
      {uploading && <span className="muted">Mengunggah berkas...</span>}
      {value && !uploading && (
        <Button type="button" variant="secondary" size="sm" onClick={onOpen}>
          <Paperclip size={15} aria-hidden="true" /> Lihat berkas terlampir
        </Button>
      )}
    </div>
  );
}

export default function Crud({
  eyebrow,
  title,
  subtitle,
  table,
  fields,
  columns,
  orderBy = "tanggal",
  ascending = false,
  fixed,
  addLabel = "Tambah Data",
  rowAction,
  headerExtra,
  numbering,
  listFilter,
}: Props) {
  const hasSiswa = fields.some((f) => f.type === "siswa");

  const [rows, setRows] = useState<any[]>([]);
  const [siswa, setSiswa] = useState<{ id: string; nama_lengkap: string }[]>([]);
  const [autoNomor, setAutoNomor] = useState("");
  const [sources, setSources] = useState<Record<string, any[]>>({});
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [unggah, setUnggah] = useState("");

  function blank() {
    const f: any = {};
    fields.forEach((x) => {
      f[x.name] =
        x.defaultValue ??
        (x.type === "date" ? today() : x.type === "select" ? x.options?.[0] ?? "" : "");
    });
    return f;
  }

  async function load() {
    setBusy(true);
    let query: any = db.from(table).select(hasSiswa ? "*, siswa(nama_lengkap)" : "*");
    Object.entries(fixed ?? {}).forEach(([k, v]) => {
      query = query.eq(k, v);
    });
    if (listFilter) query = query.in(listFilter.column, listFilter.values);
    const { data, error } = await query.order(orderBy, { ascending });
    setBusy(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    setRows(data ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, JSON.stringify(fixed ?? {}), JSON.stringify(listFilter ?? {})]);

  useEffect(() => {
    if (!hasSiswa) return;
    db.from("siswa")
      .select("id,nama_lengkap")
      .order("nama_lengkap")
      .then(({ data }) => setSiswa((data ?? []) as any));
  }, [hasSiswa]);

  useEffect(() => {
    fields.forEach((f) => {
      if (!f.source) return;
      const { table: t, value, order, filter } = f.source;
      let qy: any = db.from(t).select("*");
      if (filter) qy = qy.in(filter.column, filter.values);
      qy.order(order ?? value).then(({ data, error }: any) => {
          if (!error) setSources((p) => ({ ...p, [f.name]: data ?? [] }));
        });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal]);

  const nk = numbering;
  const nKls = nk ? form[nk.klasifikasiField] : "";
  const nTgl = nk ? form[nk.dateField] : "";
  const nJenis = nk ? form[nk.jenisField] : "";

  // Tampilkan nomor berikutnya (belum dipakai) saat klasifikasi dipilih.
  useEffect(() => {
    if (!nk || !modal || editId) return;
    let batal = false;
    (async () => {
      if (nJenis !== "Surat Keluar" || !nKls) {
        if (autoNomor && form[nk.nomorField] === autoNomor) {
          setForm((p: any) => ({ ...p, [nk.nomorField]: "" }));
          setAutoNomor("");
        }
        return;
      }
      const r: any = await db.rpc("ambil_nomor_surat", {
        p_klasifikasi: nKls,
        p_tanggal: nTgl || today(),
        p_pakai: false,
        p_kategori: nk.kategori ?? "Umum",
      });
      if (batal || r.error || !r.data) return;
      setForm((p: any) => {
        const kosong = !p[nk.nomorField] || p[nk.nomorField] === autoNomor;
        return kosong ? { ...p, [nk.nomorField]: r.data } : p;
      });
      setAutoNomor(r.data);
    })();
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nKls, nTgl, nJenis, modal, editId]);

  // Nilai dropdown = id baris, karena kode bisa sama untuk beberapa klasifikasi.
  // Kode tetap disimpan di f.name (dipakai penomoran); id disimpan di f.name + "__id" dan tidak ikut dikirim ke database.
  function idTerpilih(f: FieldDef): string {
    const id = form[`${f.name}__id`];
    if (id) return id;
    const row = sources[f.name]?.find((r) => r[f.source!.value] === form[f.name]);
    return row ? String(row.id) : form[f.name] ?? "";
  }

  async function unggahBerkas(f: FieldDef, file: File) {
    if (file.size > MAKS_BERKAS) return setMsg("Berkas terlalu besar. Maksimal 10 MB.");
    setUnggah(f.name);
    const path = `${new Date().getFullYear()}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await db.storage.from(BUCKET_BERKAS).upload(path, file, { contentType: file.type || undefined });
    setUnggah("");
    if (error) return setMsg("Gagal mengunggah berkas: " + error.message);
    setField(f.name, path);
  }

  async function bukaBerkas(path: string) {
    const { data, error } = await db.storage.from(BUCKET_BERKAS).createSignedUrl(path, 300);
    if (error || !data) return setMsg("Gagal membuka berkas: " + (error?.message ?? "tidak ditemukan"));
    window.open(data.signedUrl, "_blank", "noopener");
  }

  function pickSource(f: FieldDef, id: string) {
    const row = sources[f.name]?.find((r) => String(r.id) === id);
    setForm((p: any) => {
      const n = { ...p, [f.name]: row ? row[f.source!.value] : "", [`${f.name}__id`]: id };
      if (row && f.source?.fill)
        Object.entries(f.source.fill).forEach(([to, from]) => {
          n[to] = row[from] ?? n[to];
        });
      return n;
    });
  }

  const shown = useMemo(() => {
    const k = q.toLowerCase();
    return rows.filter((r) => !k || JSON.stringify(r).toLowerCase().includes(k));
  }, [rows, q]);

  function openNew() {
    setAutoNomor("");
    setEditId(null);
    setForm(blank());
    setModal(true);
  }

  function openEdit(r: any) {
    setEditId(r.id);
    const f: any = {};
    fields.forEach((x) => {
      f[x.name] = r[x.name] ?? "";
    });
    setForm(f);
    setModal(true);
  }

  function setField(name: string, value: string) {
    setForm((p: any) => ({ ...p, [name]: value }));
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg("");

    const payload: any = {};
    fields.forEach((f) => {
      const v = form[f.name];
      if (f.type === "number") payload[f.name] = v === "" || v == null ? null : Number(v);
      else payload[f.name] = v === "" ? null : v;
    });
    Object.assign(payload, fixed ?? {});

    // Nomor otomatis: ambil nomor resmi saat disimpan (atomik, tidak bisa dobel).
    if (numbering && !editId && autoNomor && form[numbering.nomorField] === autoNomor) {
      const r: any = await db.rpc("ambil_nomor_surat", {
        p_klasifikasi: form[numbering.klasifikasiField],
        p_tanggal: form[numbering.dateField] || today(),
        p_pakai: true,
        p_kategori: numbering.kategori ?? "Umum",
      });
      if (!r.error && r.data) payload[numbering.nomorField] = r.data;
    }

    const res = editId
      ? await db.from(table).update(payload).eq("id", editId)
      : await db.from(table).insert(payload);

    setBusy(false);
    if (res.error) {
      setMsg(res.error.message);
      return;
    }
    setModal(false);
    setMsg(editId ? "Data berhasil diperbarui." : "Data berhasil ditambahkan.");
    load();
  }

  async function remove(id: string) {
    setHapusId(null);
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg("Data berhasil dihapus.");
    load();
  }

  function cell(r: any, c: ColumnDef): React.ReactNode {
    if (fields.find((x) => x.name === c.key)?.type === "file") {
      return r[c.key] ? (
        <button type="button" className="editBtn" onClick={() => bukaBerkas(r[c.key])} title="Buka berkas" aria-label="Buka berkas">
          <Paperclip size={15} strokeWidth={1.75} />
        </button>
      ) : (
        "-"
      );
    }
    const v = c.key === "siswa" ? r.siswa?.nama_lengkap : r[c.key];
    if (v === null || v === undefined || v === "") return "-";
    if (c.key === "status") return <Badge tone={nadaStatus(String(v))}>{String(v)}</Badge>;
    if (c.date)
      return new Date(v).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    return String(v);
  }

  const opsi = (f: FieldDef) => {
    if (f.type === "siswa") return siswa.map((x) => ({ value: x.id, label: x.nama_lengkap }));
    if (f.source && sources[f.name]?.length) {
      const sv = f.source;
      const list = sources[f.name].map((r) => ({
        value: String(r.id),
        label: String(r[sv.value]) + (sv.label && r[sv.label] ? `: ${r[sv.label]}` : ""),
      }));
      const cur = idTerpilih(f);
      if (cur && !list.some((o) => o.value === cur)) list.unshift({ value: cur, label: form[f.name] ?? cur });
      return list;
    }
    return (f.options ?? []).map((o) => ({ value: o === "" ? NONE : o, label: o === "" ? "Tidak ada" : o }));
  };

  const adaSelect = (f: FieldDef) => f.type === "select" || f.type === "siswa" || (f.source && sources[f.name]?.length);

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>{sc(title)}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="rowActions" style={{ gap: 8 }}>
          {headerExtra}
          <Button onClick={openNew}>
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            {sc(addLabel)}
          </Button>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="studentPanel" aria-busy={busy}>
        <div className="toolbar">
          <SearchField label="Cari data" placeholder="Cari data" value={q} onValueChange={setQ} />
          <button className="iconBtn" onClick={load} title="Muat ulang data" aria-label="Muat ulang data">
            <RefreshCw size={17} strokeWidth={1.75} className={busy ? "spin" : undefined} />
          </button>
        </div>

        {busy && !rows.length ? (
          <Skeleton lines={5} label="Memuat data" />
        ) : !shown.length ? (
          <EmptyState
            icon={<Inbox size={24} />}
            title={q ? "Tidak ada hasil" : "Belum ada data"}
            description={q ? "Coba kata kunci yang lebih pendek atau hapus pencarian." : "Data yang Anda tambahkan akan muncul di sini."}
            action={
              q ? (
                <Button variant="secondary" onClick={() => setQ("")}>
                  Hapus pencarian
                </Button>
              ) : (
                <Button variant="secondary" onClick={openNew}>
                  {sc(addLabel)}
                </Button>
              )
            }
          />
        ) : (
          <div className="studentTable">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key}>{sc(c.label)}</th>
                  ))}
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    {columns.map((c) => (
                      <td key={c.key}>{cell(r, c)}</td>
                    ))}
                    <td>
                      <div className="rowActions">
                        {rowAction?.(r, { reload: load, notify: setMsg })}
                        <button className="editBtn" onClick={() => openEdit(r)} title="Ubah" aria-label="Ubah data">
                          <Pencil size={15} strokeWidth={1.75} />
                        </button>
                        <button className="editBtn" onClick={() => setHapusId(r.id)} title="Hapus" aria-label="Hapus data">
                          <Trash2 size={15} strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={modal} onOpenChange={setModal}>
        <DialogContent title={editId ? "Ubah data" : sc(addLabel)} style={{ width: "min(calc(100vw - 32px), 720px)", maxWidth: "none" }}>
          <form onSubmit={save}>
            <div className="formGrid">
              {fields.map((f) => {
                const label = sc(f.label);
                const span = f.full || f.type === "textarea" ? "fullSpan" : undefined;
                return (
                  <div key={f.name} className={span}>
                    {f.type === "file" ? (
                      <BerkasField
                        label={label}
                        value={form[f.name] ?? ""}
                        uploading={unggah === f.name}
                        onPick={(file) => unggahBerkas(f, file)}
                        onOpen={() => bukaBerkas(form[f.name])}
                      />
                    ) : f.type === "textarea" ? (
                      <Textarea label={label} rows={3} required={f.required} value={form[f.name] ?? ""} onChange={(e) => setField(f.name, e.target.value)} />
                    ) : f.type === "siswa" ? (
                      <Combobox
                        label={label}
                        required={f.required}
                        placeholder="Ketik nama siswa"
                        value={form[f.name] ?? ""}
                        onChange={(v) => setField(f.name, v)}
                        options={opsi(f)}
                      />
                    ) : adaSelect(f) ? (
                      <Select
                        label={label}
                        required={f.required}
                        placeholder={`Pilih ${label.toLowerCase()}`}
                        value={f.source ? idTerpilih(f) : form[f.name] ? form[f.name] : (f.options ?? []).includes("") ? NONE : ""}
                        onValueChange={(v) => (f.source ? pickSource(f, v === NONE ? "" : v) : setField(f.name, v === NONE ? "" : v))}
                        options={opsi(f)}
                      />
                    ) : (
                      <Input
                        label={label}
                        type={f.type ?? "text"}
                        required={f.required}
                        value={form[f.name] ?? ""}
                        onChange={(e) => setField(f.name, e.target.value)}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="actions">
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Batal
                </Button>
              </DialogClose>
              <Button type="submit" loading={busy}>
                Simpan data
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!hapusId} onOpenChange={(o) => !o && setHapusId(null)}>
        <DialogContent title="Hapus data ini?" description="Data yang dihapus tidak bisa dikembalikan.">
          <div className="actions" style={{ marginTop: 0 }}>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button variant="danger" onClick={() => hapusId && remove(hapusId)}>
              Hapus data
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
