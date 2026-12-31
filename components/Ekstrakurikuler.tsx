"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, Plus, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import Combobox from "./Combobox";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";
import { catat } from "../lib/log";

const db = supabase();

type Eskul = { id: string; nama: string; urut: number; aktif: boolean };
type Siswa = { id: string; nama_lengkap: string; kelas_nama?: string | null };
type Guru = { id: string; nama_lengkap: string; gelar_depan?: string | null; gelar_belakang?: string | null };
type Status = "Hadir" | "Izin" | "Sakit" | "Alpa";
type Orang = { id: string; nama: string; sub?: string };

const STATUS: Status[] = ["Hadir", "Izin", "Sakit", "Alpa"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tglPanjang = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};
const namaGuru = (g?: Guru | null) =>
  g ? [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "") : "(guru dihapus)";
const tone = (s: Status) => ({ Hadir: "ok", Izin: "info", Sakit: "vio", Alpa: "bad" }[s]);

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

export default function Ekstrakurikuler() {
  const [tab, setTab] = useState("absen-siswa");
  const [eskul, setEskul] = useState<Eskul[]>([]);
  const [pembina, setPembina] = useState<{ eskul_id: string; guru_id: string }[]>([]);
  const [anggota, setAnggota] = useState<{ eskul_id: string; siswa_id: string }[]>([]);
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [guru, setGuru] = useState<Guru[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const ulang = useCallback(() => setReload((r) => r + 1), []);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const [e, p, a, s, g] = await Promise.all([
        ambilSemua(() => db.from("eskul").select("id,nama,urut,aktif").order("urut")),
        ambilSemua(() => db.from("eskul_pembina").select("eskul_id,guru_id")),
        ambilSemua(() => db.from("eskul_anggota").select("eskul_id,siswa_id")),
        ambilSemua(() => db.from("siswa").select("id,nama_lengkap,kelas(nama_kelas)").order("nama_lengkap")),
        ambilSemua(() => db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang").order("nama_lengkap")),
      ]);
      setEskul(e);
      setPembina(p);
      setAnggota(a);
      setSiswa(
        s.map((x: any) => ({
          id: x.id,
          nama_lengkap: x.nama_lengkap,
          kelas_nama: Array.isArray(x.kelas) ? x.kelas[0]?.nama_kelas : x.kelas?.nama_kelas,
        })),
      );
      setGuru(g);
    } catch (e: any) {
      setMsg(/eskul|does not exist/i.test(e.message || "") ? "Tabel ekstrakurikuler belum ada. Jalankan supabase/ekstrakurikuler.sql di Supabase SQL Editor." : e.message || "Gagal memuat data.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    muat();
  }, [muat, reload]);

  const siswaMap = useMemo(() => new Map(siswa.map((s) => [s.id, s])), [siswa]);
  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  // anggota siswa dan pembina per eskul, sudah diurutkan
  const daftarSiswa = useCallback(
    (id: string): Orang[] =>
      anggota
        .filter((a) => a.eskul_id === id)
        .map((a) => siswaMap.get(a.siswa_id))
        .filter(Boolean)
        .map((s: any) => ({ id: s.id, nama: s.nama_lengkap, sub: s.kelas_nama ? `Kelas ${s.kelas_nama}` : "" }))
        .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    [anggota, siswaMap],
  );
  const daftarPembina = useCallback(
    (id: string): Orang[] =>
      pembina
        .filter((p) => p.eskul_id === id)
        .map((p) => guruMap.get(p.guru_id))
        .filter(Boolean)
        .map((g: any) => ({ id: g.id, nama: namaGuru(g), sub: "Pembina" })),
    [pembina, guruMap],
  );

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>Ekstrakurikuler</h2>
          <p className="muted">Absen siswa dan pembina per eskul, kelola anggota, dan rekap bulanan.</p>
        </div>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <NavTabs
        tabs={[
          { key: "absen-siswa", label: "Absen siswa" },
          { key: "absen-pembina", label: "Absen pembina" },
          { key: "kelola", label: "Kelola eskul" },
          { key: "rekap", label: "Rekap" },
        ]}
        value={tab}
        onChange={setTab}
        label="Bagian ekstrakurikuler"
      />

      <div className="view" key={tab}>
        {loading ? (
          <p className="muted">Memuat...</p>
        ) : tab === "absen-siswa" ? (
          <AbsenPanel mode="siswa" eskul={eskul} daftar={daftarSiswa} setMsg={setMsg} />
        ) : tab === "absen-pembina" ? (
          <AbsenPanel mode="pembina" eskul={eskul} daftar={daftarPembina} setMsg={setMsg} />
        ) : tab === "kelola" ? (
          <Kelola eskul={eskul} pembina={pembina} anggota={anggota} siswa={siswa} guru={guru} daftarSiswa={daftarSiswa} ulang={ulang} setMsg={setMsg} />
        ) : (
          <Rekap eskul={eskul} daftarSiswa={daftarSiswa} daftarPembina={daftarPembina} setMsg={setMsg} />
        )}
      </div>
    </section>
  );
}

