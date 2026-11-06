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
  rowAction?: (row: any) => React.ReactNode;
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
}: Props) {
  const hasSiswa = fields.some((f) => f.type === "siswa");

  const [rows, setRows] = useState<any[]>([]);
  const [siswa, setSiswa] = useState<{ id: string; nama_lengkap: string }[]>([]);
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
  }, [table, JSON.stringify(fixed ?? {})]);

  useEffect(() => {
    if (!hasSiswa) return;
    db.from("siswa")
      .select("id,nama_lengkap")
      .order("nama_lengkap")
      .then(({ data }) => setSiswa((data ?? []) as any));
  }, [hasSiswa]);

  const shown = useMemo(() => {
    const k = q.toLowerCase();
    return rows.filter((r) => !k || JSON.stringify(r).toLowerCase().includes(k));
  }, [rows, q]);

  function openNew() {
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
        <button className="primary" onClick={openNew}>
          <Plus size={18} />
          {addLabel}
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
                      {rowAction?.(r)}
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
