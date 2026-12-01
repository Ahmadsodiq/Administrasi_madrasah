"use client";

import NavTabs from "./NavTabs";
import { useState } from "react";
import DataSiswa from "./DataSiswa";
import BukuInduk from "./BukuInduk";
import DataKelas from "./DataKelas";
import EksporSiswa from "./EksporSiswa";
import Crud from "./Crud";

const tabs = ["Data Siswa", "Kelas", "Tahun Pelajaran", "Buku Induk", "Ekspor Siswa"];

export default function ModulSiswa() {
  const [tab, setTab] = useState(tabs[0]);

  return (
    <>
      <NavTabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === "Data Siswa" && <DataSiswa />}
      {tab === "Kelas" && <DataKelas />}
      {tab === "Tahun Pelajaran" && (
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
      )}
      {tab === "Buku Induk" && <BukuInduk />}
      {tab === "Ekspor Siswa" && <EksporSiswa />}
    </>
  );
}