/* ====================== ABSEN (SISWA / PEMBINA) ====================== */

function AbsenPanel({ mode, eskul, daftar, setMsg }: { mode: "siswa" | "pembina"; eskul: Eskul[]; daftar: (id: string) => Orang[]; setMsg: (m: string) => void }) {
  const [pilih, setPilih] = useState("");
  const [tanggal, setTanggal] = useState(iso(new Date()));
  const [rec, setRec] = useState<Record<string, { status: Status; keterangan: string | null }>>({});
  const [busy, setBusy] = useState(false);

  const aktifId = pilih || eskul[0]?.id || "";
  const namaEskul = eskul.find((e) => e.id === aktifId)?.nama ?? "";
  const tabel = mode === "siswa" ? "eskul_absen_siswa" : "eskul_absen_pembina";
  const kolom = mode === "siswa" ? "siswa_id" : "guru_id";
  const orang = aktifId ? daftar(aktifId) : [];
  const namaOrang = (id: string) => orang.find((o) => o.id === id)?.nama ?? "";

  useEffect(() => {
    if (!aktifId) return;
    let batal = false;
    db.from(tabel)
      .select(`${kolom},status,keterangan`)
      .eq("eskul_id", aktifId)
      .eq("tanggal", tanggal)
      .then(({ data, error }) => {
        if (batal) return;
        if (error) return setMsg(error.message);
        const m: Record<string, { status: Status; keterangan: string | null }> = {};
        (data ?? []).forEach((x: any) => (m[x[kolom]] = { status: x.status, keterangan: x.keterangan }));
        setRec(m);
      });
    return () => {
      batal = true;
    };
  }, [aktifId, tanggal, tabel, kolom, setMsg]);

  // status null = kosongkan
  async function tandai(id: string, status: Status | null, ket?: string | null) {
    const lama = rec[id];
    if (status === null) {
      const { error } = await db.from(tabel).delete().eq("eskul_id", aktifId).eq("tanggal", tanggal).eq(kolom, id);
      if (error) return setMsg(error.message);
      setRec((r) => {
        const n = { ...r };
        delete n[id];
        return n;
      });
      return;
    }
    const keterangan = ket !== undefined ? ket : (lama?.keterangan ?? null);
    const { error } = await db.from(tabel).upsert({ eskul_id: aktifId, tanggal, [kolom]: id, status, keterangan } as any, { onConflict: `eskul_id,tanggal,${kolom}` });
    if (error) return setMsg("Gagal menyimpan: " + error.message);
    setRec((r) => ({ ...r, [id]: { status, keterangan } }));
    catat(
      "Ekstrakurikuler",
      mode === "siswa" ? "Absen siswa eskul" : "Absen pembina eskul",
      `${namaEskul} | ${tglPanjang(tanggal)} | ${namaOrang(id)}: ${status}`,
    );
  }

  async function tandaiSemuaHadir() {
    const belum = orang.filter((o) => !rec[o.id]);
    if (!belum.length) return;
    setBusy(true);
    const rows = belum.map((o) => ({ eskul_id: aktifId, tanggal, [kolom]: o.id, status: "Hadir", keterangan: null }));
    const { error } = await db.from(tabel).upsert(rows as any, { onConflict: `eskul_id,tanggal,${kolom}` });
    setBusy(false);
    if (error) return setMsg("Gagal menyimpan: " + error.message);
    setRec((r) => {
      const n = { ...r };
      belum.forEach((o) => (n[o.id] = { status: "Hadir", keterangan: null }));
      return n;
    });
    catat("Ekstrakurikuler", mode === "siswa" ? "Absen siswa eskul" : "Absen pembina eskul", `${namaEskul} | ${tglPanjang(tanggal)} | tandai semua hadir (${belum.length} orang)`);
  }

  const hitung = (s: Status) => orang.filter((o) => rec[o.id]?.status === s).length;
  const belumCatat = orang.filter((o) => !rec[o.id]).length;

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <select className="selectInset" value={aktifId} onChange={(e) => setPilih(e.target.value)} aria-label="Pilih eskul">
          {eskul.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nama}
            </option>
          ))}
        </select>
        <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
        <div className="recess" />
        <Button variant="primary" onClick={tandaiSemuaHadir} disabled={!belumCatat || busy}>
          Tandai semua hadir
        </Button>
      </div>

      <p className="pkTitle">
        {mode === "siswa" ? "Absen siswa" : "Absen pembina"} {namaEskul}, {tglPanjang(tanggal)}
      </p>
      <div className="pkSummary">
        <span className="sum"><b>{orang.length}</b> {mode === "siswa" ? "siswa" : "pembina"}</span>
        {STATUS.map((s) => (
          <span className={"sum t-" + tone(s)} key={s}>
            <b>{hitung(s)}</b> {s.toLowerCase()}
          </span>
        ))}
        <span className="sum"><b>{belumCatat}</b> belum dicatat</span>
      </div>

      {orang.length === 0 ? (
        <div className="emptyRow">
          Belum ada {mode === "siswa" ? "anggota siswa" : "pembina"} di eskul ini. Atur di tab Kelola eskul.
        </div>
      ) : (
        <div className="pkList">
          {orang.map((o) => {
            const r = rec[o.id];
            return (
              <div className="pkRow" key={o.id}>
                <div className="pkInfo">
                  <b>{o.nama}</b>
                  {o.sub && <span>{o.sub}</span>}
                </div>
                <div className="pkStatus" role="group" aria-label={`Status ${o.nama}`}>
                  {STATUS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`pk t-${tone(s)}` + (r?.status === s ? " on" : "")}
                      aria-pressed={r?.status === s}
                      onClick={() => tandai(o.id, r?.status === s ? null : s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="pkNote">
                  <input
                    key={o.id + ":" + tanggal + ":" + (r?.keterangan ?? "")}
                    disabled={!r}
                    defaultValue={r?.keterangan ?? ""}
                    placeholder={r ? "Keterangan (opsional)" : "Pilih status dulu"}
                    aria-label="Keterangan"
                    onBlur={(e) => r && e.target.value !== (r.keterangan ?? "") && tandai(o.id, r.status, e.target.value || null)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ====================== KELOLA ESKUL ====================== */

function Kelola({
  eskul,
  pembina,
  anggota,
  siswa,
  guru,
  daftarSiswa,
  ulang,
  setMsg,
}: {
  eskul: Eskul[];
  pembina: { eskul_id: string; guru_id: string }[];
  anggota: { eskul_id: string; siswa_id: string }[];
  siswa: Siswa[];
  guru: Guru[];
  daftarSiswa: (id: string) => Orang[];
  ulang: () => void;
  setMsg: (m: string) => void;
}) {
  const [pilih, setPilih] = useState("");
  const [nama, setNama] = useState("");
  const aktifId = pilih || eskul[0]?.id || "";
  const terpilih = eskul.find((e) => e.id === aktifId);

  useEffect(() => {
    setNama(terpilih?.nama ?? "");
  }, [aktifId, terpilih?.nama]);

  const pembinaIds = new Set(pembina.filter((p) => p.eskul_id === aktifId).map((p) => p.guru_id));
  const anggotaIds = new Set(anggota.filter((a) => a.eskul_id === aktifId).map((a) => a.siswa_id));
  const anggotaList = daftarSiswa(aktifId);
  const pilihanSiswa = siswa
    .filter((s) => !anggotaIds.has(s.id))
    .map((s) => ({ value: s.id, label: s.nama_lengkap, hint: s.kelas_nama ? `Kelas ${s.kelas_nama}` : undefined }));

  async function simpanNama() {
    if (!aktifId || !nama.trim() || nama.trim() === terpilih?.nama) return;
    const { error } = await db.from("eskul").update({ nama: nama.trim() }).eq("id", aktifId);
    if (error) return setMsg("Gagal menyimpan nama: " + error.message);
    catat("Ekstrakurikuler", "Ubah nama eskul", nama.trim());
    ulang();
  }

  async function tambahEskul() {
    const urut = Math.max(0, ...eskul.map((e) => e.urut)) + 1;
    const { data, error } = await db.from("eskul").insert({ nama: `Eskul baru ${urut}`, urut }).select().single();
    if (error) return setMsg("Gagal menambah eskul: " + error.message);
    catat("Ekstrakurikuler", "Tambah eskul", data.nama);
    setPilih(data.id);
    ulang();
  }

  async function togglePembina(guruId: string, on: boolean) {
    const { error } = on
      ? await db.from("eskul_pembina").insert({ eskul_id: aktifId, guru_id: guruId })
      : await db.from("eskul_pembina").delete().eq("eskul_id", aktifId).eq("guru_id", guruId);
    if (error) return setMsg("Gagal mengubah pembina: " + error.message);
    catat("Ekstrakurikuler", on ? "Tambah pembina" : "Hapus pembina", `${terpilih?.nama ?? ""} | ${namaGuru(guru.find((g) => g.id === guruId))}`);
    ulang();
  }

  async function tambahAnggota(siswaId: string) {
    if (!siswaId) return;
    const { error } = await db.from("eskul_anggota").insert({ eskul_id: aktifId, siswa_id: siswaId });
    if (error) return setMsg("Gagal menambah anggota: " + error.message);
    const s = siswa.find((x) => x.id === siswaId);
    catat("Ekstrakurikuler", "Tambah anggota", `${terpilih?.nama ?? ""} | ${s?.nama_lengkap ?? ""}`);
    ulang();
  }

  async function hapusAnggota(siswaId: string) {
    const { error } = await db.from("eskul_anggota").delete().eq("eskul_id", aktifId).eq("siswa_id", siswaId);
    if (error) return setMsg("Gagal menghapus anggota: " + error.message);
    const s = siswa.find((x) => x.id === siswaId);
    catat("Ekstrakurikuler", "Hapus anggota", `${terpilih?.nama ?? ""} | ${s?.nama_lengkap ?? ""}`);
    ulang();
  }

  return (
    <div className="studentPanel gridSatuHP" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)", gap: 16, alignItems: "start" }}>
      <div>
        <div className="rombelFilter" role="group" aria-label="Pilih eskul" style={{ flexDirection: "column", alignItems: "stretch" }}>
          {eskul.map((e) => (
            <button key={e.id} type="button" className={e.id === aktifId ? "rombel on" : "rombel"} aria-pressed={e.id === aktifId} onClick={() => setPilih(e.id)} style={{ textAlign: "left" }}>
              {e.nama}
              <span>{anggota.filter((a) => a.eskul_id === e.id).length}</span>
            </button>
          ))}
        </div>
        <Button variant="secondary" onClick={tambahEskul} style={{ marginTop: 8 }}>
          <Plus size={16} aria-hidden="true" /> Tambah eskul
        </Button>
      </div>

      {terpilih && (
        <div style={{ display: "grid", gap: 14 }}>
          <div>
            <label className="muted" htmlFor="namaEskul">Nama eskul</label>
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <input id="namaEskul" className="selectInset" style={{ flex: 1 }} value={nama} onChange={(e) => setNama(e.target.value)} />
              <Button variant="primary" onClick={simpanNama} disabled={!nama.trim() || nama.trim() === terpilih.nama}>
                Simpan nama
              </Button>
            </div>
          </div>

          <div>
            <p className="muted" style={{ margin: "0 0 6px" }}>Pembina ({pembinaIds.size})</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "6px 12px", maxHeight: 220, overflowY: "auto" }}>
              {guru.map((g) => (
                <label key={g.id} style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={pembinaIds.has(g.id)} onChange={(e) => togglePembina(g.id, e.target.checked)} />
                  {namaGuru(g)}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="muted" style={{ margin: "0 0 6px" }}>Anggota siswa ({anggotaList.length})</p>
            <div style={{ marginBottom: 8 }}>
              <Combobox placeholder="Ketik nama siswa untuk menambah" value="" onChange={tambahAnggota} options={pilihanSiswa} />
            </div>
            {anggotaList.length === 0 ? (
              <p className="muted">Belum ada anggota.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4, maxHeight: 360, overflowY: "auto" }}>
                {anggotaList.map((o) => (
                  <li key={o.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border, #ddd)" }}>
                    <span>
                      {o.nama} {o.sub && <span className="muted">| {o.sub}</span>}
                    </span>
                    <button className="editBtn dangerBtn" onClick={() => hapusAnggota(o.id)} aria-label={`Keluarkan ${o.nama}`}>
                      <X size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ====================== REKAP ====================== */

function Rekap({
  eskul,
  daftarSiswa,
  daftarPembina,
  setMsg,
}: {
  eskul: Eskul[];
  daftarSiswa: (id: string) => Orang[];
  daftarPembina: (id: string) => Orang[];
  setMsg: (m: string) => void;
}) {
  const [pilih, setPilih] = useState("");
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7));
  const [data, setData] = useState<{ siswa: any[]; pembina: any[] }>({ siswa: [], pembina: [] });
  const [busy, setBusy] = useState(false);

  const aktifId = pilih || eskul[0]?.id || "";
  const namaEskul = eskul.find((e) => e.id === aktifId)?.nama ?? "";
  const [th, bl] = bulan.split("-").map(Number);
  const judul = `${BULAN[bl - 1]} ${th}`;

  useEffect(() => {
    if (!aktifId) return;
    let batal = false;
    setBusy(true);
    const awal = `${bulan}-01`;
    const akhir = iso(new Date(th, bl, 1));
    Promise.all([
      ambilSemua(() => db.from("eskul_absen_siswa").select("siswa_id,status,tanggal").eq("eskul_id", aktifId).gte("tanggal", awal).lt("tanggal", akhir)),
      ambilSemua(() => db.from("eskul_absen_pembina").select("guru_id,status,tanggal").eq("eskul_id", aktifId).gte("tanggal", awal).lt("tanggal", akhir)),
    ])
      .then(([s, p]) => {
        if (!batal) setData({ siswa: s, pembina: p });
      })
      .catch((e: any) => !batal && setMsg(e.message || "Gagal memuat rekap."))
      .finally(() => !batal && setBusy(false));
    return () => {
      batal = true;
    };
  }, [aktifId, bulan, th, bl, setMsg]);

  // baris rekap: hitung per orang; % hadir = hadir / jumlah pertemuan yang tercatat
  const hitung = (orang: Orang[], rows: any[], kolom: "siswa_id" | "guru_id") => {
    const pertemuan = new Set(rows.map((r) => r.tanggal)).size;
    return {
      pertemuan,
      baris: orang.map((o, i) => {
        const mine = rows.filter((r) => r[kolom] === o.id);
        const n = Object.fromEntries(STATUS.map((s) => [s, mine.filter((r) => r.status === s).length])) as Record<Status, number>;
        return { no: i + 1, nama: o.nama, sub: o.sub ?? "", n, persen: pertemuan ? Math.round((n.Hadir / pertemuan) * 100) : 0 };
      }),
    };
  };
  const rekapSiswa = useMemo(() => hitung(daftarSiswa(aktifId), data.siswa, "siswa_id"), [aktifId, data.siswa, daftarSiswa]);
  const rekapPembina = useMemo(() => hitung(daftarPembina(aktifId), data.pembina, "guru_id"), [aktifId, data.pembina, daftarPembina]);

  async function excel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const head = (label: string, pert: number) => [[`REKAP ABSEN ${label.toUpperCase()} ${namaEskul.toUpperCase()} - ${judul.toUpperCase()}`], [`Jumlah pertemuan tercatat: ${pert}`], [], ["No", "Nama", "Keterangan", ...STATUS, "% hadir"]];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ...head("siswa", rekapSiswa.pertemuan),
        ...rekapSiswa.baris.map((r) => [r.no, r.nama, r.sub, ...STATUS.map((s) => r.n[s]), r.persen / 100]),
      ]),
      "Siswa",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ...head("pembina", rekapPembina.pertemuan),
        ...rekapPembina.baris.map((r) => [r.no, r.nama, r.sub, ...STATUS.map((s) => r.n[s]), r.persen / 100]),
      ]),
      "Pembina",
    );
    XLSX.writeFile(wb, `rekap_ekskul_${namaEskul.replace(/\s+/g, "_")}_${bulan}.xlsx`);
  }

  function pdf() {
    const tabel = (r: typeof rekapSiswa) =>
      `<table class="rk"><thead><tr><th>No</th><th>Nama</th><th>Keterangan</th>${STATUS.map((s) => `<th>${s}</th>`).join("")}<th>% hadir</th></tr></thead><tbody>
${r.baris.map((x) => `<tr><td>${x.no}</td><td class="l">${esc(x.nama)}</td><td class="l">${esc(x.sub)}</td>${STATUS.map((s) => `<td>${x.n[s]}</td>`).join("")}<td>${x.persen}%</td></tr>`).join("")}
</tbody></table><p class="ket">Jumlah pertemuan tercatat: ${r.pertemuan}. % hadir = jumlah Hadir dibagi pertemuan tercatat.</p>`;
    const body = `<div class="judul">REKAPITULASI ABSEN EKSTRAKURIKULER</div>
<div class="nomor">${esc(namaEskul)} | Bulan ${esc(judul)}</div>
<h4>Siswa</h4>${tabel(rekapSiswa)}
<h4>Pembina</h4>${tabel(rekapPembina)}`;
    const css = `table.rk{border-collapse:collapse;width:100%;font-size:10pt;margin-top:6px}table.rk th,table.rk td{border:1px solid #000;padding:4px 6px;text-align:center}table.rk td.l{text-align:left}table.rk th{background:#eee}h4{margin:16px 0 0;font-size:11pt}.ket{font-size:9pt;margin:4px 0 0}`;
    // Pada jendela cetak pilih "Simpan sebagai PDF" untuk mendapatkan file PDF.
    bukaCetak(`Rekap Ekstrakurikuler ${namaEskul} ${judul}`, body, css);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <select className="selectInset" value={aktifId} onChange={(e) => setPilih(e.target.value)} aria-label="Pilih eskul">
          {eskul.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nama}
            </option>
          ))}
        </select>
        <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
        <div className="recess" />
        <Button variant="secondary" onClick={excel} disabled={busy || !aktifId}>
          <Download size={16} aria-hidden="true" /> Excel
        </Button>
        <Button variant="primary" onClick={pdf} disabled={busy || !aktifId}>
          <Printer size={16} aria-hidden="true" /> Cetak / PDF
        </Button>
      </div>

      <p className="pkTitle">Rekap absen {namaEskul}, {judul}</p>
      {busy ? (
        <p className="muted">Memuat...</p>
      ) : (
        <>
          {[{ label: "Siswa", r: rekapSiswa }, { label: "Pembina", r: rekapPembina }].map(({ label, r }) => (
            <div key={label} style={{ marginBottom: 16 }}>
              <p className="muted" style={{ margin: "0 0 6px" }}>
                {label} | pertemuan tercatat: {r.pertemuan}
              </p>
              <div className="studentTable">
                <table className="rekapTable">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Nama</th>
                      <th>Keterangan</th>
                      {STATUS.map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                      <th>% hadir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.baris.length === 0 && (
                      <tr>
                        <td colSpan={8} className="emptyRow">Belum ada {label.toLowerCase()} di eskul ini.</td>
                      </tr>
                    )}
                    {r.baris.map((x) => (
                      <tr key={x.no + x.nama}>
                        <td>{x.no}</td>
                        <td>
                          <b>{x.nama}</b>
                        </td>
                        <td className="muted">{x.sub}</td>
                        {STATUS.map((s) => (
                          <td key={s} className={x.n[s] ? "t-" + tone(s) : "zero"}>
                            {x.n[s]}
                          </td>
                        ))}
                        <td>
                          <span className={"pct " + (x.persen >= 90 ? "t-ok" : x.persen >= 75 ? "t-warn" : "t-bad")}>{x.persen}%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
