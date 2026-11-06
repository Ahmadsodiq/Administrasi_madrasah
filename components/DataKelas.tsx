"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Save, RefreshCw, Users, MoveRight } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();

const kosong = { nama_kelas: "", tingkat: "7", tahun_pelajaran_id: "", wali_kelas_id: "", aktif: "true" };

const namaGuru = (g: any) =>
  g ? [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "") : "";

export default function DataKelas() {
  const [rows, setRows] = useState<any[]>([]);
  const [jumlah, setJumlah] = useState<Record<string, number>>({});
  const [tahun, setTahun] = useState<any[]>([]);
  const [guru, setGuru] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>(kosong);
  const [pindah, setPindah] = useState<any | null>(null);
  const [tujuan, setTujuan] = useState("");
  const [lihat, setLihat] = useState<{ kelas: any; siswa: any[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setBusy(true);
    const [k, s, t, g]: any[] = await Promise.all([
      db.from("kelas").select("*, tahun_pelajaran(nama), gtk(nama_lengkap,gelar_depan,gelar_belakang)").order("nama_kelas"),
      db.from("siswa").select("kelas_id").eq("status_siswa", "Aktif"),
      db.from("tahun_pelajaran").select("id,nama").order("nama", { ascending: false }),
      db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang").order("nama_lengkap"),
    ]);
    setBusy(false);
    if (k.error) return setMsg(k.error.message);
    setRows(k.data ?? []);
    const m: Record<string, number> = {};
    (s.data ?? []).forEach((r: any) => r.kelas_id && (m[r.kelas_id] = (m[r.kelas_id] ?? 0) + 1));
    setJumlah(m);
    setTahun(t.data ?? []);
    setGuru(g.data ?? []);
  }
  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setEditId(null);
    setForm({ ...kosong, tahun_pelajaran_id: tahun[0]?.id ?? "" });
    setModal(true);
  }
  function openEdit(r: any) {
    setEditId(r.id);
    setForm({
      nama_kelas: r.nama_kelas ?? "",
      tingkat: r.tingkat ?? "7",
      tahun_pelajaran_id: r.tahun_pelajaran_id ?? "",
      wali_kelas_id: r.wali_kelas_id ?? "",
      aktif: r.aktif === false ? "false" : "true",
    });
    setModal(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const payload = {
      nama_kelas: form.nama_kelas.trim(),
      tingkat: form.tingkat || null,
      tahun_pelajaran_id: form.tahun_pelajaran_id || null,
      wali_kelas_id: form.wali_kelas_id || null,
      aktif: form.aktif !== "false",
    };
    const res = editId ? await db.from("kelas").update(payload).eq("id", editId) : await db.from("kelas").insert(payload);
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    setModal(false);
    setMsg(editId ? "Kelas diperbarui." : "Kelas ditambahkan.");
    load();
  }

  async function hapus(r: any) {
    if ((jumlah[r.id] ?? 0) > 0) return setMsg(`Kelas ${r.nama_kelas} masih berisi ${jumlah[r.id]} siswa. Pindahkan siswanya dulu, atau nonaktifkan kelasnya.`);
    if (!confirm(`Hapus kelas ${r.nama_kelas}?`)) return;
    const { error } = await db.from("kelas").delete().eq("id", r.id);
    if (error) return setMsg(error.message);
    setMsg("Kelas dihapus.");
    load();
  }

  async function bukaSiswa(r: any) {
    const { data } = await db
      .from("siswa")
      .select("id,nama_lengkap,nis,jenis_kelamin")
      .eq("kelas_id", r.id)
      .eq("status_siswa", "Aktif")
      .order("nama_lengkap");
    setLihat({ kelas: r, siswa: data ?? [] });
  }

  async function jalankanPindah() {
    if (!pindah || !tujuan) return;
    const n = jumlah[pindah.id] ?? 0;
    const lulus = tujuan === "__lulus";
    const nmT = lulus ? "LULUS" : rows.find((x) => x.id === tujuan)?.nama_kelas;
    if (!confirm(`Pindahkan ${n} siswa aktif dari ${pindah.nama_kelas} ke ${nmT}?`)) return;
    setBusy(true);
    const q = db.from("siswa");
    const res = lulus
      ? await q.update({ status_siswa: "Lulus" }).eq("kelas_id", pindah.id).eq("status_siswa", "Aktif")
      : await q.update({ kelas_id: tujuan }).eq("kelas_id", pindah.id).eq("status_siswa", "Aktif");
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    setPindah(null);
    setTujuan("");
    setMsg(`${n} siswa dari ${pindah.nama_kelas} ${lulus ? "diluluskan" : "dipindahkan ke " + nmT}.`);
    load();
  }

  const totalSiswa = Object.values(jumlah).reduce((a, b) => a + b, 0);

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">DATA SISWA</p>
          <h2>Kelas</h2>
          <p className="muted">Atur kelas, wali kelas, dan pindahkan siswa saat kenaikan kelas.</p>
        </div>
        <button className="primary" onClick={openNew}>
          <Plus size={18} />
          Tambah Kelas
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
          <span className="muted">
            {rows.length} kelas · {totalSiswa} siswa aktif
          </span>
          <button className="iconBtn" onClick={load}>
            <RefreshCw size={17} />
          </button>
        </div>
        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Tingkat</th>
                <th>Tahun Pelajaran</th>
                <th>Wali Kelas</th>
                <th>Siswa</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const tp = Array.isArray(r.tahun_pelajaran) ? r.tahun_pelajaran[0] : r.tahun_pelajaran;
                const wk = Array.isArray(r.gtk) ? r.gtk[0] : r.gtk;
                return (
                  <tr key={r.id}>
                    <td>
                      <b>{r.nama_kelas}</b>
                    </td>
                    <td>{r.tingkat || "—"}</td>
                    <td>{tp?.nama || "—"}</td>
                    <td>{namaGuru(wk) || "—"}</td>
                    <td>{jumlah[r.id] ?? 0}</td>
                    <td>
                      <span className="statusPill">{r.aktif === false ? "Nonaktif" : "Aktif"}</span>
                    </td>
                    <td>
                      <div className="rowActions">
                        <button className="editBtn" onClick={() => bukaSiswa(r)} title="Lihat siswa">
                          <Users size={15} />
                        </button>
                        <button className="editBtn" onClick={() => { setPindah(r); setTujuan(""); }} title="Pindahkan / naikkan kelas">
                          <MoveRight size={15} />
                        </button>
                        <button className="editBtn" onClick={() => openEdit(r)} title="Edit">
                          <Pencil size={15} />
                        </button>
                        <button className="editBtn" onClick={() => hapus(r)} title="Hapus">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && !busy && (
                <tr>
                  <td colSpan={7} className="emptyRow">
                    Belum ada kelas. Klik Tambah Kelas (mis. 7A, 7B, 8A).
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
                <p className="eyebrow">FORM KELAS</p>
                <h3>{editId ? "Edit Kelas" : "Tambah Kelas"}</h3>
              </div>
              <button type="button" className="iconBtn" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>
            <div className="formGrid">
              <label>
                Nama Kelas *
                <input required value={form.nama_kelas} onChange={(e) => setForm((f) => ({ ...f, nama_kelas: e.target.value }))} placeholder="mis. 7A" />
              </label>
              <label>
                Tingkat
                <select value={form.tingkat} onChange={(e) => setForm((f) => ({ ...f, tingkat: e.target.value }))}>
                  <option value="7">7</option>
                  <option value="8">8</option>
                  <option value="9">9</option>
                </select>
              </label>
              <label>
                Tahun Pelajaran
                <select value={form.tahun_pelajaran_id} onChange={(e) => setForm((f) => ({ ...f, tahun_pelajaran_id: e.target.value }))}>
                  <option value="">— Belum diatur —</option>
                  {tahun.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Wali Kelas
                <select value={form.wali_kelas_id} onChange={(e) => setForm((f) => ({ ...f, wali_kelas_id: e.target.value }))}>
                  <option value="">— Belum diatur —</option>
                  {guru.map((g) => (
                    <option key={g.id} value={g.id}>
                      {namaGuru(g)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select value={form.aktif} onChange={(e) => setForm((f) => ({ ...f, aktif: e.target.value }))}>
                  <option value="true">Aktif</option>
                  <option value="false">Nonaktif</option>
                </select>
              </label>
            </div>
            {!tahun.length && <p className="muted">Belum ada Tahun Pelajaran. Tambahkan dulu di tab Tahun Pelajaran.</p>}
            {!guru.length && <p className="muted">Belum ada data guru. Isi di menu Data Guru agar wali kelas bisa dipilih.</p>}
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

      {pindah && (
        <div className="modalShade" onMouseDown={() => setPindah(null)}>
          <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">KENAIKAN KELAS</p>
                <h3>Pindahkan siswa kelas {pindah.nama_kelas}</h3>
              </div>
              <button className="iconBtn" onClick={() => setPindah(null)}>
                <X />
              </button>
            </div>
            <p className="muted">{jumlah[pindah.id] ?? 0} siswa aktif akan dipindahkan sekaligus.</p>
            <label>
              Pindahkan ke
              <select value={tujuan} onChange={(e) => setTujuan(e.target.value)}>
                <option value="">— Pilih tujuan —</option>
                {rows
                  .filter((x) => x.id !== pindah.id && x.aktif !== false)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      Kelas {x.nama_kelas}
                    </option>
                  ))}
                <option value="__lulus">Luluskan (status siswa menjadi Lulus)</option>
              </select>
            </label>
            <div className="actions">
              <button className="secondary" onClick={() => setPindah(null)}>
                Batal
              </button>
              <button className="primary" disabled={!tujuan || busy} onClick={jalankanPindah}>
                <MoveRight size={16} />
                Pindahkan
              </button>
            </div>
          </div>
        </div>
      )}

      {lihat && (
        <div className="modalShade" onMouseDown={() => setLihat(null)}>
          <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">DAFTAR SISWA</p>
                <h3>
                  Kelas {lihat.kelas.nama_kelas} ({lihat.siswa.length})
                </h3>
              </div>
              <button className="iconBtn" onClick={() => setLihat(null)}>
                <X />
              </button>
            </div>
            <div className="studentTable" style={{ maxHeight: 360, overflow: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama</th>
                    <th>NIS</th>
                    <th>L/P</th>
                  </tr>
                </thead>
                <tbody>
                  {lihat.siswa.map((s, i) => (
                    <tr key={s.id}>
                      <td>{i + 1}</td>
                      <td>{s.nama_lengkap}</td>
                      <td>{s.nis || "—"}</td>
                      <td>{s.jenis_kelamin || "—"}</td>
                    </tr>
                  ))}
                  {!lihat.siswa.length && (
                    <tr>
                      <td colSpan={4} className="emptyRow">
                        Belum ada siswa di kelas ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
