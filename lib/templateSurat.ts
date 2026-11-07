import { NAMA_MADRASAH } from "./identitas";

type Rec = Record<string, string>;

export type SiswaInfo = {
  nama_lengkap: string;
  nis: string | null;
  nisn: string | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  alamat: string | null;
  kelas: string | null;
};

export type TField = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "time" | "number";
  default?: string;
  full?: boolean;
};

export type Template = {
  key: string;
  label: string;
  kode: string; // dipakai di nomor surat
  kategori: "Umum" | "BK";
  judul?: string; // jika ada, surat memakai format "surat keterangan" (judul di tengah)
  perihal: string;
  needSiswa: boolean;
  needGuru?: boolean; // pilih guru dari Data Guru (mengisi nama/NIP/jabatan otomatis)
  sp?: boolean; // panggilan ke-N otomatis menjadi SP N (hitung dari surat sebelumnya untuk siswa yang sama)
  fields: TField[];
  pihak?: (d: Rec, s: SiswaInfo | null) => string;
  body: (d: Rec, s: SiswaInfo | null) => string;
};

const tglIndo = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "...";

const hariTgl = (v?: string | null) =>
  v
    ? new Date(v).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : "...";

const identSiswa = (s: SiswaInfo | null) =>
  [
    `Nama :: ${s?.nama_lengkap ?? "..."}`,
    `NIS / NISN :: ${s?.nis || "-"} / ${s?.nisn || "-"}`,
    `Tempat, Tanggal Lahir :: ${
      [s?.tempat_lahir, s?.tanggal_lahir ? tglIndo(s.tanggal_lahir) : ""].filter(Boolean).join(", ") || "-"
    }`,
    `Kelas :: ${s?.kelas || "-"}`,
    `Alamat :: ${s?.alamat || "-"}`,
  ].join("\n");

