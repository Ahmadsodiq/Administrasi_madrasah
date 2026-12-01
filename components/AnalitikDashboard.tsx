"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const db = supabase();

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tglPendek = (s: string) => {
  const [, m, d] = s.split("-").map(Number);
  return `${d} ${BULAN[m - 1]}`;
};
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

export default function AnalitikDashboard() {
  const [absen, setAbsen] = useState<any[] | null>(null);
  const [siswa, setSiswa] = useState<any[] | null>(null);
  const [langgar, setLanggar] = useState<any[] | null>(null);

  useEffect(() => {
    let batal = false;
    const sekarang = new Date();
    const dari14 = new Date(sekarang);
    dari14.setDate(dari14.getDate() - 20); // cukup untuk mendapat 14 hari sekolah
    const dari6 = new Date(sekarang.getFullYear(), sekarang.getMonth() - 5, 1);

    ambilSemua(() => db.from("absensi_siswa").select("tanggal,status").gte("tanggal", iso(dari14)).order("tanggal").order("siswa_id"))
      .then((r) => !batal && setAbsen(r))
      .catch(() => !batal && setAbsen([]));
    ambilSemua(() => db.from("siswa").select("jenis_kelamin,kelas(nama_kelas)").eq("status_siswa", "Aktif").order("id"))
      .then((r) => !batal && setSiswa(r))
      .catch(() => !batal && setSiswa([]));
    ambilSemua(() => db.from("pelanggaran_siswa").select("tanggal").gte("tanggal", iso(dari6)).order("tanggal").order("id"))
      .then((r) => !batal && setLanggar(r))
      .catch(() => !batal && setLanggar([]));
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

  return (
    <>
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
    </>
  );
}
