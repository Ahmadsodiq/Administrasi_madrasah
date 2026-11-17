"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCheck, Plus, Pencil, Trash2, Save } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Dialog, DialogClose, DialogContent } from "./arc/dialog/dialog";
import { Input } from "./arc/input/input";
import { Textarea } from "./arc/textarea/textarea";
import NavTabs from "./NavTabs";
import Notice from "./Notice";

const db = supabase();

type Kelas = { id: string; nama_kelas: string };
type Murid = { id: string; nama_lengkap: string; nis: string | null };
type Target = { id: string; kelas_id: string; judul: string; keterangan: string | null; batas: string | null };
type Setor = { id: string; target_id: string; siswa_id: string; tanggal: string; catatan: string | null };

const STATUS = ["Hadir", "Izin", "Sakit", "Alpa"] as const;
type Status = (typeof STATUS)[number];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const geser = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const tglPendek = (s?: string | null) => {
  if (!s) return "";
  const d = parse(s);
  return `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
};
const tglPanjang = (s: string) => {
  const d = parse(s);
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

const KUNCI_KELAS = "wk-kelas";

export default function WaliKelas() {
  const [tab, setTab] = useState("mufradhat");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [murid, setMurid] = useState<Murid[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    db.from("kelas")
      .select("id,nama_kelas")
      .eq("aktif", true)
      .order("nama_kelas")
      .then(({ data, error }) => {
        if (error) setMsg(error.message);
        const list = (data ?? []) as Kelas[];
        setKelas(list);
        let awal = "";
        try {
          awal = localStorage.getItem(KUNCI_KELAS) || "";
        } catch {}
        setKelasId(list.some((k) => k.id === awal) ? awal : list[0]?.id ?? "");
        setLoading(false);
      });
  }, []);

  function pilihKelas(id: string) {
    setKelasId(id);
    try {
      localStorage.setItem(KUNCI_KELAS, id);
    } catch {}
  }

  useEffect(() => {
    if (!kelasId) {
      setMurid([]);
      return;
    }
    let batal = false;
    db.from("siswa")
      .select("id,nama_lengkap,nis")
      .eq("kelas_id", kelasId)
      .eq("status_siswa", "Aktif")
      .order("nama_lengkap")
      .then(({ data, error }) => {
        if (batal) return;
        if (error) setMsg(error.message);
        setMurid((data ?? []) as Murid[]);
      });
    return () => {
      batal = true;
    };
  }, [kelasId]);

  return (
    <section className="studentsPage piket">
      <div className="titleRow">
        <div>
          <h2>Wali kelas</h2>
          <p className="muted">Catat setoran mufradhat dan kehadiran pembacaan khulasoh untuk kelas yang Anda ampu.</p>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="studentPanel" style={{ marginBottom: 16 }}>
        <div className="toolbar piketBar">
          <select className="selectInset" value={kelasId} onChange={(e) => pilihKelas(e.target.value)} aria-label="Kelas">
            {!kelas.length && <option value="">{loading ? "Memuat kelas..." : "Belum ada kelas aktif"}</option>}
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          <span className="sumChip">
            Jumlah siswa aktif: <b>{murid.length}</b>
          </span>
        </div>
      </div>

      <NavTabs
        tabs={[
          { key: "mufradhat", label: "Setor Mufradhat" },
          { key: "khulasoh", label: "Kehadiran Khulasoh" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "mufradhat" && <SetorMufradhat kelasId={kelasId} murid={murid} setMsg={setMsg} />}
      {tab === "khulasoh" && <Khulasoh kelasId={kelasId} murid={murid} setMsg={setMsg} />}
    </section>
  );
}

/* ---------------------------- Setor mufradhat ---------------------------- */

function SetorMufradhat({ kelasId, murid, setMsg }: { kelasId: string; murid: Murid[]; setMsg: (m: string) => void }) {
  const [target, setTarget] = useState<Target[]>([]);
  const [setor, setSetor] = useState<Setor[]>([]);
  const [pilih, setPilih] = useState("");
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ id: "", judul: "", keterangan: "", batas: "" });
  const [hapus, setHapus] = useState(false);
  const [busy, setBusy] = useState(false);

  const muat = useCallback(async () => {
    if (!kelasId) {
      setTarget([]);
      setSetor([]);
      return;
    }
    const t = await db.from("target_mufradhat").select("*").eq("kelas_id", kelasId).order("created_at", { ascending: false });
    if (t.error) {
      setMsg(/relation|does not exist/i.test(t.error.message) ? "Tabel belum ada. Jalankan dulu supabase/wali_kelas.sql di Supabase SQL Editor." : t.error.message);
      return;
    }
    const list = (t.data ?? []) as Target[];
    setTarget(list);
    setPilih((p) => (list.some((x) => x.id === p) ? p : list[0]?.id ?? ""));
    if (list.length) {
      const s = await db.from("setor_mufradhat").select("*").in("target_id", list.map((x) => x.id));
      if (s.error) setMsg(s.error.message);
      setSetor((s.data ?? []) as Setor[]);
    } else setSetor([]);
  }, [kelasId, setMsg]);

  useEffect(() => {
    muat();
  }, [muat]);

  const aktif = target.find((t) => t.id === pilih) ?? null;
  const setorAktif = useMemo(() => {
    const m = new Map<string, Setor>();
    setor.filter((s) => s.target_id === pilih).forEach((s) => m.set(s.siswa_id, s));
    return m;
  }, [setor, pilih]);
  const jumlah = (id: string) => setor.filter((s) => s.target_id === id && murid.some((m) => m.id === s.siswa_id)).length;
  const sudah = aktif ? jumlah(aktif.id) : 0;
  const persen = murid.length ? Math.round((sudah / murid.length) * 100) : 0;

  async function toggle(m: Murid) {
    if (!aktif) return;
    const ada = setorAktif.get(m.id);
    if (ada) {
      setSetor((p) => p.filter((x) => x.id !== ada.id));
      const { error } = await db.from("setor_mufradhat").delete().eq("id", ada.id);
      if (error) {
        setMsg(error.message);
        muat();
      }
    } else {
      const baru = { target_id: aktif.id, siswa_id: m.id, tanggal: iso(new Date()) };
      const { data, error } = await db.from("setor_mufradhat").upsert(baru, { onConflict: "target_id,siswa_id" }).select().single();
      if (error) setMsg(error.message);
      else setSetor((p) => [...p.filter((x) => !(x.target_id === baru.target_id && x.siswa_id === baru.siswa_id)), data as Setor]);
    }
  }

  async function semua(centang: boolean) {
    if (!aktif) return;
    setBusy(true);
    if (centang) {
      const rows = murid.filter((m) => !setorAktif.has(m.id)).map((m) => ({ target_id: aktif.id, siswa_id: m.id, tanggal: iso(new Date()) }));
      if (rows.length) {
        const { error } = await db.from("setor_mufradhat").upsert(rows, { onConflict: "target_id,siswa_id" });
        if (error) setMsg(error.message);
      }
    } else {
      const { error } = await db.from("setor_mufradhat").delete().eq("target_id", aktif.id).in("siswa_id", murid.map((m) => m.id));
      if (error) setMsg(error.message);
    }
    setBusy(false);
    muat();
  }

  async function ubahTanggal(m: Murid, tanggal: string) {
    const ada = setorAktif.get(m.id);
    if (!ada || !tanggal) return;
    setSetor((p) => p.map((x) => (x.id === ada.id ? { ...x, tanggal } : x)));
    const { error } = await db.from("setor_mufradhat").update({ tanggal }).eq("id", ada.id);
    if (error) setMsg(error.message);
  }

  function buka(t?: Target) {
    setForm(t ? { id: t.id, judul: t.judul, keterangan: t.keterangan ?? "", batas: t.batas ?? "" } : { id: "", judul: "", keterangan: "", batas: "" });
    setModal(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload = { kelas_id: kelasId, judul: form.judul.trim(), keterangan: form.keterangan.trim() || null, batas: form.batas || null };
    const res = form.id ? await db.from("target_mufradhat").update(payload).eq("id", form.id) : await db.from("target_mufradhat").insert(payload).select().single();
    setBusy(false);
    if (res.error) {
      setMsg(res.error.message);
      return;
    }
    setModal(false);
    setMsg(form.id ? "Target diperbarui." : "Target dibuat.");
    await muat();
    if (!form.id && (res as any).data?.id) setPilih((res as any).data.id);
  }

  async function hapusTarget() {
    if (!aktif) return;
    const { error } = await db.from("target_mufradhat").delete().eq("id", aktif.id);
    setHapus(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg("Target dihapus.");
    muat();
  }

  const tampil = murid.filter((m) => !q.trim() || m.nama_lengkap.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <Button variant="primary" onClick={() => buka()} disabled={!kelasId}>
          <Plus size={16} aria-hidden="true" />
          Target baru
        </Button>
        {aktif && (
          <>
            <Button variant="secondary" onClick={() => buka(aktif)}>
              <Pencil size={15} aria-hidden="true" />
              Ubah
            </Button>
            <Button variant="secondary" onClick={() => setHapus(true)}>
              <Trash2 size={15} aria-hidden="true" />
              Hapus
            </Button>
          </>
        )}
      </div>

      {!!target.length && (
        <div className="rombelFilter" role="group" aria-label="Target mufradhat" style={{ margin: "14px 0" }}>
          {target.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === pilih} className={t.id === pilih ? "rombel on" : "rombel"} onClick={() => setPilih(t.id)}>
              {t.judul}
              <span>
                {jumlah(t.id)}/{murid.length}
              </span>
            </button>
          ))}
        </div>
      )}

      {aktif && (
        <>
          <div className="sumRow">
            <span className="sumChip">
              Sudah setor: <b>{sudah}</b>
            </span>
            <span className="sumChip">
              Belum: <b>{Math.max(0, murid.length - sudah)}</b>
            </span>
            <span className="sumChip">
              Selesai: <b>{persen}%</b>
            </span>
            {aktif.batas && (
              <span className="sumChip">
                Batas: <b>{tglPendek(aktif.batas)}</b>
              </span>
            )}
          </div>
          {aktif.keterangan && <p className="muted" style={{ margin: "6px 0 12px" }}>{aktif.keterangan}</p>}

          <div className="toolbar piketBar">
            <div className="recess">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama siswa" aria-label="Cari siswa" />
            </div>
            <Button variant="primary" onClick={() => semua(true)} disabled={busy || !murid.length}>
              <CheckCheck size={16} aria-hidden="true" />
              Tandai semua
            </Button>
            <Button variant="secondary" onClick={() => semua(false)} disabled={busy || !sudah}>
              Kosongkan
            </Button>
          </div>

          <div className="studentTable">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Siswa</th>
                  <th>Setor</th>
                  <th>Tanggal setor</th>
                </tr>
              </thead>
              <tbody>
                {tampil.map((m, i) => {
                  const s = setorAktif.get(m.id);
                  return (
                    <tr key={m.id} className={s ? "picked" : undefined}>
                      <td>{i + 1}</td>
                      <td>
                        <b>{m.nama_lengkap}</b>
                        <br />
                        <small>NIS {m.nis || "-"}</small>
                      </td>
                      <td>
                        <input type="checkbox" checked={!!s} onChange={() => toggle(m)} aria-label={`Sudah setor: ${m.nama_lengkap}`} style={{ width: 22, height: 22 }} />
                      </td>
                      <td>{s ? <input type="date" value={s.tanggal} onChange={(e) => ubahTanggal(m, e.target.value)} aria-label="Tanggal setor" /> : <span className="muted">-</span>}</td>
                    </tr>
                  );
                })}
                {!tampil.length && (
                  <tr>
                    <td colSpan={4} className="emptyRow">
                      Tidak ada siswa aktif di kelas ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!aktif && (
        <div className="empty" style={{ padding: "28px 8px" }}>
          <b>Belum ada target mufradhat</b>
          <p>{kelasId ? "Buat target pertama, misalnya “Mufradhat Bab 1”, lalu centang siswa yang sudah setor." : "Pilih kelas terlebih dahulu."}</p>
        </div>
      )}

      <Dialog open={modal} onOpenChange={setModal}>
        <DialogContent title={form.id ? "Ubah target" : "Target mufradhat baru"} description="Satu target berlaku untuk seluruh siswa di kelas ini." style={{ width: "min(calc(100vw - 32px), 520px)" }}>
          <form onSubmit={simpan} className="formStack">
            <Input label="Judul target" required placeholder="Contoh: Mufradhat Bab 1" value={form.judul} onChange={(e) => setForm((p) => ({ ...p, judul: e.target.value }))} />
            <Textarea label="Keterangan (opsional)" rows={3} value={form.keterangan} onChange={(e) => setForm((p) => ({ ...p, keterangan: e.target.value }))} />
            <Input label="Batas setor (opsional)" type="date" value={form.batas} onChange={(e) => setForm((p) => ({ ...p, batas: e.target.value }))} />
            <div className="actions">
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={busy}>
                Simpan
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={hapus} onOpenChange={setHapus}>
        <DialogContent title="Hapus target ini?" description="Semua catatan setor untuk target ini ikut terhapus.">
          <div className="actions" style={{ marginTop: 0 }}>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button variant="danger" onClick={hapusTarget}>
              Hapus target
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* --------------------------- Kehadiran khulasoh --------------------------- */

function Khulasoh({ kelasId, murid, setMsg }: { kelasId: string; murid: Murid[]; setMsg: (m: string) => void }) {
  const hariIni = iso(new Date());
  const [mode, setMode] = useState<"catat" | "rekap">("catat");
  const [tanggal, setTanggal] = useState(hariIni);
  const [bulan, setBulan] = useState(hariIni.slice(0, 7));
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [sudahAda, setSudahAda] = useState(false);
  const [rekap, setRekap] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "catat" || !kelasId) return;
    let batal = false;
    (async () => {
      const ids = murid.map((m) => m.id);
      const peta: Record<string, Status> = {};
      ids.forEach((id) => (peta[id] = "Hadir"));
      let ada = false;
      if (ids.length) {
        const { data, error } = await db.from("khulasoh_hadir").select("siswa_id,status").eq("tanggal", tanggal).in("siswa_id", ids);
        if (batal) return;
        if (error) setMsg(/relation|does not exist/i.test(error.message) ? "Tabel belum ada. Jalankan dulu supabase/wali_kelas.sql di Supabase SQL Editor." : error.message);
        (data ?? []).forEach((r: any) => {
          if ((STATUS as readonly string[]).includes(r.status)) {
            peta[r.siswa_id] = r.status;
            ada = true;
          }
        });
      }
      setStatus(peta);
      setSudahAda(ada);
    })();
    return () => {
      batal = true;
    };
  }, [mode, kelasId, tanggal, murid, setMsg]);

  useEffect(() => {
    if (mode !== "rekap" || !murid.length) {
      setRekap([]);
      return;
    }
    let batal = false;
    (async () => {
      const [y, m] = bulan.split("-").map(Number);
      const awal = `${y}-${pad(m)}-01`;
      const akhir = iso(new Date(y, m, 0));
      const { data, error } = await db
        .from("khulasoh_hadir")
        .select("siswa_id,status,tanggal")
        .gte("tanggal", awal)
        .lte("tanggal", akhir)
        .in("siswa_id", murid.map((x) => x.id))
        .range(0, 9999);
      if (batal) return;
      if (error) setMsg(error.message);
      setRekap(data ?? []);
    })();
    return () => {
      batal = true;
    };
  }, [mode, bulan, murid, setMsg]);

  function semuaHadir() {
    const p: Record<string, Status> = {};
    murid.forEach((m) => (p[m.id] = "Hadir"));
    setStatus(p);
  }

  async function simpan() {
    setBusy(true);
    const rows = murid.map((m) => ({ siswa_id: m.id, kelas_id: kelasId, tanggal, status: status[m.id] ?? "Hadir" }));
    const { error } = await db.from("khulasoh_hadir").upsert(rows, { onConflict: "tanggal,siswa_id" });
    setBusy(false);
    if (error) setMsg(error.message);
    else {
      setSudahAda(true);
      setMsg("Kehadiran khulasoh berhasil disimpan.");
    }
  }

  const hitung = (s: Status) => murid.filter((m) => status[m.id] === s).length;

  const baris = useMemo(() => {
    const hari = new Set(rekap.map((r) => r.tanggal)).size;
    return {
      hari,
      data: murid.map((m) => {
        const c: Record<Status, number> = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
        rekap.filter((r) => r.siswa_id === m.id).forEach((r) => (c[r.status as Status] += 1));
        const total = c.Hadir + c.Izin + c.Sakit + c.Alpa;
        return { m, c, persen: total ? Math.round((c.Hadir / total) * 100) : 0 };
      }),
    };
  }, [rekap, murid]);

  return (
    <div className="studentPanel">
      <div className="segGroup" style={{ marginBottom: 14 }}>
        <button type="button" className={"seg" + (mode === "catat" ? " on" : "")} onClick={() => setMode("catat")}>
          Catat kehadiran
        </button>
        <button type="button" className={"seg" + (mode === "rekap" ? " on" : "")} onClick={() => setMode("rekap")}>
          Rekap bulanan
        </button>
      </div>

      {mode === "catat" && (
        <>
          <div className="toolbar piketBar">
            <div className="dayNav">
              <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, -1))} aria-label="Hari sebelumnya">
                <ChevronLeft size={18} />
              </button>
              <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
              <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, 1))} aria-label="Hari berikutnya">
                <ChevronRight size={18} />
              </button>
              {tanggal !== hariIni && (
                <Button variant="secondary" size="sm" onClick={() => setTanggal(hariIni)}>
                  Hari ini
                </Button>
              )}
            </div>
            <Button variant="secondary" onClick={semuaHadir} disabled={!murid.length}>
              <CheckCheck size={16} aria-hidden="true" />
              Hadir semua
            </Button>
            <Button variant="primary" onClick={simpan} loading={busy} disabled={!murid.length}>
              <Save size={16} aria-hidden="true" />
              Simpan
            </Button>
          </div>
          <p className="muted" style={{ margin: "8px 0" }}>
            {tglPanjang(tanggal)}
            {sudahAda ? " · sudah tercatat" : " · belum dicatat"}
          </p>

          {!!murid.length && (
            <div className="sumRow">
              {STATUS.map((s) => (
                <span key={s} className="sumChip">
                  {s}: <b>{hitung(s)}</b>
                </span>
              ))}
            </div>
          )}

          <div className="studentTable">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Siswa</th>
                  <th>Kehadiran</th>
                </tr>
              </thead>
              <tbody>
                {murid.map((m, i) => (
                  <tr key={m.id}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{m.nama_lengkap}</b>
                      <br />
                      <small>NIS {m.nis || "-"}</small>
                    </td>
                    <td>
                      <div className="segGroup">
                        {STATUS.map((s) => (
                          <button key={s} type="button" className={"seg " + s + (status[m.id] === s ? " on" : "")} onClick={() => setStatus((p) => ({ ...p, [m.id]: s }))}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {!murid.length && (
                  <tr>
                    <td colSpan={3} className="emptyRow">
                      {kelasId ? "Tidak ada siswa aktif di kelas ini." : "Pilih kelas terlebih dahulu."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {mode === "rekap" && (
        <>
          <div className="toolbar piketBar">
            <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
            <span className="sumChip">
              Pertemuan tercatat: <b>{baris.hari}</b>
            </span>
          </div>
          <div className="studentTable">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Siswa</th>
                  <th>Hadir</th>
                  <th>Izin</th>
                  <th>Sakit</th>
                  <th>Alpa</th>
                  <th>% Hadir</th>
                </tr>
              </thead>
              <tbody>
                {baris.data.map(({ m, c, persen }, i) => (
                  <tr key={m.id}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{m.nama_lengkap}</b>
                    </td>
                    <td>{c.Hadir}</td>
                    <td>{c.Izin}</td>
                    <td>{c.Sakit}</td>
                    <td>{c.Alpa}</td>
                    <td>
                      <b>{persen}%</b>
                    </td>
                  </tr>
                ))}
                {!murid.length && (
                  <tr>
                    <td colSpan={7} className="emptyRow">
                      Tidak ada siswa aktif di kelas ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
