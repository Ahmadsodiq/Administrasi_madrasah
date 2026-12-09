"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const db = supabase();

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI_SINGKAT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tglPendek = (s: string) => {
  const [, m, d] = s.split("-").map(Number);
  return `${d} ${BULAN[m - 1]}`;
};
// Senin = 1 ... Minggu = 7, sama seperti lib piket (hariDari).
const hariDariTanggal = (d: Date) => ((d.getDay() + 6) % 7) + 1;
const namaGuruSingkat = (g?: any) =>
  g ? [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "") : "";
const manusiawi = (s?: string | null) =>
  String(s ?? "-")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const tingkatDari = (nama?: string | null) => {
  const t = (nama || "").toUpperCase();
  const m = t.match(/(?:^|[^0-9A-Z])(VIII|VII|IX|7|8|9)(?![0-9])/) || t.match(/^(VIII|VII|IX|7|8|9)/);
  if (!m) return "";
  return ({ VII: "7", VIII: "8", IX: "9" } as Record<string, string>)[m[1]] || m[1];
};

// Supabase membatasi 1000 baris per permintaan; ambil bertahap sampai habis.
async function ambilSemua(buat: () => any) {
  // Sebelumnya halaman diambil berurutan (satu round-trip demi satu).
  // Absensi 20 hari bisa ~5000 baris = 5 round-trip berurutan.
  // Sekarang: hitung total dulu, lalu ambil semua halaman secara paralel.
  // Kalau hitung total gagal, kembali ke cara lama supaya tetap jalan.
  try {
    const { count, error } = await buat().select("*", { count: "exact", head: true });
    if (error || count == null) throw error ?? new Error("tanpa count");
    if (count === 0) return [];
    const halaman: number[] = [];
    for (let dari = 0; dari < count; dari += 1000) halaman.push(dari);
    const hasil = await Promise.all(
      halaman.map(async (dari: number) => {
        const { data, error: e2 } = await buat().range(dari, dari + 999);
        if (e2) throw e2;
        return data ?? [];
      })
    );
    return hasil.flat();
  } catch {
    const out: any[] = [];
    for (let dari = 0; dari < 30000; dari += 1000) {
      const { data, error } = await buat().range(dari, dari + 999);
      if (error) throw error;
      out.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return out;
  }
}

type Hari = { tgl: string; hadir: number; izin: number; sakit: number; alpa: number; total: number; persen: number };
type Aktivitas = { tanggal: string; judul: string; sub: string; warna: string };

export default function AnalitikDashboard() {
  const [absen, setAbsen] = useState<any[] | null>(null);
  const [siswa, setSiswa] = useState<any[] | null>(null);
  const [langgar, setLanggar] = useState<any[] | null>(null);
  const [guruHadir, setGuruHadir] = useState<any[] | null>(null);
  const [jadwal, setJadwal] = useState<any[] | null>(null);
  const [gtk, setGtk] = useState<any[] | null>(null);
  const [aktivitas, setAktivitas] = useState<Aktivitas[] | null>(null);

  useEffect(() => {
    let batal = false;
    const sekarang = new Date();
    const dari14 = new Date(sekarang);
    dari14.setDate(dari14.getDate() - 20); // cukup untuk mendapat 14 hari sekolah
    const dari6 = new Date(sekarang.getFullYear(), sekarang.getMonth() - 5, 1);

    ambilSemua(() => db.from("absensi_siswa").select("tanggal,status").gte("tanggal", iso(dari14)).order("tanggal").order("siswa_id"))
      .then((r) => !batal && setAbsen(r))
      .catch(() => !batal && setAbsen([]));
    ambilSemua(() => db.from("siswa").select("id,nama_lengkap,jenis_kelamin,kelas(nama_kelas)").eq("status_siswa", "Aktif").order("id"))
      .then((r) => !batal && setSiswa(r))
      .catch(() => !batal && setSiswa([]));
    ambilSemua(() => db.from("pelanggaran_siswa").select("tanggal").gte("tanggal", iso(dari6)).order("tanggal").order("id"))
      .then((r) => !batal && setLanggar(r))
      .catch(() => !batal && setLanggar([]));
    ambilSemua(() => db.from("kehadiran_guru").select("tanggal,jadwal_id,guru_id,status").gte("tanggal", iso(dari14)).order("tanggal"))
      .then((r) => !batal && setGuruHadir(r))
      .catch(() => !batal && setGuruHadir([]));
    ambilSemua(() => db.from("jadwal_pelajaran").select("id,hari,jam_ke,jam_mulai,jam_selesai,guru_id,kelas_id,mata_pelajaran,aktif").order("hari").order("jam_mulai"))
      .then((r) => !batal && setJadwal(r))
      .catch(() => !batal && setJadwal([]));
    ambilSemua(() => db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang").order("nama_lengkap"))
      .then((r) => !batal && setGtk(r))
      .catch(() => !batal && setGtk([]));

    // Aktivitas terbaru: surat, pelanggaran, dan layanan BK digabung lalu diurutkan.
    const namaSiswa = (rows: any[]) => {
      const m = new Map<string, string>();
      (rows ?? []).forEach((s: any) => s?.id && m.set(s.id, s.nama_lengkap ?? "-"));
      return m;
    };
    Promise.all([
      db.from("surat").select("tanggal,jenis_surat,siswa_id").order("tanggal", { ascending: false }).limit(8),
      db.from("pelanggaran_siswa").select("tanggal,jenis_pelanggaran,poin,siswa_id").order("tanggal", { ascending: false }).limit(8),
      db.from("layanan_bk").select("tanggal,jenis_layanan,topik,siswa_id").order("tanggal", { ascending: false }).limit(8),
      db.from("siswa").select("id,nama_lengkap").order("id"),
    ])
      .then(([surat, langgarBaru, layanan, siswaNama]) => {
        if (batal) return;
        const nama = namaSiswa(siswaNama.data ?? []);
        const gabung: Aktivitas[] = [];
        (surat.data ?? []).forEach((r: any) =>
          gabung.push({ tanggal: r.tanggal, judul: `Surat: ${manusiawi(r.jenis_surat)}`, sub: nama.get(r.siswa_id) ?? "-", warna: "#2563eb" })
        );
        (langgarBaru.data ?? []).forEach((r: any) =>
          gabung.push({
            tanggal: r.tanggal,
            judul: `Pelanggaran: ${r.jenis_pelanggaran ?? "-"}`,
            sub: `${nama.get(r.siswa_id) ?? "-"}${r.poin ? ` · ${r.poin} poin` : ""}`,
            warna: "#dc2626",
          })
        );
        (layanan.data ?? []).forEach((r: any) =>
          gabung.push({
            tanggal: r.tanggal,
            judul: `${r.jenis_layanan ?? "Layanan BK"}${r.topik ? ` — ${r.topik}` : ""}`,
            sub: nama.get(r.siswa_id) ?? "-",
            warna: "#b45fd0",
          })
        );
        gabung.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
        setAktivitas(gabung.slice(0, 6));
      })
      .catch(() => !batal && setAktivitas([]));
    return () => {
      batal = true;
    };
  }, []);

  /* --- Kehadiran siswa per hari --- */
  const hari = useMemo<Hari[]>(() => {
    const m = new Map<string, Hari>();
    (absen ?? []).forEach((r) => {
      const h = m.get(r.tanggal) ?? { tgl: r.tanggal, hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0, persen: 0 };
      if (r.status === "Hadir") h.hadir++;
      else if (r.status === "Izin") h.izin++;
      else if (r.status === "Sakit") h.sakit++;
      else if (r.status === "Alpa") h.alpa++;
      h.total++;
      m.set(r.tanggal, h);
    });
    return Array.from(m.values())
      .sort((a, b) => a.tgl.localeCompare(b.tgl))
      .slice(-14)
      .map((h) => ({ ...h, persen: h.total ? (h.hadir / h.total) * 100 : 0 }));
  }, [absen]);

  const rata = hari.length ? hari.reduce((n, h) => n + h.persen, 0) / hari.length : 0;
  const terakhir = hari[hari.length - 1];
  const batasBawah = hari.length ? Math.max(0, Math.min(90, Math.floor((Math.min(...hari.map((h) => h.persen)) - 3) / 10) * 10)) : 0;
  const x = (i: number) => (hari.length > 1 ? (i / (hari.length - 1)) * 100 : 50);
  const y = (p: number) => 100 - ((p - batasBawah) / (100 - batasBawah)) * 100;
  const garis = hari.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(h.persen).toFixed(2)}`).join(" ");
  const area = hari.length ? `${garis} L${x(hari.length - 1).toFixed(2)},100 L${x(0).toFixed(2)},100 Z` : "";

  /* --- Siswa per tingkat --- */
  const tingkat = useMemo(() => {
    const m: Record<string, { L: number; P: number }> = { "7": { L: 0, P: 0 }, "8": { L: 0, P: 0 }, "9": { L: 0, P: 0 } };
    let L = 0;
    let P = 0;
    (siswa ?? []).forEach((s) => {
      const jk = String(s.jenis_kelamin ?? "").toUpperCase().startsWith("P") ? "P" : "L";
      jk === "P" ? P++ : L++;
      const t = tingkatDari(s.kelas?.nama_kelas);
      if (t && m[t]) m[t][jk]++;
    });
    return { m, L, P, total: L + P };
  }, [siswa]);
  const maksTingkat = Math.max(1, ...Object.values(tingkat.m).map((v) => v.L + v.P));

  /* --- Pelanggaran 6 bulan --- */
  const bulanan = useMemo(() => {
    const now = new Date();
    const arr = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: BULAN[d.getMonth()], n: 0 };
    });
    (langgar ?? []).forEach((r) => {
      const b = arr.find((a) => a.key === String(r.tanggal).slice(0, 7));
      if (b) b.n++;
    });
    return arr;
  }, [langgar]);
  const maksBulan = Math.max(1, ...bulanan.map((b) => b.n));
  const totalLanggar = bulanan.reduce((n, b) => n + b.n, 0);

  /* --- Kehadiran guru: peta nama + jadwal --- */
  const guruMap = useMemo(() => {
    const m = new Map<string, any>();
    (gtk ?? []).forEach((g: any) => g?.id && m.set(g.id, g));
    return m;
  }, [gtk]);

  /* --- Kehadiran guru hari ini (donat) --- */
  const guruHariIni = useMemo(() => {
    const hariIni = iso(new Date());
    const hari = hariDariTanggal(new Date());
    const jadwalHariIni = (jadwal ?? []).filter((j: any) => j.aktif && Number(j.hari) === hari);
    const rec = new Map<string, any>();
    (guruHadir ?? []).forEach((r: any) => {
      if (r.tanggal === hariIni && r.jadwal_id) rec.set(r.jadwal_id, r);
    });
    let hadir = 0;
    let terlambat = 0;
    let izin = 0;
    let alpa = 0;
    const belumNama: string[] = [];
    jadwalHariIni.forEach((j: any) => {
      const r = rec.get(j.id);
      if (!r) {
        const n = namaGuruSingkat(guruMap.get(j.guru_id));
        if (n && !belumNama.includes(n)) belumNama.push(n);
        return;
      }
      if (r.status === "Hadir") hadir++;
      else if (r.status === "Terlambat") terlambat++;
      else if (r.status === "Alpa") alpa++;
      else izin++; // Izin, Sakit, Dinas
    });
    const total = jadwalHariIni.length;
    const belum = total - hadir - terlambat - izin - alpa;
    const persenHadir = total ? Math.round(((hadir + terlambat) / total) * 100) : 0;
    return { total, hadir, terlambat, izin, alpa, belum, persenHadir, belumNama };
  }, [jadwal, guruHadir, guruMap]);

  const segmenDonat = [
    { label: "Hadir", n: guruHariIni.hadir, warna: "#2f8f83" },
    { label: "Terlambat", n: guruHariIni.terlambat, warna: "#f59a3c" },
    { label: "Izin / Sakit / Dinas", n: guruHariIni.izin, warna: "#2563eb" },
    { label: "Alpa", n: guruHariIni.alpa, warna: "#dc2626" },
    { label: "Belum dicatat", n: guruHariIni.belum, warna: "#c3c9d3" },
  ].filter((s) => s.n > 0);
  const KELILING = 2 * Math.PI * 50;

  /* --- Kehadiran guru 7 hari terakhir (heatmap) --- */
  const guruMingguan = useMemo(() => {
    const out: { tgl: string; label: string; terjadwal: number; hadir: number; persen: number | null }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const tgl = iso(d);
      const hari = hariDariTanggal(d);
      const terjadwal = (jadwal ?? []).filter((j: any) => j.aktif && Number(j.hari) === hari).length;
      const hadir = (guruHadir ?? []).filter((r: any) => r.tanggal === tgl && (r.status === "Hadir" || r.status === "Terlambat")).length;
      out.push({ tgl, label: `${HARI_SINGKAT[hari - 1]} ${d.getDate()}`, terjadwal, hadir, persen: terjadwal ? Math.round((hadir / terjadwal) * 100) : null });
    }
    return out;
  }, [jadwal, guruHadir]);

  const guruMemuat = jadwal === null || guruHadir === null;

  return (
    <>
      {/* Baris grid dashboard dibuat sama tinggi supaya tampilan penuh di layar laptop/desktop. */}
      <style>{`@media (min-width: 951px) and (min-height: 560px) {
  .view.dash .dashAnalitik > .grid { height: 100%; grid-auto-rows: minmax(0, 1fr); }
}`}</style>

      <section className="panel anPanel tone-teal" aria-label="Kehadiran siswa">
        <div className="panelHead">
          <h3>Kehadiran siswa</h3>
          <span className="pill">{hari.length ? `${hari.length} hari terakhir` : "Belum ada data"}</span>
        </div>
        {hari.length ? (
          <>
            <div className="anChips">
              <span className="sumChip">
                Rata-rata: <b>{rata.toFixed(1)}%</b>
              </span>
              {terakhir && (
                <>
                  <span className="sumChip">
                    {tglPendek(terakhir.tgl)}: <b>{terakhir.persen.toFixed(0)}%</b>
                  </span>
                  <span className="sumChip">
                    Izin <b>{terakhir.izin}</b> · Sakit <b>{terakhir.sakit}</b> · Alpa <b>{terakhir.alpa}</b>
                  </span>
                </>
              )}
            </div>
            <div className="anChart">
              <div className="anY">
                <span>100%</span>
                <span>{Math.round((100 + batasBawah) / 2)}%</span>
                <span>{batasBawah}%</span>
              </div>
              <div className="anPlot">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Grafik persentase kehadiran siswa per hari">
                  <g className="anGrid">
                    <line x1="0" x2="100" y1="0" y2="0" />
                    <line x1="0" x2="100" y1="50" y2="50" />
                    <line x1="0" x2="100" y1="100" y2="100" />
                  </g>
                  <path className="anArea" d={area} />
                  <path className="anLine" d={garis} />
                  {hari.map((h, i) => (
                    <rect key={h.tgl} x={x(i) - 50 / Math.max(1, hari.length - 1)} y="0" width={100 / Math.max(1, hari.length - 1)} height="100" fill="transparent">
                      <title>{`${tglPendek(h.tgl)}: ${h.persen.toFixed(1)}% hadir (${h.hadir}/${h.total})`}</title>
                    </rect>
                  ))}
                </svg>
                {terakhir && <i className="anDot" style={{ left: `${x(hari.length - 1)}%`, top: `${y(terakhir.persen)}%` }} />}
              </div>
              <div className="anX">
                <span>{tglPendek(hari[0].tgl)}</span>
                <span>{tglPendek(hari[Math.floor((hari.length - 1) / 2)].tgl)}</span>
                <span>{tglPendek(hari[hari.length - 1].tgl)}</span>
              </div>
            </div>
          </>
        ) : (
          <p className="muted anKosong">{absen === null ? "Memuat data..." : "Belum ada absensi dalam 3 minggu terakhir."}</p>
        )}
      </section>

      <section className="panel anPanel" aria-label="Kehadiran guru hari ini">
        <div className="panelHead">
          <h3>Kehadiran guru</h3>
          <span className="pill">{guruHariIni.total ? `${guruHariIni.total} jam hari ini` : "Hari ini"}</span>
        </div>
        {guruMemuat ? (
          <p className="muted anKosong">Memuat data...</p>
        ) : guruHariIni.total === 0 ? (
          <p className="muted anKosong">Tidak ada jadwal mengajar hari ini.</p>
        ) : (
          <>
            <div className="donutWrap" role="img" aria-label={`Kehadiran guru hari ini: ${guruHariIni.persenHadir}% hadir dari ${guruHariIni.total} jam mengajar`}>
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" className="ringBg" />
                {(() => {
                  let offset = 0;
                  return segmenDonat.map((s) => {
                    const len = (s.n / guruHariIni.total) * KELILING;
                    const el = (
                      <circle
                        key={s.label}
                        cx="60"
                        cy="60"
                        r="50"
                        fill="none"
                        stroke={s.warna}
                        strokeWidth="14"
                        strokeDasharray={`${len} ${KELILING - len}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 60 60)"
                      />
                    );
                    offset += len;
                    return el;
                  });
                })()}
              </svg>
              <div className="donutCenter">
                <strong>{guruHariIni.persenHadir}%</strong>
                <small>hadir</small>
              </div>
            </div>
            <ul className="legend">
              {segmenDonat.map((s) => (
                <li key={s.label}>
                  <i className="dot" style={{ background: s.warna }} />
                  {s.label}
                  <b>{s.n}</b>
                </li>
              ))}
            </ul>
            {guruHariIni.belumNama.length > 0 && (
              <p className="muted" style={{ margin: "10px 0 0", fontSize: 12 }}>
                Belum dicatat: {guruHariIni.belumNama.slice(0, 3).join(", ")}
                {guruHariIni.belumNama.length > 3 ? ` +${guruHariIni.belumNama.length - 3} guru lagi` : ""}
              </p>
            )}
          </>
        )}
      </section>

      <section className="panel anPanel tone-orange" aria-label="Pelanggaran per bulan">
        <div className="panelHead">
          <h3>Pelanggaran</h3>
          <span className="pill">6 bulan · {totalLanggar}</span>
        </div>
        <div className="anCols" role="img" aria-label="Grafik jumlah pelanggaran per bulan">
          {bulanan.map((b) => (
            <div className="anCol" key={b.key} title={`${b.label}: ${b.n} kasus`}>
              <b>{b.n}</b>
              <span className="anBar">
                <i style={{ height: `${Math.max(b.n ? 8 : 3, (b.n / maksBulan) * 100)}%` }} />
              </span>
              <small>{b.label}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="panel anPanel" aria-label="Siswa per tingkat">
        <div className="panelHead">
          <h3>Per tingkat</h3>
          <span className="pill">{tingkat.total.toLocaleString("id-ID")} aktif</span>
        </div>
        <div className="anChips">
          <span className="sumChip">
            <i className="dot tone-teal" /> Laki-laki <b>{tingkat.L}</b>
          </span>
          <span className="sumChip">
            <i className="dot tone-orange" /> Perempuan <b>{tingkat.P}</b>
          </span>
        </div>
        <div className="bars anBars">
          {["7", "8", "9"].map((t) => {
            const v = tingkat.m[t];
            const jml = v.L + v.P;
            return (
              <div className="barRow" key={t}>
                <span>Kelas {t}</span>
                <div className="barTrack anStack" title={`Kelas ${t}: ${v.L} laki-laki, ${v.P} perempuan`}>
                  <i className="tone-teal" style={{ width: `${(v.L / maksTingkat) * 100}%` }} />
                  <i className="tone-orange" style={{ width: `${(v.P / maksTingkat) * 100}%` }} />
                </div>
                <b>{jml}</b>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel anPanel tone-teal" aria-label="Kehadiran guru 7 hari terakhir">
        <div className="panelHead">
          <h3>Kehadiran guru · 7 hari</h3>
          <span className="pill">Per hari</span>
        </div>
        {guruMemuat ? (
          <p className="muted anKosong">Memuat data...</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, flex: 1, alignContent: "stretch" }}>
            {guruMingguan.map((h) => {
              const gelap = h.persen !== null && h.persen >= 60;
              return (
                <div
                  key={h.tgl}
                  title={h.persen === null ? `${h.label}: tidak ada jadwal` : `${h.label}: ${h.persen}% hadir (${h.hadir}/${h.terjadwal} jam)`}
                  style={{
                    display: "grid",
                    alignContent: "center",
                    justifyItems: "center",
                    gap: 2,
                    minHeight: 84,
                    borderRadius: 12,
                    padding: "6px 4px",
                    textAlign: "center",
                    background: h.persen === null ? "var(--surface-muted)" : `rgba(47, 143, 131, ${0.12 + 0.88 * (h.persen / 100)})`,
                    color: gelap ? "#ffffff" : "var(--foreground)",
                  }}
                >
                  {/* Angka mengecil mengikuti lebar layar supaya muat di dalam
                      batang: persen max 17px di desktop, ~12px di HP; jumlah
                      jam tanpa kata "jam" (sudah ada di tooltip) supaya tidak
                      terpotong. */}
                  <small style={{ fontSize: 10, whiteSpace: "nowrap" }}>{h.label}</small>
                  <b style={{ fontSize: "clamp(11px, 3.4vw, 17px)", lineHeight: 1.1, whiteSpace: "nowrap" }}>{h.persen === null ? "—" : `${h.persen}%`}</b>
                  <span style={{ fontSize: "clamp(8px, 2.5vw, 11px)", opacity: 0.85, whiteSpace: "nowrap" }}>{h.persen === null ? "Libur" : `${h.hadir}/${h.terjadwal}`}</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 12 }}>
          Warna makin pekat = persentase hadir makin tinggi. Diambil dari jadwal pelajaran dan catatan Piket.
        </p>
      </section>

      <section className="panel anPanel" aria-label="Aktivitas terbaru">
        <div className="panelHead">
          <h3>Aktivitas terbaru</h3>
          <span className="pill">Surat · BK · Pelanggaran</span>
        </div>
        {aktivitas === null ? (
          <p className="muted anKosong">Memuat data...</p>
        ) : aktivitas.length === 0 ? (
          <p className="muted anKosong">Belum ada aktivitas tercatat.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12, alignContent: "start" }}>
            {aktivitas.map((a, i) => (
              <li key={`${a.tanggal}-${i}`} style={{ display: "flex", gap: 10, alignItems: "flex-start", minWidth: 0 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: a.warna, flex: "none", marginTop: 5 }} />
                <div style={{ minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: 13, lineHeight: 1.35 }}>{a.judul}</b>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {a.sub} · {tglPendek(a.tanggal)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
