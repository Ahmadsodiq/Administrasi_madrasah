"use client";

import NavTabs from "./NavTabs";
import { useEffect, useState } from "react";
import DataSiswa from "./DataSiswa";
import BukuInduk from "./BukuInduk";
import DataKelas from "./DataKelas";
import EksporSiswa from "./EksporSiswa";
import Crud from "./Crud";

const tabs = ["Data Siswa", "Kelas", "Tahun Pelajaran", "Buku Induk", "Ekspor Siswa"];

export default function ModulSiswa() {
  const [tab, setTab] = useState(tabs[0]);

  // Keep-alive: tab yang sudah dibuka tetap terpasang, datanya tidak
  // di-fetch ulang saat pindah antar tab (mis. Data Siswa -> Kelas -> kembali).
  const [dikunjungi, setDikunjungi] = useState<string[]>([tabs[0]]);
  useEffect(() => {
    setDikunjungi((d) => (d.includes(tab) ? d : [...d, tab]));
  }, [tab]);

  return (
    <>
      <NavTabs tabs={tabs} value={tab} onChange={setTab} />

      {dikunjungi.includes("Data Siswa") && (
        <div style={{ display: tab === "Data Siswa" ? undefined : "none" }}>
          <DataSiswa />
        </div>
      )}
      {dikunjungi.includes("Kelas") && (
        <div style={{ display: tab === "Kelas" ? undefined : "none" }}>
          <DataKelas />
        </div>
      )}
      {dikunjungi.includes("Tahun Pelajaran") && (
        <div style={{ display: tab === "Tahun Pelajaran" ? undefined : "none" }}>
          <Crud
            eyebrow="DATA SISWA"
            title="Tahun Pelajaran"
            subtitle="Tahun pelajaran dipakai untuk mengelompokkan kelas."
            table="tahun_pelajaran"
            orderBy="nama"
            addLabel="Tambah Tahun Pelajaran"
            fields={[
              { name: "nama", label: "Nama (mis. 2026/2027)", required: true },
              { name: "tanggal_mulai", label: "Tanggal Mulai", type: "date" },
              { name: "tanggal_selesai", label: "Tanggal Selesai", type: "date" },
            ]}
            columns={[
              { key: "nama", label: "Tahun Pelajaran" },
              { key: "tanggal_mulai", label: "Mulai", date: true },
              { key: "tanggal_selesai", label: "Selesai", date: true },
            ]}
          />
        </div>
      )}
      {dikunjungi.includes("Buku Induk") && (
        <div style={{ display: tab === "Buku Induk" ? undefined : "none" }}>
          <BukuInduk />
        </div>
      )}
      {dikunjungi.includes("Ekspor Siswa") && (
        <div style={{ display: tab === "Ekspor Siswa" ? undefined : "none" }}>
          <EksporSiswa />
        </div>
      )}
    </>
  );
}
