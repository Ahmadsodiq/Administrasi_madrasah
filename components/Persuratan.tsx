"use client";

import { Printer, ExternalLink } from "lucide-react";
import Crud, { type FieldDef, type ColumnDef } from "./Crud";
import { cetakSurat } from "../lib/cetak";
import { getTemplate } from "../lib/templateSurat";
import QrButton from "./QrButton";
import DriveButton from "./DriveButton";
import QrToggle from "./QrToggle";
import StempelButton from "./StempelButton";
import { qrSurat } from "../lib/qrData";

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
    { name: "file_path", label: "Berkas surat (PDF / foto)", type: "file", full: true },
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
    { key: "file_path", label: "Berkas" },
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
      headerExtra={<QrToggle />}
      numbering={{ nomorField: "nomor_surat", klasifikasiField: "klasifikasi", dateField: "tanggal", jenisField: "jenis", kategori: kategori ?? "Umum" }}
      rowAction={(r, { reload, notify }) => (
        <>
          <QrButton
            isi={qrSurat({ id: r.id, jenis: r.jenis, nomor_surat: r.nomor_surat, klasifikasi: r.klasifikasi, tanggal: r.tanggal, perihal: r.perihal, pihak: r.pihak, status: r.status })}
            judul={r.nomor_surat || r.perihal || "Dokumen"}
            keterangan={r.perihal}
          />
          {r.jenis === "Surat Keluar" && <StempelButton id={r.id} />}
          {r.jenis === "Surat Keluar" && r.isi && (
            <DriveButton
              row={r}
              jenisLabel={(getTemplate(r.jenis_surat)?.label ?? r.perihal ?? "Surat") + (r.data?.sp_ke ? ` SP ${r.data.sp_ke}` : "")}
              build={() => ({
                id: r.id,
                nomor_surat: r.nomor_surat,
                perihal: r.perihal,
                pihak: r.pihak,
                tanggal: r.tanggal,
                isi: r.isi,
                judul: getTemplate(r.jenis_surat)?.judul,
                jenis_surat: r.jenis_surat,
                data: r.data ?? {},
                jenis: r.jenis,
                klasifikasi: r.klasifikasi,
                status: r.status,
              })}
              onDone={(m) => {
                notify(m);
                reload();
              }}
            />
          )}
          {r.jenis === "Surat Keluar" && (
            <button
              className="editBtn"
              title="Cetak / simpan PDF"
              onClick={() =>
                cetakSurat({
                  id: r.id,
                  nomor_surat: r.nomor_surat,
                  perihal: r.perihal,
                  pihak: r.pihak,
                  tanggal: r.tanggal,
                  isi: r.isi,
                  judul: getTemplate(r.jenis_surat)?.judul,
                jenis_surat: r.jenis_surat,
                data: r.data ?? {},
                  jenis: r.jenis,
                  klasifikasi: r.klasifikasi,
                  status: r.status,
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
