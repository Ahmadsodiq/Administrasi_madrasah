"use client";

import { Printer, ExternalLink } from "lucide-react";
import Crud, { type FieldDef, type ColumnDef } from "./Crud";
import { cetakSurat } from "../lib/cetak";
import { getTemplate } from "../lib/templateSurat";

export default function Persuratan({ kategori }: { kategori?: "BK" }) {
  const base: FieldDef[] = [
    { name: "jenis", label: "Jenis Surat", type: "select", options: ["Surat Keluar", "Surat Masuk"] },
    { name: "tanggal", label: "Tanggal", type: "date", required: true },
    {
      name: "klasifikasi",
      label: "Klasifikasi / Kode Surat",
      source: {
        table: "klasifikasi_surat",
        value: "kode",
        label: "nama",
        filter: { column: "kategori", values: kategori ? ["BK", "Semua"] : ["Umum", "Semua"] },
      },
    },
    { name: "nomor_surat", label: "Nomor Surat (otomatis bila klasifikasi dipilih)" },
    { name: "pihak", label: "Asal / Tujuan" },
    { name: "perihal", label: "Perihal", required: true, full: true },
    { name: "isi", label: "Isi Surat", type: "textarea", full: true },
    { name: "status", label: "Status", type: "select", options: ["Draft", "Dikirim", "Diterima", "Arsip"] },
    { name: "drive_url", label: "Tautan Google Drive", full: true },
  ];

  const fields: FieldDef[] = kategori
    ? base
    : [...base, { name: "kategori", label: "Kategori", type: "select", options: ["Umum", "BK"] }];

  const columns: ColumnDef[] = [
    { key: "tanggal", label: "Tanggal", date: true },
    { key: "jenis", label: "Jenis" },
    { key: "klasifikasi", label: "Klasifikasi" },
    { key: "nomor_surat", label: "Nomor" },
    { key: "pihak", label: "Asal / Tujuan" },
    { key: "perihal", label: "Perihal" },
    { key: "status", label: "Status" },
    ...(kategori ? [] : [{ key: "kategori", label: "Kategori" }]),
  ];

  return (
    <Crud
      eyebrow={kategori ? "BIMBINGAN KONSELING" : "TATA USAHA"}
      title={kategori ? "Dokumen BK" : "Arsip Surat"}
      subtitle={
        kategori
          ? "Arsip surat dan dokumen layanan BK."
          : "Seluruh surat masuk dan surat keluar madrasah."
      }
      table="surat"
      fields={fields}
      columns={columns}
      orderBy="tanggal"
      fixed={kategori ? { kategori } : undefined}
      addLabel="Tambah Surat"
      numbering={{ nomorField: "nomor_surat", klasifikasiField: "klasifikasi", dateField: "tanggal", jenisField: "jenis" }}
      rowAction={(r) => (
        <>
          {r.jenis === "Surat Keluar" && (
            <button
              className="editBtn"
              title="Cetak / simpan PDF"
              onClick={() =>
                cetakSurat({
                  nomor_surat: r.nomor_surat,
                  perihal: r.perihal,
                  pihak: r.pihak,
                  tanggal: r.tanggal,
                  isi: r.isi,
                  judul: getTemplate(r.jenis_surat)?.judul,
                })
              }
            >
              <Printer size={15} />
            </button>
          )}
          {r.drive_url && (
            <a className="editBtn" href={r.drive_url} target="_blank" rel="noreferrer" title="Buka di Google Drive">
              <ExternalLink size={15} />
            </a>
          )}
        </>
      )}
    />
  );
}
