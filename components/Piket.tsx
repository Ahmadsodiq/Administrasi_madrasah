"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { DaftarPetugas } from "./piket/DaftarPetugas";
import { JadwalPelajaran } from "./piket/JadwalPelajaran";
import { Pantau } from "./piket/Pantau";
import { Rekap } from "./piket/RekapGuru";
import { RekapWrap } from "./piket/RekapPetugas";
import { LaporanWa } from "./piket/LaporanWa";
import { TendikPantau } from "./piket/TendikPantau";
import { Guru, Jadwal, Kelas, ambilSemua, db } from "./piket/shared";

export default function Piket() {
  const [tab, setTab] = useState("pantau");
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
          { key: "daftar", label: "Daftar hadir petugas" },
          { key: "rekap", label: "Rekap bulanan" },
          { key: "tendik", label: "Kehadiran tendik" },
          { key: "wa", label: "Laporan WA" },
        ]}
        value={tab}
        onChange={setTab}
        label="Bagian piket"
      />

      <div className="view" key={tab}>
        {tab === "pantau" && <Pantau guru={guru} jadwal={jadwal} kelas={kelas} loading={loading} setMsg={setMsg} />}
        {tab === "jadwal" && <JadwalPelajaran guru={guru} kelas={kelas} jadwal={jadwal} reload={muat} setMsg={setMsg} />}
        {tab === "daftar" && <DaftarPetugas guru={guru} setMsg={setMsg} />}
        {tab === "rekap" && <RekapWrap guru={guru} jadwal={jadwal} kelas={kelas} setMsg={setMsg} />}
        {tab === "tendik" && <TendikPantau setMsg={setMsg} />}
        {tab === "wa" && <LaporanWa guru={guru} kelas={kelas} jadwal={jadwal} setMsg={setMsg} />}
      </div>
    </section>
  );
}