export const TEMPLATES: Template[] = [
  {
    key: "ket_siswa_aktif",
    label: "Ket. Siswa Aktif",
    kode: "KET",
    kategori: "Umum",
    judul: "SURAT KETERANGAN SISWA AKTIF",
    perihal: "Surat Keterangan Siswa Aktif",
    needSiswa: true,
    fields: [
      { name: "tahun_ajaran", label: "Tahun Pelajaran", default: "2026/2027" },
      { name: "keperluan", label: "Keperluan", full: true },
    ],
    body: (d, s) =>
      [
        `Yang bertanda tangan di bawah ini, Kepala ${NAMA_MADRASAH}, menerangkan dengan sebenarnya bahwa:`,
        identSiswa(s),
        `Adalah benar siswa aktif pada ${NAMA_MADRASAH} pada Tahun Pelajaran ${d.tahun_ajaran || "..."}.`,
        `Surat keterangan ini dibuat untuk keperluan ${d.keperluan || "..."}.`,
        `Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.`,
      ].join("\n"),
  },
  {
    key: "panggilan_ortu",
    label: "Panggilan Orang Tua",
    kode: "PNG",
    kategori: "BK",
    perihal: "Panggilan Orang Tua/Wali Siswa",
    needSiswa: true,
    sp: true,
    fields: [
      { name: "sp_ke", label: "Surat Peringatan (SP) ke- (otomatis, bisa diubah)", type: "number" },
      { name: "tanggal_hadir", label: "Tanggal Kehadiran", type: "date" },
      { name: "jam", label: "Pukul", type: "time" },
      { name: "tempat", label: "Tempat", default: "Ruang BK" },
      { name: "keperluan", label: "Keperluan / Permasalahan", type: "textarea", full: true },
    ],
    pihak: (_d, s) => `Orang Tua/Wali dari ${s?.nama_lengkap ?? "..."}`,
    body: (d, s) =>
      [
        `Assalamu'alaikum Wr. Wb.`,
        `Dengan hormat,`,
        `Bersama surat ini kami sampaikan Surat Peringatan ${d.sp_ke || "..."} (SP ${d.sp_ke || "..."}) sehubungan dengan ${d.keperluan || "..."} yang berkaitan dengan putra/putri Bapak/Ibu:`,
        `Nama :: ${s?.nama_lengkap ?? "..."}`,
        `Kelas :: ${s?.kelas || "-"}`,
        `maka kami mengharapkan kehadiran Bapak/Ibu pada:`,
        `Hari / Tanggal :: ${hariTgl(d.tanggal_hadir)}`,
        `Pukul :: ${d.jam ? d.jam + " WIB" : "..."}`,
        `Tempat :: ${d.tempat || "..."}`,
        `Demikian surat panggilan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.`,
        `Wassalamu'alaikum Wr. Wb.`,
      ].join("\n"),
  },
  {
    key: "dispensasi",
    label: "Izin / Dispensasi",
    kode: "DSP",
    kategori: "Umum",
    judul: "SURAT IZIN / DISPENSASI SISWA",
    perihal: "Surat Izin / Dispensasi Siswa",
    needSiswa: true,
    fields: [
      { name: "tanggal_mulai", label: "Tanggal Mulai", type: "date" },
      { name: "tanggal_selesai", label: "Tanggal Selesai", type: "date" },
      { name: "alasan", label: "Alasan / Kegiatan", type: "textarea", full: true },
    ],
    body: (d, s) =>
      [
        `Yang bertanda tangan di bawah ini, Kepala ${NAMA_MADRASAH}, memberikan izin / dispensasi kepada:`,
        identSiswa(s),
        `untuk tidak mengikuti kegiatan belajar mengajar pada ${tglIndo(d.tanggal_mulai)}${
          d.tanggal_selesai && d.tanggal_selesai !== d.tanggal_mulai ? " s.d. " + tglIndo(d.tanggal_selesai) : ""
        } karena ${d.alasan || "..."}.`,
        `Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.`,
      ].join("\n"),
  },
  {
    key: "surat_tugas",
    label: "Surat Tugas",
    kode: "ST",
    kategori: "Umum",
    judul: "SURAT TUGAS",
    perihal: "Surat Tugas",
    needSiswa: false,
    needGuru: true,
    fields: [
      { name: "nama_petugas", label: "Nama Petugas" },
      { name: "nip", label: "NIP / NUPTK" },
      { name: "jabatan", label: "Jabatan" },
      { name: "tanggal_pelaksanaan", label: "Tanggal Pelaksanaan", type: "date" },
      { name: "tempat", label: "Tempat Tugas" },
      { name: "tugas", label: "Uraian Tugas", type: "textarea", full: true },
    ],
    pihak: (d) => d.nama_petugas || "",
    body: (d) =>
      [
        `Kepala ${NAMA_MADRASAH}, dengan ini memberikan tugas kepada:`,
        `Nama :: ${d.nama_petugas || "..."}`,
        `NIP / NUPTK :: ${d.nip || "-"}`,
        `Jabatan :: ${d.jabatan || "..."}`,
        `Untuk melaksanakan tugas sebagai berikut: ${d.tugas || "..."}`,
        `Hari / Tanggal :: ${hariTgl(d.tanggal_pelaksanaan)}`,
        `Tempat :: ${d.tempat || "..."}`,
        `Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.`,
      ].join("\n"),
  },
  {
    key: "undangan",
    label: "Surat Undangan",
    kode: "UND",
    kategori: "Umum",
    perihal: "Undangan",
    needSiswa: false,
    fields: [
      { name: "kepada", label: "Kepada (Yth.)", full: true },
      { name: "tanggal_acara", label: "Tanggal Acara", type: "date" },
      { name: "jam", label: "Pukul", type: "time" },
      { name: "tempat", label: "Tempat" },
      { name: "acara", label: "Acara / Keperluan", type: "textarea", full: true },
    ],
    pihak: (d) => d.kepada || "",
    body: (d) =>
      [
        `Assalamu'alaikum Wr. Wb.`,
        `Dengan hormat,`,
        `Sehubungan dengan akan dilaksanakannya ${d.acara || "..."}, kami mengundang Bapak/Ibu untuk hadir pada:`,
        `Hari / Tanggal :: ${hariTgl(d.tanggal_acara)}`,
        `Pukul :: ${d.jam ? d.jam + " WIB" : "..."}`,
        `Tempat :: ${d.tempat || "..."}`,
        `Demikian undangan ini kami sampaikan. Atas kehadiran Bapak/Ibu, kami ucapkan terima kasih.`,
        `Wassalamu'alaikum Wr. Wb.`,
      ].join("\n"),
  },
  {
    key: "mutasi",
    label: "Ket. Pindah Siswa",
    kode: "MUT",
    kategori: "Umum",
    judul: "SURAT KETERANGAN PINDAH SEKOLAH",
    perihal: "Surat Keterangan Pindah Sekolah",
    needSiswa: true,
    fields: [
      { name: "sekolah_tujuan", label: "Sekolah / Madrasah Tujuan", full: true },
      { name: "alasan", label: "Alasan Pindah", type: "textarea", full: true },
    ],
    pihak: (d) => d.sekolah_tujuan || "",
    body: (d, s) =>
      [
        `Yang bertanda tangan di bawah ini, Kepala ${NAMA_MADRASAH}, menerangkan bahwa:`,
        identSiswa(s),
        `adalah benar siswa ${NAMA_MADRASAH} dan dinyatakan pindah ke ${d.sekolah_tujuan || "..."} dengan alasan ${
          d.alasan || "..."
        }.`,
        `Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`,
      ].join("\n"),
  },
];

export const getTemplate = (key?: string | null) => TEMPLATES.find((t) => t.key === key);
