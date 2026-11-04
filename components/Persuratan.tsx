"use client";

import { Printer } from "lucide-react";
import Crud, { type FieldDef, type ColumnDef } from "./Crud";

// Ganti sesuai identitas madrasah Anda
const NAMA_MADRASAH = "NAMA MADRASAH ANDA";
const ALAMAT = "Alamat lengkap madrasah";

const esc = (s: any) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );

function cetak(r: any) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
    return;
  }
  const tgl = r.tanggal
    ? new Date(r.tanggal).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "";

  w.document.write(`<!doctype html><html><head><meta charset="utf-8">
<title>${esc(r.nomor_surat || "Surat")}</title>
<style>
  body{font-family:'Times New Roman',serif;padding:48px 64px;line-height:1.6;font-size:14pt}
  .kop{text-align:center;border-bottom:3px double #000;padding-bottom:10px;margin-bottom:24px}
  .kop h2{margin:0;font-size:18pt}
  .kop p{margin:2px 0 0;font-size:11pt}
  .meta td{padding:0 8px 0 0;vertical-align:top}
  .isi{margin-top:20px;text-align:justify}
  .ttd{margin-top:56px;margin-left:55%}
</style></head><body>
<div class="kop"><h2>${esc(NAMA_MADRASAH)}</h2><p>${esc(ALAMAT)}</p></div>
<table class="meta">
  <tr><td>Nomor</td><td>: ${esc(r.nomor_surat)}</td></tr>
  <tr><td>Perihal</td><td>: ${esc(r.perihal)}</td></tr>
</table>
<p style="margin-top:20px">Kepada Yth.<br/>${esc(r.pihak)}</p>
<div class="isi">${esc(r.isi).replace(/\n/g, "<br/>")}</div>
<div class="ttd">Tanggal: ${esc(tgl)}<br/>Kepala Madrasah<br/><br/><br/><br/>(................................)</div>
<script>window.onload=function(){window.print()}<\/script>
</body></html>`);
  w.document.close();
}

export default function Persuratan({ kategori }: { kategori?: "BK" }) {
  const base: FieldDef[] = [
    { name: "jenis", label: "Jenis Surat", type: "select", options: ["Surat Keluar", "Surat Masuk"] },
    { name: "tanggal", label: "Tanggal", type: "date", required: true },
    { name: "nomor_surat", label: "Nomor Surat" },
    { name: "pihak", label: "Asal / Tujuan" },
    { name: "perihal", label: "Perihal", required: true, full: true },
    { name: "isi", label: "Isi Surat", type: "textarea", full: true },
    { name: "status", label: "Status", type: "select", options: ["Draft", "Dikirim", "Diterima", "Arsip"] },
  ];

  const fields: FieldDef[] = kategori
    ? base
    : [...base, { name: "kategori", label: "Kategori", type: "select", options: ["Umum", "BK"] }];

  const columns: ColumnDef[] = [
    { key: "tanggal", label: "Tanggal", date: true },
    { key: "jenis", label: "Jenis" },
    { key: "nomor_surat", label: "Nomor" },
    { key: "pihak", label: "Asal / Tujuan" },
    { key: "perihal", label: "Perihal" },
    { key: "status", label: "Status" },
    ...(kategori ? [] : [{ key: "kategori", label: "Kategori" }]),
  ];

  return (
    <Crud
      eyebrow={kategori ? "BIMBINGAN KONSELING" : "TATA USAHA"}
      title={kategori ? "Dokumen BK" : "Persuratan"}
      subtitle={
        kategori
          ? "Arsip surat dan dokumen layanan BK."
          : "Kelola surat masuk dan surat keluar madrasah."
      }
      table="surat"
      fields={fields}
      columns={columns}
      orderBy="tanggal"
      fixed={kategori ? { kategori } : undefined}
      addLabel="Tambah Surat"
      rowAction={(r) =>
        r.jenis === "Surat Keluar" ? (
          <button className="editBtn" onClick={() => cetak(r)} title="Cetak">
            <Printer size={15} />
          </button>
        ) : null
      }
    />
  );
}
