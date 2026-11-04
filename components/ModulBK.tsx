"use client";

import { useState } from "react";
import Crud from "./Crud";
import Absensi from "./Absensi";
import RiwayatSiswa from "./RiwayatSiswa";
import Persuratan from "./Persuratan";

const tabs = ["Absensi Harian", "Pelanggaran", "Layanan BK", "Riwayat Siswa", "Dokumen BK"];

function Pelanggaran() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Pelanggaran Siswa"
      subtitle="Catat pelanggaran tata tertib beserta poin dan tindak lanjutnya."
      table="pelanggaran_siswa"
      orderBy="tanggal"
      addLabel="Catat Pelanggaran"
      columns={[
        { key: "tanggal", label: "Tanggal", date: true },
        { key: "siswa", label: "Siswa" },
        { key: "jenis_pelanggaran", label: "Pelanggaran" },
        { key: "poin", label: "Poin" },
        { key: "tindak_lanjut", label: "Tindak Lanjut" },
      ]}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "siswa", required: true, full: true },
        { name: "tanggal", label: "Tanggal", type: "date", required: true },
        { name: "jenis_pelanggaran", label: "Jenis Pelanggaran", required: true },
        { name: "poin", label: "Poin", type: "number", defaultValue: 0 },
        { name: "tindak_lanjut", label: "Tindak Lanjut" },
        { name: "keterangan", label: "Keterangan", type: "textarea", full: true },
      ]}
    />
  );
}

function LayananBK() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Layanan BK"
      subtitle="Catat konseling, bimbingan, dan tindak lanjutnya."
      table="layanan_bk"
      orderBy="tanggal"
      addLabel="Catat Layanan"
      columns={[
        { key: "tanggal", label: "Tanggal", date: true },
        { key: "siswa", label: "Siswa" },
        { key: "jenis_layanan", label: "Layanan" },
        { key: "topik", label: "Topik" },
        { key: "status", label: "Status" },
      ]}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "siswa", required: true, full: true },
        { name: "tanggal", label: "Tanggal", type: "date", required: true },
        {
          name: "jenis_layanan",
          label: "Jenis Layanan",
          type: "select",
          options: [
            "Konseling Individu",
            "Konseling Kelompok",
            "Bimbingan Klasikal",
            "Konsultasi Orang Tua",
            "Home Visit",
            "Lainnya",
          ],
        },
        { name: "topik", label: "Topik", required: true },
        { name: "status", label: "Status", type: "select", options: ["Berjalan", "Selesai", "Tindak Lanjut"] },
        { name: "uraian", label: "Uraian", type: "textarea", full: true },
        { name: "tindak_lanjut", label: "Tindak Lanjut", type: "textarea", full: true },
      ]}
    />
  );
}

export default function ModulBK({ view }: { view: string }) {
  const [tab, setTab] = useState(tabs[0]);
  // Menu "BK" (admin) menampilkan tab; menu BK lain langsung ke halamannya
  const current = view === "BK" ? tab : view;

  return (
    <>
      {view === "BK" && (
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t} className={t === current ? "tab on" : "tab"} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {current === "Absensi Harian" && <Absensi />}
      {current === "Pelanggaran" && <Pelanggaran />}
      {current === "Layanan BK" && <LayananBK />}
      {current === "Riwayat Siswa" && <RiwayatSiswa />}
      {current === "Dokumen BK" && <Persuratan kategori="BK" />}
    </>
  );
}
