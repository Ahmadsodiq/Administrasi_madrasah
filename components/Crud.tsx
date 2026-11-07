"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X, Save, RefreshCw, Search } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "number" | "select" | "siswa";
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

const today = () => new Date().toLocaleDateString("sv-SE");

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

  function pickSource(f: FieldDef, v: string) {
    const row = sources[f.name]?.find((r) => r[f.source!.value] === v);
    setForm((p: any) => {
      const n = { ...p, [f.name]: v };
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
    if (!confirm("Hapus data ini?")) return;
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg("Data berhasil dihapus.");
    load();
  }

  function cell(r: any, c: ColumnDef) {
    const v = c.key === "siswa" ? r.siswa?.nama_lengkap : r[c.key];
    if (v === null || v === undefined || v === "") return "—";
    if (c.date)
      return new Date(v).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    return String(v);
  }

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="rowActions" style={{ alignItems: "center" }}>
          {headerExtra}
          <button className="primary" onClick={openNew}>
            <Plus size={18} />
            {addLabel}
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
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari..." />
          </div>
          <button className="iconBtn" onClick={load} title="Muat ulang">
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="studentTable">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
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

              {!shown.length && !busy && (
                <tr>
                  <td colSpan={columns.length + 1} className="emptyRow">
                    Belum ada data.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modalShade" onMouseDown={() => setModal(false)}>
          <form className="studentModal" onSubmit={save} onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">FORM</p>
                <h3>{editId ? "Edit Data" : addLabel}</h3>
              </div>
              <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>

            <div className="formGrid">
              {fields.map((f) => (
                <label key={f.name} className={f.full ? "fullSpan" : undefined}>
                  {f.label}
                  {f.required ? " *" : ""}

                  {f.type === "textarea" ? (
                    <textarea
                      rows={3}
                      required={f.required}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
                    />
                  ) : f.source && sources[f.name]?.length ? (
                    <select
                      required={f.required}
                      value={form[f.name] ?? ""}
                      onChange={(e) => pickSource(f, e.target.value)}
                    >
                      <option value="">— Pilih {f.label.toLowerCase()} —</option>
                      {form[f.name] &&
                        !sources[f.name].some((r) => r[f.source!.value] === form[f.name]) && (
                          <option value={form[f.name]}>{form[f.name]}</option>
                        )}
                      {sources[f.name].map((r) => (
                        <option key={r.id} value={r[f.source!.value]}>
                          {r[f.source!.value]}
                          {f.source!.label && r[f.source!.label] ? ` — ${r[f.source!.label]}` : ""}
                        </option>
                      ))}
                    </select>
                  ) : f.type === "select" ? (
                    <select
                      required={f.required}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
                    >
                      {f.options?.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : f.type === "siswa" ? (
                    <select
                      required={f.required}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
                    >
                      <option value="">— Pilih siswa —</option>
                      {siswa.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama_lengkap}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.type ?? "text"}
                      required={f.required}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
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
