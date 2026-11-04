"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  UserRound,
  X,
  Save,
  RefreshCw,
} from "lucide-react";

import { supabase } from "../lib/supabase";

const db = supabase();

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
  kelas_id: string | null;
  kelas?: {
    nama_kelas: string;
  } | null;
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
  kelas_id: "",
};

export default function DataSiswa() {
  const [rows, setRows] = useState<Student[]>([]);
  const [kelas, setKelas] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [filterKelas, setFilterKelas] = useState("");

  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState<any>(emptyStudent);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setBusy(true);

    const [
      { data: siswaData, error },
      { data: kelasData },
    ] = await Promise.all([
      db
        .from("siswa")
        .select(
          `
          id,
          nis,
          nisn,
          nama_lengkap,
          jenis_kelamin,
          tempat_lahir,
          tanggal_lahir,
          agama,
          no_hp,
          alamat,
          status_siswa,
          kelas_id,
          kelas(nama_kelas)
        `
        )
        .order("nama_lengkap"),

      db
        .from("kelas")
        .select("id,nama_kelas")
        .eq("aktif", true)
        .order("nama_kelas"),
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
    setKelas(kelasData || []);
  }

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    return rows.filter((s) => {
      const keyword = (
        s.nama_lengkap +
        " " +
        (s.nis || "") +
        " " +
        (s.nisn || "")
      )
        .toLowerCase();

      const matchSearch = keyword.includes(
        q.toLowerCase()
      );

      const matchKelas =
        !filterKelas ||
        s.kelas_id === filterKelas;

      return matchSearch && matchKelas;
    });
  }, [rows, q, filterKelas]);

  function openNew() {
    setEditId(null);
    setForm(emptyStudent);
    setModal(true);
  }

  function openEdit(student: Student) {
    setEditId(student.id);

    setForm({
      nis: student.nis || "",
      nisn: student.nisn || "",
      nama_lengkap: student.nama_lengkap || "",
      jenis_kelamin:
        student.jenis_kelamin || "L",
      tempat_lahir:
        student.tempat_lahir || "",
      tanggal_lahir:
        student.tanggal_lahir || "",
      agama: student.agama || "",
      no_hp: student.no_hp || "",
      alamat: student.alamat || "",
      status_siswa:
        student.status_siswa || "Aktif",
      kelas_id: student.kelas_id || "",
    });

    setModal(true);
  }

  async function save(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setBusy(true);
    setMsg("");

    const payload = {
      ...form,
      nis: form.nis || null,
      nisn: form.nisn || null,
      kelas_id: form.kelas_id || null,
      tanggal_lahir:
        form.tanggal_lahir || null,
      no_hp: form.no_hp || null,
    };

    const result = editId
      ? await db
          .from("siswa")
          .update(payload)
          .eq("id", editId)
      : await db.from("siswa").insert(payload);

    setBusy(false);

    if (result.error) {
      setMsg(result.error.message);
      return;
    }

    setModal(false);

    setMsg(
      editId
        ? "Data siswa berhasil diperbarui."
        : "Data siswa berhasil ditambahkan."
    );

    load();
  }

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">KESISWAAN</p>

          <h2>Data Siswa</h2>

          <p className="muted">
            Kelola data induk siswa yang
            terhubung ke Supabase.
          </p>
        </div>

        <button
          className="primary"
          onClick={openNew}
        >
          <Plus size={18} />
          Tambah Siswa
        </button>
      </div>

      {msg && (
        <div className="notice">
          {msg}

          <button
            onClick={() => setMsg("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="studentPanel">

        <div className="toolbar">
          <div className="recess">
            <Search size={18} />

            <input
              value={q}
              onChange={(e) =>
                setQ(e.target.value)
              }
              placeholder="Cari siswa..."
            />
          </div>

          <select
            className="selectInset"
            value={filterKelas}
            onChange={(e) =>
              setFilterKelas(
                e.target.value
              )
            }
          >
            <option value="">
              Semua Kelas
            </option>

            {kelas.map((k) => (
              <option
                key={k.id}
                value={k.id}
              >
                {k.nama_kelas}
              </option>
            ))}
          </select>

          <button
            className="iconBtn"
            onClick={load}
          >
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>Siswa</th>
                <th>NISN</th>
                <th>Kelas</th>
                <th>JK</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="studentName">
                      <span className="avatar">
                        <UserRound size={17} />
                      </span>

                      <div>
                        <b>
                          {s.nama_lengkap}
                        </b>

                        <small>
                          NIS{" "}
                          {s.nis || "—"}
                        </small>
                      </div>
                    </div>
                  </td>

                  <td>
                    {s.nisn || "—"}
                  </td>

                  <td>{s.kelas?.nama_kelas || "Belum diatur"}</td>

                  <td>
                    {s.jenis_kelamin ||
                      "—"}
                  </td>

                  <td>
                    <span className="statusPill">
                      {s.status_siswa}
                    </span>
                  </td>

                  <td>
                    <button
                      className="editBtn"
                      onClick={() =>
                        openEdit(s)
                      }
                    >
                      <Pencil size={15} />
                    </button>
                  </td>
                </tr>
              ))}

              {!shown.length &&
                !busy && (
                  <tr>
                    <td
                      colSpan={6}
                      className="emptyRow"
                    >
                      Belum ada data
                      siswa.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div
          className="modalShade"
          onMouseDown={() =>
            setModal(false)
          }
        >
          <form
            className="studentModal"
            onSubmit={save}
            onMouseDown={(e) =>
              e.stopPropagation()
            }
          >
            <div className="modalTitle">
              <div>
                <p className="eyebrow">
                  FORM SISWA
                </p>

                <h3>
                  {editId
                    ? "Edit Siswa"
                    : "Tambah Siswa"}
                </h3>
              </div>

              <button
                type="button"
                className="iconBtn"
                onClick={() =>
                  setModal(false)
                }
              >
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

  <label>Jenis Kelamin
    <select value={form.jenis_kelamin}
      onChange={(e) => setForm((f: any) => ({ ...f, jenis_kelamin: e.target.value }))}>
      <option value="L">Laki-laki</option>
      <option value="P">Perempuan</option>
    </select>
  </label>

  <label>Kelas
    <select value={form.kelas_id}
      onChange={(e) =>
  setForm((f: any) => ({ ...f, [name]: e.target.value }))
}
      <option value="">Belum diatur</option>
      {kelas.map((k) => (
        <option key={k.id} value={k.id}>{k.nama_kelas}</option>
      ))}
    </select>
  </label>

  <label>Status
    <select value={form.status_siswa}
      onChange={(e) => setForm((f: any) => ({ ...f, status_siswa: e.target.value }))}>
      <option value="Aktif">Aktif</option>
      <option value="Lulus">Lulus</option>
      <option value="Pindah">Pindah</option>
      <option value="Keluar">Keluar</option>
    </select>
  </label>
</div>

            <div className="actions">
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  setModal(false)
                }
              >
                Batal
              </button>

              <button
                className="primary"
                disabled={busy}
              >
                <Save size={16} />

                {busy
                  ? "Menyimpan..."
                  : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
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
        onChange={(e) =>
          setForm({
            ...form,
            [name]: e.target.value,
          })
        }
      />
    </label>
  );
}
