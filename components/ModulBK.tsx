"use client";

import { useState } from "react";
import Crud from "./Crud";
import Absensi from "./Absensi";
import RiwayatSiswa from "./RiwayatSiswa";
import Persuratan from "./Persuratan";
import SuratTemplate from "./SuratTemplate";
import { TEMPLATES } from "../lib/templateSurat";

const tabs = ["Absensi Harian", "Pelanggaran", "Layanan BK", "Riwayat Siswa", "Dokumen BK"];

function JenisPelanggaran() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Jenis Pelanggaran"
      subtitle="Daftar jenis pelanggaran tata tertib beserta kategori dan poinnya. Tambah atau ubah sesuai aturan madrasah."
      table="jenis_pelanggaran"
      orderBy="nama_pelanggaran"
      ascending
      addLabel="Tambah Jenis Pelanggaran"
      columns={[
        { key: "nama_pelanggaran", label: "Jenis Pelanggaran" },
        { key: "kategori", label: "Kategori" },
        { key: "poin", label: "Poin" },
      ]}
      fields={[
        { name: "nama_pelanggaran", label: "Nama Pelanggaran", required: true, full: true },
        { name: "kategori", label: "Kategori", type: "select", options: ["Ringan", "Sedang", "Berat"] },
        { name: "poin", label: "Poin", type: "number", defaultValue: 0 },
      ]}
    />
  );
}

function CatatPelanggaran() {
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
        {
          name: "jenis_pelanggaran",
          label: "Jenis Pelanggaran",
          required: true,
          source: { table: "jenis_pelanggaran", value: "nama_pelanggaran", fill: { poin: "poin" } },
        },
        { name: "poin", label: "Poin", type: "number", defaultValue: 0 },
        { name: "tindak_lanjut", label: "Tindak Lanjut" },
        { name: "keterangan", label: "Keterangan", type: "textarea", full: true },
      ]}
    />
  );
}

function Pelanggaran() {
  const sub = ["Catat Pelanggaran", "Jenis Pelanggaran"];
  const [t, setT] = useState(sub[0]);
  return (
    <>
      <div className="tabs">
        {sub.map((x) => (
          <button key={x} className={x === t ? "tab on" : "tab"} onClick={() => setT(x)}>
            {x}
          </button>
        ))}
      </div>
      {t === sub[0] ? <CatatPelanggaran /> : <JenisPelanggaran />}
    </>
  );
}

function KlasifikasiBK() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Klasifikasi Surat BK"
      subtitle="Kode klasifikasi untuk surat BK. Kode ini dipakai pada nomor surat otomatis."
      table="klasifikasi_surat"
      orderBy="kode"
      ascending
      fixed={{ kategori: "BK" }}
      addLabel="Tambah Klasifikasi"
      fields={[
        { name: "kode", label: "Kode (mis. 421.4 atau BK)", required: true },
        { name: "nama", label: "Nama Klasifikasi", required: true },
      ]}
      columns={[
        { key: "kode", label: "Kode" },
        { key: "nama", label: "Nama" },
      ]}
    />
  );
}

function DokumenBK() {
  const bk = TEMPLATES.filter((t) => t.kategori === "BK");
  const tabs2 = [
    { key: "arsip", label: "Arsip Surat BK" },
    ...bk.map((t) => ({ key: t.key, label: t.label })),
    { key: "klasifikasi", label: "Klasifikasi Surat" },
  ];
  const [t, setT] = useState("arsip");
  const tpl = bk.find((x) => x.key === t);
  return (
    <>
      <div className="tabs">
        {tabs2.map((x) => (
          <button key={x.key} className={x.key === t ? "tab on" : "tab"} onClick={() => setT(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      {t === "arsip" && <Persuratan kategori="BK" />}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
      {t === "klasifikasi" && <KlasifikasiBK />}
    </>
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
      {current === "Dokumen BK" && <DokumenBK />}
    </>
  );
}
