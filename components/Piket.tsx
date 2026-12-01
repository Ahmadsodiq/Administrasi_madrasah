"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Printer,
  Download,
  CheckCheck,
  X,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Dialog, DialogClose, DialogContent } from "./arc/dialog/dialog";
import { Input } from "./arc/input/input";
import { Select } from "./arc/select/select";
import Combobox from "./Combobox";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";

const db = supabase();

type Guru = { id: string; nama_lengkap: string; gelar_depan?: string | null; gelar_belakang?: string | null; mata_pelajaran?: string | null };
type Kelas = { id: string; nama_kelas: string };
type Jadwal = {
  id: string;
  hari: number;
  jam_ke: number | null;
  jam_mulai: string;
  jam_selesai: string;
  kelas_id: string | null;
  guru_id: string;
  mata_pelajaran: string;
  aktif: boolean;
};
type Hadir = {
  id: string;
  tanggal: string;
  jadwal_id: string | null;
  guru_id: string;
  status: Status;
  jam_datang: string | null;
  keterangan: string | null;
};

const STATUS = ["Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa"] as const;
type Status = (typeof STATUS)[number];
const HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const hariDari = (s: string) => {
  const g = parse(s).getDay();
  return g === 0 ? 7 : g;
};
const geser = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const hm = (t?: string | null) => (t ? t.slice(0, 5) : "");
const sekarang = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const tglPanjang = (s: string) => {
  const d = parse(s);
  return `${HARI[hariDari(s)]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};
const namaGuru = (g?: Guru | null) =>
  g ? [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "") : "(guru dihapus)";
const norm = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Supabase membatasi 1000 baris per permintaan; ambil bertahap sampai habis.
async function ambilSemua(buat: () => any) {
  const out: any[] = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await buat().range(dari, dari + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const tone = (s: Status) => ({ Hadir: "ok", Terlambat: "warn", Izin: "info", Sakit: "vio", Dinas: "teal", Alpa: "bad" }[s]);

export default function Piket() {
  const [tab, setTab] = useState("pantau");
  // Keep-alive: tab piket yang sudah dibuka tetap terpasang, datanya
  // tidak di-fetch ulang saat pindah antar tab.
  const [tabDikunjungi, setTabDikunjungi] = useState<string[]>(["pantau"]);
  useEffect(() => {
    setTabDikunjungi((d) => (d.includes(tab) ? d : [...d, tab]));
  }, [tab]);
  const [guru, setGuru] = useState<Guru[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const [g, k, j] = await Promise.all([
        ambilSemua(() => db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang,mata_pelajaran").order("nama_lengkap")),
        ambilSemua(() => db.from("kelas").select("id,nama_kelas").order("nama_kelas")),
        ambilSemua(() => db.from("jadwal_pelajaran").select("*").order("hari").order("jam_mulai")),
      ]);
      setGuru(g);
      setKelas(k);
      setJadwal(j);
    } catch (e: any) {
      setMsg(
        /jadwal_pelajaran|relation|does not exist/i.test(e.message || "")
          ? "Tabel jadwal belum ada. Jalankan dulu supabase/piket.sql di Supabase SQL Editor."
          : e.message || "Gagal memuat data.",
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  return (
    <section className="studentsPage piket">
      <div className="titleRow">
        <div>
          <h2>Piket guru</h2>
          <p className="muted">Pantau kehadiran guru sesuai jadwal pelajaran dan lihat rekap setiap bulan.</p>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <NavTabs
        tabs={[
          { key: "pantau", label: "Pantau kehadiran" },
          { key: "jadwal", label: "Jadwal pelajaran" },
          { key: "rekap", label: "Rekap bulanan" },
        ]}
        value={tab}
        onChange={setTab}
        label="Bagian piket"
      />

      <div className="view">
        {tabDikunjungi.includes("pantau") && (
          <div style={{ display: tab === "pantau" ? undefined : "none" }}>
            <Pantau guru={guru} jadwal={jadwal} kelas={kelas} loading={loading} setMsg={setMsg} />
          </div>
        )}
        {tabDikunjungi.includes("jadwal") && (
          <div style={{ display: tab === "jadwal" ? undefined : "none" }}>
            <JadwalPelajaran guru={guru} kelas={kelas} jadwal={jadwal} reload={muat} setMsg={setMsg} />
          </div>
        )}
        {tabDikunjungi.includes("rekap") && (
          <div style={{ display: tab === "rekap" ? undefined : "none" }}>
            <Rekap guru={guru} jadwal={jadwal} kelas={kelas} setMsg={setMsg} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ====================== PANTAU HARIAN ====================== */

function Pantau({ guru, jadwal, kelas, loading, setMsg }: { guru: Guru[]; jadwal: Jadwal[]; kelas: Kelas[]; loading: boolean; setMsg: (m: string) => void }) {
  const hariIni = iso(new Date());
  const [tanggal, setTanggal] = useState(hariIni);
  const [rec, setRec] = useState<Record<string, Hadir>>({});
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<"semua" | "berlangsung" | "belum">("semua");
  const [busy, setBusy] = useState(false);
  const uid = useRef<string | null>(null);

  useEffect(() => {
    db.auth.getUser().then(({ data }) => (uid.current = data.user?.id ?? null));
  }, []);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  useEffect(() => {
    let batal = false;
    setBusy(true);
    db.from("kehadiran_guru")
      .select("*")
      .eq("tanggal", tanggal)
      .then(({ data, error }) => {
        if (batal) return;
        setBusy(false);
        if (error) return setMsg(error.message);
        const m: Record<string, Hadir> = {};
        (data ?? []).forEach((r: any) => r.jadwal_id && (m[r.jadwal_id] = r));
        setRec(m);
      });
    return () => {
      batal = true;
    };
  }, [tanggal, setMsg]);

  const baris = useMemo(
    () =>
      jadwal
        .filter((j) => j.aktif && j.hari === hariDari(tanggal))
        .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai) || (guruMap.get(a.guru_id)?.nama_lengkap ?? "").localeCompare(guruMap.get(b.guru_id)?.nama_lengkap ?? "")),
    [jadwal, tanggal, guruMap],
  );

  const berlangsung = (j: Jadwal) => tanggal === hariIni && hm(j.jam_mulai) <= sekarang() && sekarang() < hm(j.jam_selesai);

  const tampil = baris.filter((j) => {
    const g = guruMap.get(j.guru_id);
    const cocok = (namaGuru(g) + " " + j.mata_pelajaran + " " + (kelasMap.get(j.kelas_id ?? "") ?? "")).toLowerCase().includes(q.toLowerCase());
    if (!cocok) return false;
    if (saring === "berlangsung") return berlangsung(j);
    if (saring === "belum") return !rec[j.id];
    return true;
  });

  const hitung = (s: Status) => baris.filter((j) => rec[j.id]?.status === s).length;
  const belum = baris.filter((j) => !rec[j.id]).length;

  async function simpan(items: { j: Jadwal; status: Status; keterangan?: string | null; jam_datang?: string | null }[]) {
    if (!items.length) return;
    const payload = items.map(({ j, status, keterangan, jam_datang }) => {
      const lama = rec[j.id];
      return {
        tanggal,
        jadwal_id: j.id,
        guru_id: j.guru_id,
        status,
        jam_datang: status === "Terlambat" ? (jam_datang ?? lama?.jam_datang ?? sekarang()) : null,
        keterangan: keterangan !== undefined ? keterangan : (lama?.keterangan ?? null),
        dicatat_oleh: uid.current,
        updated_at: new Date().toISOString(),
      };
    });
    const { data, error } = await db.from("kehadiran_guru").upsert(payload, { onConflict: "tanggal,jadwal_id" }).select();
    if (error) return setMsg("Gagal menyimpan: " + error.message);
    setRec((r) => {
      const n = { ...r };
      (data ?? []).forEach((x: any) => x.jadwal_id && (n[x.jadwal_id] = x));
      return n;
    });
  }

  async function kosongkan(j: Jadwal) {
    const r = rec[j.id];
    if (!r) return;
    const { error } = await db.from("kehadiran_guru").delete().eq("id", r.id);
    if (error) return setMsg("Gagal mengosongkan: " + error.message);
    setRec((x) => {
      const n = { ...x };
      delete n[j.id];
      return n;
    });
  }

  const semuaHadir = () => simpan(baris.filter((j) => !rec[j.id]).map((j) => ({ j, status: "Hadir" as Status })));

  const keSemuaJamGuru = (j: Jadwal) => {
    const r = rec[j.id];
    if (!r) return;
    simpan(baris.filter((x) => x.guru_id === j.guru_id && x.id !== j.id).map((x) => ({ j: x, status: r.status, keterangan: r.keterangan })));
  };

  return (
    <div className="studentPanel">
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
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru, mapel, atau kelas" aria-label="Cari" />
        </div>
        <Button variant="primary" onClick={semuaHadir} disabled={!belum}>
          <CheckCheck size={16} aria-hidden="true" />
          Tandai semua hadir
        </Button>
      </div>

      <p className="pkTitle">{tglPanjang(tanggal)}</p>

      <div className="pkSummary" aria-label="Ringkasan hari ini">
        <span className="sum"><b>{baris.length}</b> jam mengajar</span>
        {STATUS.map((s) => (
          <span className={"sum t-" + tone(s)} key={s}>
            <b>{hitung(s)}</b> {s.toLowerCase()}
          </span>
        ))}
        <span className="sum"><b>{belum}</b> belum dicatat</span>
      </div>

      <div className="rombelFilter" role="group" aria-label="Saring jam mengajar">
        {([["semua", "Semua jam"], ["berlangsung", "Sedang berlangsung"], ["belum", "Belum dicatat"]] as const).map(([k, l]) => (
          <button key={k} type="button" className={saring === k ? "rombel on" : "rombel"} aria-pressed={saring === k} onClick={() => setSaring(k)}>
            {l}
          </button>
        ))}
      </div>

      {loading || busy ? (
        <p className="muted">Memuat...</p>
      ) : baris.length === 0 ? (
        <div className="emptyRow">
          Tidak ada jadwal mengajar pada hari {HARI[hariDari(tanggal)]}. Atur di tab Jadwal pelajaran.
        </div>
      ) : tampil.length === 0 ? (
        <div className="emptyRow">Tidak ada jam yang cocok dengan saringan.</div>
      ) : (
        <div className="pkList">
          {tampil.map((j) => {
            const r = rec[j.id];
            const live = berlangsung(j);
            return (
              <div className={"pkRow" + (live ? " live" : "")} key={j.id}>
                <div className="pkTime">
                  <b>{j.jam_ke ? `Jam ${j.jam_ke}` : "Jam"}</b>
                  <span>
                    {hm(j.jam_mulai)} - {hm(j.jam_selesai)}
                  </span>
                  {live && <em>Berlangsung</em>}
                </div>
                <div className="pkInfo">
                  <b>{namaGuru(guruMap.get(j.guru_id))}</b>
                  <span>
                    {j.mata_pelajaran}
                    {j.kelas_id ? ` | Kelas ${kelasMap.get(j.kelas_id) ?? "-"}` : ""}
                  </span>
                </div>
                <div className="pkStatus" role="group" aria-label="Status kehadiran">
                  {STATUS.map((s) => (
                    <button key={s} type="button" className={`pk t-${tone(s)}` + (r?.status === s ? " on" : "")} aria-pressed={r?.status === s} onClick={() => simpan([{ j, status: s }])}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="pkNote">
                  {r?.status === "Terlambat" && (
                    <input type="time" aria-label="Jam datang" value={hm(r.jam_datang)} onChange={(e) => simpan([{ j, status: "Terlambat", jam_datang: e.target.value || null }])} />
                  )}
                  <input
                    key={r?.id + ":" + (r?.keterangan ?? "")}
                    disabled={!r}
                    defaultValue={r?.keterangan ?? ""}
                    placeholder={r ? "Keterangan (opsional)" : "Pilih status dulu"}
                    aria-label="Keterangan"
                    onBlur={(e) => r && e.target.value !== (r.keterangan ?? "") && simpan([{ j, status: r.status, keterangan: e.target.value || null }])}
                  />
                  {r && ["Izin", "Sakit", "Dinas", "Alpa"].includes(r.status) && baris.filter((x) => x.guru_id === j.guru_id).length > 1 && (
                    <button type="button" className="linkBtn" onClick={() => keSemuaJamGuru(j)}>
                      Terapkan ke semua jam guru ini
                    </button>
                  )}
                  {r && (
                    <button type="button" className="iconBtn" onClick={() => kosongkan(j)} aria-label="Kosongkan status" title="Kosongkan">
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ====================== JADWAL PELAJARAN ====================== */

const kosong = { id: "", hari: "1", jam_ke: "", jam_mulai: "07:00", jam_selesai: "07:40", kelas_id: "", guru_id: "", mata_pelajaran: "" };

function JadwalPelajaran({ guru, kelas, jadwal, reload, setMsg }: { guru: Guru[]; kelas: Kelas[]; jadwal: Jadwal[]; reload: () => void; setMsg: (m: string) => void }) {
  const [hari, setHari] = useState(0);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(kosong);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [impor, setImpor] = useState(false);
  const [simpanBusy, setSimpanBusy] = useState(false);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  const tampil = jadwal.filter((j) => {
    if (hari && j.hari !== hari) return false;
    return (namaGuru(guruMap.get(j.guru_id)) + " " + j.mata_pelajaran + " " + (kelasMap.get(j.kelas_id ?? "") ?? "")).toLowerCase().includes(q.toLowerCase());
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function baru() {
    setForm({ ...kosong, hari: String(hari || 1) });
    setModal(true);
  }
  function ubah(j: Jadwal) {
    setForm({
      id: j.id,
      hari: String(j.hari),
      jam_ke: j.jam_ke ? String(j.jam_ke) : "",
      jam_mulai: hm(j.jam_mulai),
      jam_selesai: hm(j.jam_selesai),
      kelas_id: j.kelas_id ?? "",
      guru_id: j.guru_id,
      mata_pelajaran: j.mata_pelajaran,
    });
    setModal(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!form.guru_id) return setMsg("Pilih guru terlebih dahulu.");
    if (form.jam_selesai <= form.jam_mulai) return setMsg("Jam selesai harus setelah jam mulai.");
    setSimpanBusy(true);
    const data = {
      hari: Number(form.hari),
      jam_ke: form.jam_ke ? Number(form.jam_ke) : null,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai,
      kelas_id: form.kelas_id || null,
      guru_id: form.guru_id,
      mata_pelajaran: form.mata_pelajaran.trim(),
    };
    const { error } = form.id ? await db.from("jadwal_pelajaran").update(data).eq("id", form.id) : await db.from("jadwal_pelajaran").insert(data);
    setSimpanBusy(false);
    if (error) return setMsg("Gagal menyimpan jadwal: " + error.message);
    setModal(false);
    setMsg(form.id ? "Jadwal diperbarui." : "Jadwal ditambahkan.");
    reload();
  }

  async function hapus() {
    if (!hapusId) return;
    const { error } = await db.from("jadwal_pelajaran").delete().eq("id", hapusId);
    setHapusId(null);
    if (error) return setMsg("Gagal menghapus: " + error.message);
    setMsg("Jadwal dihapus.");
    reload();
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru, mapel, atau kelas" aria-label="Cari jadwal" />
        </div>
        <Button variant="secondary" onClick={() => setImpor(true)}>
          <Upload size={16} aria-hidden="true" />
          Impor Excel
        </Button>
        <Button variant="primary" onClick={baru}>
          <Plus size={16} aria-hidden="true" />
          Tambah jadwal
        </Button>
      </div>

      <div className="rombelFilter" role="group" aria-label="Saring hari">
        {[0, 1, 2, 3, 4, 5, 6].map((h) => (
          <button key={h} type="button" className={hari === h ? "rombel on" : "rombel"} aria-pressed={hari === h} onClick={() => setHari(h)}>
            {h ? HARI[h] : "Semua hari"}
            <span>{jadwal.filter((j) => !h || j.hari === h).length}</span>
          </button>
        ))}
      </div>

      <div className="studentTable">
        <table>
          <thead>
            <tr>
              <th>Hari</th>
              <th>Jam</th>
              <th>Guru</th>
              <th>Mata pelajaran</th>
              <th>Kelas</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((j) => (
              <tr key={j.id}>
                <td>{HARI[j.hari]}</td>
                <td>
                  {j.jam_ke ? `Jam ${j.jam_ke} | ` : ""}
                  {hm(j.jam_mulai)} - {hm(j.jam_selesai)}
                </td>
                <td>{namaGuru(guruMap.get(j.guru_id))}</td>
                <td>{j.mata_pelajaran}</td>
                <td>{kelasMap.get(j.kelas_id ?? "") ?? "-"}</td>
                <td>
                  <div className="rowActions">
                    <button className="editBtn" onClick={() => ubah(j)} aria-label="Ubah jadwal">
                      <Pencil size={15} />
                    </button>
                    <button className="editBtn dangerBtn" onClick={() => setHapusId(j.id)} aria-label="Hapus jadwal">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {tampil.length === 0 && (
              <tr>
                <td colSpan={6} className="emptyRow">
                  Belum ada jadwal. Tambahkan satu per satu atau impor dari Excel.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={modal} onOpenChange={setModal}>
        <DialogContent title={form.id ? "Ubah jadwal" : "Tambah jadwal"} description="Satu baris mewakili satu jam mengajar seorang guru." style={{ width: "min(calc(100vw - 32px), 560px)" }}>
          <form onSubmit={simpan} className="formStack">
            <Select label="Hari" required value={form.hari} onValueChange={(v) => set("hari", v)} options={[1, 2, 3, 4, 5, 6].map((h) => ({ value: String(h), label: HARI[h] }))} />
            <div className="formRow3">
              <Input label="Jam ke" type="number" min={1} value={form.jam_ke} onChange={(e) => set("jam_ke", e.target.value)} />
              <Input label="Mulai" type="time" required value={form.jam_mulai} onChange={(e) => set("jam_mulai", e.target.value)} />
              <Input label="Selesai" type="time" required value={form.jam_selesai} onChange={(e) => set("jam_selesai", e.target.value)} />
            </div>
            <Combobox
              label="Guru *"
              required
              placeholder="Ketik nama guru"
              value={form.guru_id}
              onChange={(v) => {
                set("guru_id", v);
                const g = guruMap.get(v);
                if (g?.mata_pelajaran && !form.mata_pelajaran) set("mata_pelajaran", g.mata_pelajaran);
              }}
              options={guru.map((g) => ({ value: g.id, label: namaGuru(g) }))}
            />
            <Input label="Mata pelajaran" required value={form.mata_pelajaran} onChange={(e) => set("mata_pelajaran", e.target.value)} />
            <Combobox label="Kelas" placeholder="Ketik nama kelas" value={form.kelas_id} onChange={(v) => set("kelas_id", v)} options={kelas.map((k) => ({ value: k.id, label: k.nama_kelas }))} />
            <div className="actions">
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={simpanBusy}>
                Simpan jadwal
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!hapusId} onOpenChange={(o) => !o && setHapusId(null)}>
        <DialogContent title="Hapus jadwal ini?" description="Catatan kehadiran yang terkait jadwal ini ikut terhapus.">
          <div className="actions" style={{ marginTop: 0 }}>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button variant="danger" onClick={hapus}>
              Hapus jadwal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {impor && <ImporJadwal guru={guru} kelas={kelas} jumlahLama={jadwal.length} onClose={() => setImpor(false)} onDone={reload} setMsg={setMsg} />}
    </div>
  );
}

function ImporJadwal({ guru, kelas, jumlahLama, onClose, onDone, setMsg }: { guru: Guru[]; kelas: Kelas[]; jumlahLama: number; onClose: () => void; onDone: () => void; setMsg: (m: string) => void }) {
  const [baris, setBaris] = useState<any[]>([]);
  const [gagal, setGagal] = useState<string[]>([]);
  const [ganti, setGanti] = useState(false);
  const [busy, setBusy] = useState(false);

  async function templat() {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.aoa_to_sheet([
      ["Hari", "Jam ke", "Mulai", "Selesai", "Kelas", "Mata pelajaran", "Guru"],
      ["Senin", 1, "07:00", "07:40", "7A", "Matematika", guru[0]?.nama_lengkap ?? "Nama guru"],
      ["Senin", 2, "07:40", "08:20", "7B", "Matematika", guru[0]?.nama_lengkap ?? "Nama guru"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Jadwal");
    XLSX.writeFile(wb, "template_jadwal_pelajaran.xlsx");
  }

  const waktu = (v: any) => {
    if (typeof v === "number") {
      const m = Math.round(v * 24 * 60);
      return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
    }
    const m = String(v ?? "").match(/(\d{1,2})[.:](\d{2})/);
    return m ? `${pad(Number(m[1]))}:${m[2]}` : "";
  };

  async function baca(f: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
    const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
    const head = (aoa[0] ?? []).map(norm);
    const col = (...n: string[]) => head.findIndex((h) => n.some((x) => h.includes(x)));
    const c = { hari: col("hari"), jam: col("jamke", "jam"), mulai: col("mulai"), selesai: col("selesai"), kelas: col("kelas"), mapel: col("mapel", "matapelajaran"), guru: col("guru", "nama") };
    const ok: any[] = [];
    const bad: string[] = [];
    aoa.slice(1).forEach((r, i) => {
      if (r.every((x) => x === "" || x == null)) return;
      const no = i + 2;
      const hr = HARI.findIndex((h) => h && norm(h) === norm(r[c.hari]));
      const mulai = waktu(r[c.mulai]);
      const selesai = waktu(r[c.selesai]);
      const ng = norm(r[c.guru]);
      const g = guru.find((x) => norm(x.nama_lengkap) === ng) ?? guru.find((x) => ng && (norm(namaGuru(x)).includes(ng) || ng.includes(norm(x.nama_lengkap))));
      const kl = c.kelas >= 0 && r[c.kelas] !== "" ? kelas.find((k) => norm(k.nama_kelas) === norm(r[c.kelas])) : null;
      if (hr < 1) return bad.push(`Baris ${no}: hari tidak dikenali`);
      if (!mulai || !selesai) return bad.push(`Baris ${no}: jam mulai atau selesai tidak terbaca`);
      if (!g) return bad.push(`Baris ${no}: guru "${r[c.guru]}" tidak ditemukan di Data Guru`);
      if (c.kelas >= 0 && r[c.kelas] !== "" && !kl) return bad.push(`Baris ${no}: kelas "${r[c.kelas]}" tidak ditemukan`);
      ok.push({
        hari: hr,
        jam_ke: r[c.jam] !== "" && !isNaN(Number(r[c.jam])) ? Number(r[c.jam]) : null,
        jam_mulai: mulai,
        jam_selesai: selesai,
        kelas_id: kl?.id ?? null,
        guru_id: g.id,
        mata_pelajaran: String(r[c.mapel] ?? "").trim() || g.mata_pelajaran || "-",
      });
    });
    setBaris(ok);
    setGagal(bad);
  }

  async function jalankan() {
    setBusy(true);
    if (ganti) {
      const { error } = await db.from("jadwal_pelajaran").delete().not("id", "is", null);
      if (error) {
        setBusy(false);
        return setMsg("Gagal mengosongkan jadwal lama: " + error.message);
      }
    }
    for (let i = 0; i < baris.length; i += 200) {
      const { error } = await db.from("jadwal_pelajaran").insert(baris.slice(i, i + 200));
      if (error) {
        setBusy(false);
        return setMsg("Gagal mengimpor: " + error.message);
      }
    }
    setBusy(false);
    setMsg(`${baris.length} jam mengajar berhasil diimpor.`);
    onDone();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Impor jadwal pelajaran" description="Kolom: Hari, Jam ke, Mulai, Selesai, Kelas, Mata pelajaran, Guru." style={{ width: "min(calc(100vw - 32px), 620px)" }}>
        <div className="formStack">
          <div className="rowActions">
            <Button variant="secondary" onClick={templat}>
              <Download size={16} aria-hidden="true" />
              Unduh templat
            </Button>
            <input type="file" accept=".xlsx,.xls,.csv" aria-label="Pilih berkas Excel" onChange={(e) => e.target.files?.[0] && baca(e.target.files[0])} />
          </div>
          {(baris.length > 0 || gagal.length > 0) && (
            <p>
              <b>{baris.length}</b> baris siap diimpor{gagal.length ? `, ${gagal.length} dilewati.` : "."}
            </p>
          )}
          {gagal.length > 0 && (
            <ul className="importErr">
              {gagal.slice(0, 8).map((g) => (
                <li key={g}>{g}</li>
              ))}
              {gagal.length > 8 && <li>dan {gagal.length - 8} lainnya</li>}
            </ul>
          )}
          {jumlahLama > 0 && (
            <label className="checkRow">
              <input type="checkbox" checked={ganti} onChange={(e) => setGanti(e.target.checked)} />
              Hapus {jumlahLama} jadwal lama terlebih dahulu (catatan kehadiran terkait ikut terhapus)
            </label>
          )}
          <div className="actions">
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button variant="primary" onClick={jalankan} loading={busy} disabled={!baris.length}>
              Impor {baris.length} jadwal
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ====================== REKAP BULANAN ====================== */

function Rekap({ guru, jadwal, kelas, setMsg }: { guru: Guru[]; jadwal: Jadwal[]; kelas: Kelas[]; setMsg: (m: string) => void }) {
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7));
  const [data, setData] = useState<Hadir[]>([]);
  const [q, setQ] = useState("");
  const [buka, setBuka] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const jadwalMap = useMemo(() => new Map(jadwal.map((j) => [j.id, j])), [jadwal]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  const [th, bl] = bulan.split("-").map(Number);
  const judul = `${BULAN[bl - 1]} ${th}`;

  useEffect(() => {
    let batal = false;
    setBusy(true);
    const awal = `${bulan}-01`;
    const akhir = iso(new Date(th, bl, 1));
    ambilSemua(() => db.from("kehadiran_guru").select("*").gte("tanggal", awal).lt("tanggal", akhir).order("tanggal"))
      .then((d) => !batal && setData(d))
      .catch((e) => !batal && setMsg(e.message))
      .finally(() => !batal && setBusy(false));
    return () => {
      batal = true;
    };
  }, [bulan, th, bl, setMsg]);

  const rekap = useMemo(() => {
    // Hari yang tidak punya satu pun catatan dianggap libur / piket tidak bertugas.
    const hariAktif = [...new Set(data.map((d) => d.tanggal))];
    const terjadwal = new Map<string, number>();
    hariAktif.forEach((t) => {
      jadwal.filter((j) => j.aktif && j.hari === hariDari(t)).forEach((j) => terjadwal.set(j.guru_id, (terjadwal.get(j.guru_id) ?? 0) + 1));
    });
    const ids = new Set<string>([...data.map((d) => d.guru_id), ...terjadwal.keys()]);
    return [...ids]
      .map((id) => {
        const rows = data.filter((d) => d.guru_id === id);
        const n = Object.fromEntries(STATUS.map((s) => [s, rows.filter((r) => r.status === s).length])) as Record<Status, number>;
        const tercatat = rows.length;
        const jt = terjadwal.get(id) ?? tercatat;
        return {
          id,
          nama: namaGuru(guruMap.get(id)),
          rows,
          n,
          tercatat,
          jt,
          belum: Math.max(0, jt - tercatat),
          persen: tercatat ? Math.round(((n.Hadir + n.Terlambat) / tercatat) * 100) : 0,
        };
      })
      .filter((r) => r.nama.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data, jadwal, guruMap, q]);

  const detail = (r: Hadir) => {
    const j = r.jadwal_id ? jadwalMap.get(r.jadwal_id) : null;
    return {
      tanggal: r.tanggal,
      jam: j ? `${hm(j.jam_mulai)} - ${hm(j.jam_selesai)}` : "-",
      kelas: j?.kelas_id ? (kelasMap.get(j.kelas_id) ?? "-") : "-",
      mapel: j?.mata_pelajaran ?? "-",
    };
  };

  async function excel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["No", "Guru", "Jam terjadwal", ...STATUS, "Belum dicatat", "% hadir"],
        ...rekap.map((r, i) => [i + 1, r.nama, r.jt, ...STATUS.map((s) => r.n[s]), r.belum, r.persen / 100]),
      ]),
      "Rekap",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Tanggal", "Guru", "Jam", "Kelas", "Mata pelajaran", "Status", "Jam datang", "Keterangan"],
        ...rekap.flatMap((r) =>
          r.rows.map((x) => {
            const d = detail(x);
            return [d.tanggal, r.nama, d.jam, d.kelas, d.mapel, x.status, hm(x.jam_datang), x.keterangan ?? ""];
          }),
        ),
      ]),
      "Detail",
    );
    XLSX.writeFile(wb, `rekap_kehadiran_guru_${bulan}.xlsx`);
  }

  function cetak() {
    const css = `table.rk{border-collapse:collapse;width:100%;font-size:10pt;margin-top:10px}table.rk th,table.rk td{border:1px solid #000;padding:4px 6px;text-align:center}table.rk td.l{text-align:left}table.rk th{background:#eee}`;
    const body = `<div class="judul">REKAPITULASI KEHADIRAN GURU</div><div class="nomor">Bulan ${esc(judul)}</div>
<table class="rk"><thead><tr><th>No</th><th>Nama guru</th><th>Jam terjadwal</th>${STATUS.map((s) => `<th>${s}</th>`).join("")}<th>Belum dicatat</th><th>% hadir</th></tr></thead><tbody>
${rekap.map((r, i) => `<tr><td>${i + 1}</td><td class="l">${esc(r.nama)}</td><td>${r.jt}</td>${STATUS.map((s) => `<td>${r.n[s]}</td>`).join("")}<td>${r.belum}</td><td>${r.persen}%</td></tr>`).join("")}
</tbody></table>
<p style="font-size:10pt;margin-top:10px">Persen hadir = (Hadir + Terlambat) dibagi jam yang dicatat. Hari tanpa catatan piket dianggap libur.</p>`;
    bukaCetak(`Rekap Kehadiran Guru ${judul}`, body, css);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru" aria-label="Cari guru" />
        </div>
        <Button variant="secondary" onClick={excel} disabled={!rekap.length}>
          <Download size={16} aria-hidden="true" />
          Excel
        </Button>
        <Button variant="primary" onClick={cetak} disabled={!rekap.length}>
          <Printer size={16} aria-hidden="true" />
          Cetak rekap
        </Button>
      </div>

      <p className="pkTitle">Rekap kehadiran guru, {judul}</p>

      <div className="studentTable">
        <table className="rekapTable">
          <thead>
            <tr>
              <th>Guru</th>
              <th>Jam</th>
              {STATUS.map((s) => (
                <th key={s}>{s}</th>
              ))}
              <th>Belum</th>
              <th>% hadir</th>
              <th aria-label="Rincian" />
            </tr>
          </thead>
          <tbody>
            {busy && (
              <tr>
                <td colSpan={11} className="emptyRow">
                  Memuat...
                </td>
              </tr>
            )}
            {!busy &&
              rekap.map((r) => (
                <FragmentRow key={r.id} r={r} buka={buka === r.id} toggle={() => setBuka(buka === r.id ? null : r.id)} detail={detail} />
              ))}
            {!busy && rekap.length === 0 && (
              <tr>
                <td colSpan={11} className="emptyRow">
                  Belum ada catatan kehadiran pada bulan ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FragmentRow({ r, buka, toggle, detail }: { r: any; buka: boolean; toggle: () => void; detail: (x: Hadir) => any }) {
  return (
    <>
      <tr>
        <td>
          <b>{r.nama}</b>
        </td>
        <td>{r.jt}</td>
        {STATUS.map((s) => (
          <td key={s} className={r.n[s] ? "t-" + tone(s) : "zero"}>
            {r.n[s]}
          </td>
        ))}
        <td className={r.belum ? "t-warn" : "zero"}>{r.belum}</td>
        <td>
          <span className={"pct " + (r.persen >= 90 ? "t-ok" : r.persen >= 75 ? "t-warn" : "t-bad")}>{r.persen}%</span>
        </td>
        <td>
          <button className="iconBtn" onClick={toggle} aria-expanded={buka} aria-label={`Rincian ${r.nama}`}>
            <ChevronDown size={16} style={{ transform: buka ? "rotate(180deg)" : "none", transition: "transform 220ms" }} />
          </button>
        </td>
      </tr>
      {buka && (
        <tr className="detailRow">
          <td colSpan={11}>
            {r.rows.length === 0 ? (
              <span className="muted">Belum ada catatan.</span>
            ) : (
              <ul className="detailList">
                {r.rows.map((x: Hadir) => {
                  const d = detail(x);
                  return (
                    <li key={x.id}>
                      <span>{d.tanggal.split("-").reverse().join("/")}</span>
                      <span>{d.jam}</span>
                      <span>
                        {d.mapel} | {d.kelas}
                      </span>
                      <b className={"t-" + tone(x.status)}>{x.status}</b>
                      <span className="muted">{[x.status === "Terlambat" && x.jam_datang ? "datang " + hm(x.jam_datang) : "", x.keterangan].filter(Boolean).join(" | ")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
