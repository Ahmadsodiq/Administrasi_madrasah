import { NAMA_MADRASAH } from "./identitas";
import { kepalaAktif } from "./kepala";

type Rec = Record<string, string>;

export type SiswaInfo = {
  nama_lengkap: string;
  nis: string | null;
  nisn: string | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  alamat: string | null;
  kelas: string | null;
  nama_ortu?: string | null; // dari Data Siswa > orang tua/wali (ayah, bila kosong ibu/wali)
  pekerjaan_ortu?: string | null;
};

export type TField = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "time" | "number" | "select";
  default?: string;
  full?: boolean;
  options?: string[]; // untuk type "select"
};

// Bahan yang diberikan ke format cetak khusus (layout).
export type LayoutCtx = {
  nomor: string;
  tgl: string; // tanggal surat, contoh: 3 Juli 2023
  kota: string;
  kepala: { nama: string; nip: string };
  ttd: (o?: { tanggal?: boolean; jabatan?: string }) => string; // blok tanda tangan siap pakai
};
export type LayoutOut = { main: string; ttd?: string; after?: string };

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
  // Bila ada: cetak memakai format khusus ini (bukan format umum). Data dibaca dari kolom data surat.
  layout?: (d: Rec, c: LayoutCtx) => LayoutOut;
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


const h = (v: any) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const titik = (v: any, n = 28) => (String(v ?? "").trim() ? h(String(v).trim()) : "…".repeat(n));
const baris = (v?: string | null) =>
  String(v ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
const hariSaja = (v?: string | null) => (v ? new Date(v).toLocaleDateString("id-ID", { weekday: "long" }) : "");
// "05 Juli sampai 10 September 2022" (tahun hanya ditulis bila beda tahun)
const tglPenelitian = (a?: string | null, b?: string | null) => {
  if (!a && !b) return "...";
  const bln = (v: string) => new Date(v).toLocaleDateString("id-ID", { month: "long" });
  const tgl2 = (v: string) => String(new Date(v).getDate()).padStart(2, "0");
  const thn = (v: string) => new Date(v).getFullYear();
  if (a && b) return `${tgl2(a)} ${bln(a)}${thn(a) !== thn(b) ? " " + thn(a) : ""} sampai ${tgl2(b)} ${bln(b)} ${thn(b)}`;
  const x = (a || b) as string;
  return `${tgl2(x)} ${bln(x)} ${thn(x)}`;
};
const LT_CSS = `<style>
.lt{font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.4;color:#000}
.lt table{border-collapse:collapse}
.lt td{vertical-align:top;padding:1px 6px 1px 0}
.lt p{margin:7px 0;text-align:justify}
.lt .in{margin-left:48px}
.lt .c{text-align:center}
.lt .jd{text-align:center;font-weight:bold;font-size:13pt;margin:4px 0 2px}
.lt table.bd{width:100%}
.lt table.bd th,.lt table.bd td.b{border:1px solid #000;padding:5px 6px;text-align:center;vertical-align:middle}
.lt table.bd td.b{height:64px}
.lt ol{margin:2px 0 2px 0;padding-left:22px}
.lt ol li{padding-left:4px;text-align:justify}
</style>`;

export const TEMPLATES: Template[] = [
  {
    key: "ket_siswa_aktif",
    label: "Ket. Siswa Aktif",
    kode: "KET",
    kategori: "Umum",
    judul: "SURAT KETERANGAN AKTIF",
    perihal: "Surat Keterangan Siswa Aktif",
    needSiswa: true,
    fields: [
      { name: "tahun_ajaran", label: "Tahun Pelajaran", default: "2026/2027" },
      { name: "keperluan", label: "Keperluan", full: true },
    ],
    body: (d, s) => {
      const kp = kepalaAktif();
      const lahir = [s?.tempat_lahir, s?.tanggal_lahir ? tglIndo(s.tanggal_lahir) : ""].filter(Boolean).join(", ") || "-";
      return [
        `Yang bertandatangan dibawah ini :`,
        `Nama :: ${kp.nama}`,
        `Jabatan :: Kepala Madrasah`,
        `Menerangkan dengan sebenarnya :`,
        `Nama :: **${(s?.nama_lengkap ?? "...").toUpperCase()}**`,
        `Tempat Tanggal lahir :: ${lahir}`,
        `NISN :: ${s?.nisn || "-"}`,
        `Nama Orang Tua :: ${s?.nama_ortu || "-"}`,
        `Alamat :: ${s?.alamat || "-"}`,
        `Adalah benar siswa aktif pada ${NAMA_MADRASAH} pada Tahun Pelajaran ${d.tahun_ajaran || "..."}.`,
        `Surat keterangan ini dibuat untuk keperluan ${d.keperluan || "..."}.`,
        `Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.`,
      ].join("\n");
    },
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
      { name: "menimbang_a", label: "Menimbang a", type: "textarea", full: true, default: "Kelompok Kerja Madrasah (KKM) sebagai asosiasi atau himpunan guru memegang peranan strategis untuk meningkatkan dan memperkuat kompetensi guru melalui diskusi dan pelatihan. Peran utamanya adalah memfasilitasi guru dalam bidang studi yang sama dalam bertukar pendapat dan pengalaman. Pegawai dibawah ini dipandang mampu melaksanakan tugas pada kegiatan dimaksud." },
      { name: "menimbang_b", label: "Menimbang b", type: "textarea", full: true, default: "Bahwa berdasarkan pertimbangan sebagaimana pada huruf a dipandang perlu untuk memberi tugas." },
      { name: "dasar", label: "Dasar (surat / peraturan)", type: "textarea", full: true },
      { name: "nama_petugas", label: "Nama Petugas" },
      { name: "nip", label: "NIP / NUPTK" },
      { name: "jabatan", label: "Jabatan" },
      { name: "petugas_lain", label: "Petugas lain (opsional, satu nama per baris)", type: "textarea", full: true },
      { name: "untuk", label: "Untuk (satu tugas per baris)", type: "textarea", full: true },
      { name: "tanggal_pelaksanaan", label: "Tanggal Pelaksanaan (untuk lampiran)", type: "date" },
      { name: "lampiran", label: "Sertakan lampiran bukti kehadiran?", type: "select", options: ["Ya", "Tidak"], default: "Ya" },
    ],
    pihak: (d) => d.nama_petugas || "",
    body: (d) =>
      [
        `Menimbang: a. ${d.menimbang_a || "..."}`,
        `b. ${d.menimbang_b || "..."}`,
        `Dasar: ${d.dasar || "..."}`,
        `Memberi tugas kepada ${[d.nama_petugas, ...baris(d.petugas_lain)].filter(Boolean).join(", ") || "..."}${d.jabatan ? " (" + d.jabatan + ")" : ""}`,
        `Untuk: ${baris(d.untuk || d.tugas).join("; ") || "..."}`,
        `Demikian surat tugas ini diberikan untuk dilaksanakan dengan sebaik-baiknya.`,
      ].join("\n"),
    layout: (d, c) => {
      const petugas = [d.nama_petugas, ...baris(d.petugas_lain)].filter(Boolean);
      const ma = d.menimbang_a || "...";
      const mb = d.menimbang_b || "...";
      const untuk = baris(d.untuk || d.tugas);
      const kepada = petugas.length > 1
        ? `<ol>${petugas.map((n) => `<li>${h(n)}</li>`).join("")}</ol>`
        : `${titik(petugas[0], 30)}<br/>Jabatan ${titik(d.jabatan, 30)}`;
      const untukHtml = untuk.length
        ? `<ol>${untuk.map((u) => `<li>${h(u)}</li>`).join("")}</ol>`
        : `<ol><li>……………………………………</li></ol>`;
      const main = `${LT_CSS}<div class="lt">
<div class="jd">SURAT TUGAS</div>
<div class="c" style="margin-bottom:12px">Nomor : ${h(c.nomor || "-")}</div>
<table style="width:100%">
<tr><td style="width:92px">Menimbang</td><td style="width:14px">:</td><td>
  <table><tr><td style="width:22px">a.</td><td style="text-align:justify">${h(ma)}</td></tr>
  <tr><td>b.</td><td style="text-align:justify">${h(mb)}</td></tr></table></td></tr>
<tr><td>Dasar</td><td>:</td><td style="text-align:justify">${d.dasar ? h(d.dasar) : "……………………………………"}</td></tr>
</table>
<p class="c" style="margin:14px 0">Memberi Tugas</p>
<table style="width:100%">
<tr><td style="width:92px">Kepada</td><td style="width:14px">:</td><td>${kepada}</td></tr>
<tr><td>Untuk</td><td>:</td><td>${untukHtml}</td></tr>
</table>
<p style="margin-top:22px">Demikian surat tugas ini diberikan untuk dilaksanakan dengan sebaik-baiknya.</p>
</div>`;
      let after = "";
      if ((d.lampiran ?? "Ya") !== "Tidak") {
        const rows = (petugas.length ? petugas : [""])
          .map(
            (n, i) => `<tr><td class="b">${i + 1}</td><td class="b" style="text-align:left">${titik(n, 10)}</td><td class="b">${
              d.tanggal_pelaksanaan ? h(hariSaja(d.tanggal_pelaksanaan)) : "……………"
            }</td><td class="b">${d.tanggal_pelaksanaan ? h(tglIndo(d.tanggal_pelaksanaan)) : "………………"}</td><td class="b"></td><td class="b"></td><td class="b"></td></tr>`
          )
          .join("");
        after = `<div style="page-break-before:always"></div>${LT_CSS}<div class="lt">
<p style="font-weight:bold;margin:0 0 8px">Lampiran</p>
<table style="margin-bottom:18px">
<tr><td style="width:80px;font-weight:bold">No.</td><td>: ${h(c.nomor || "…………………………")}</td></tr>
<tr><td style="font-weight:bold">Tanggal</td><td>: ${h(c.tgl)}</td></tr></table>
<div class="jd" style="font-size:12pt">FORM BUKTI KEHADIRAN PELAKSANAAN</div>
<div class="jd" style="font-size:12pt;margin-bottom:12px">PERJALANAN DINAS DALAM KOTA</div>
<table class="bd">
<tr><th rowspan="2" style="width:34px">No</th><th rowspan="2">Pelaksana SPD</th><th rowspan="2">Hari</th><th rowspan="2">Tanggal</th><th colspan="3">Pejabat/Petugas Yang Mengesahkan</th></tr>
<tr><th>Nama</th><th>Jabatan</th><th style="width:70px">Tanda Tangan</th></tr>
<tr><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th><th>(6)</th><th>(7)</th></tr>
${rows}
</table></div>
<div style="margin-top:22px;display:flex;justify-content:flex-end">${c.ttd({ tanggal: true, jabatan: "Kepala Madrasah" })}</div>`;
      }
      return { main, after };
    },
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
  {
    key: "terima_mutasi",
    label: "Ket. Terima Mutasi",
    kode: "TMT",
    kategori: "Umum",
    perihal: "Surat Keterangan Menerima Mutasi",
    needSiswa: false,
    fields: [
      { name: "nama", label: "Nama calon siswa" },
      { name: "ttl", label: "Tempat, tanggal lahir" },
      { name: "kelas", label: "Kelas" },
      { name: "ortu", label: "Orang tua" },
      { name: "alamat", label: "Alamat", full: true },
      { name: "alasan", label: "Alasan", full: true },
      {
        name: "syarat",
        label: "Persyaratan (satu per baris)",
        type: "textarea",
        full: true,
        default:
          "Surat pindah dari sekolah/madrasah asal\nNISN (Nomor Induk Siswa Nasional)\nSurat Keterangan Kelakuan Baik (SKKB) dari sekolah/madrasah asal.\nFc ijazah SD/MI yang telah dilegalisir 3 lembar",
      },
    ],
    pihak: (d) => d.nama || "",
    body: (d) =>
      [
        `Kami bersedia menerima mutasi atas nama ${d.nama || "..."} (kelas ${d.kelas || "..."}) dengan persyaratan: ${baris(d.syarat).join("; ")}`,
        `Demikian atas perhatian dan kerjasamanya disampaikan terima kasih.`,
      ].join("\n"),
    layout: (d, c) => {
      const syarat = baris(d.syarat);
      const main = `${LT_CSS}<div class="lt">
<table style="width:100%;margin-bottom:26px">
<tr><td style="width:84px">Nomor</td><td>: ${h(c.nomor || "-")}</td><td style="text-align:right">${h(c.tgl)}</td></tr>
<tr><td>Lampiran</td><td colspan="2">: -</td></tr>
<tr><td>Perihal</td><td colspan="2">: Surat Keterangan Menerima Mutasi</td></tr></table>
<div class="in">
<p>Yang bertanda tangan dibawah ini :</p>
<table style="margin:8px 0 14px 48px"><tr><td style="width:80px">Nama</td><td>: ${h(c.kepala.nama)}</td></tr>
<tr><td>Jabatan</td><td>: Kepala Madrasah</td></tr></table>
<p>Menerangkan bahwa :</p>
<table style="margin:8px 0 14px 48px">
<tr><td style="width:96px">Nama</td><td>: ${titik(d.nama, 22)}</td></tr>
<tr><td>Tmpt.Tgl Lhr</td><td>: ${titik(d.ttl, 22)}</td></tr>
<tr><td>Kelas</td><td>: ${titik(d.kelas, 19)}</td></tr>
<tr><td>Orang Tua</td><td>: ${titik(d.ortu, 24)}</td></tr>
<tr><td>Alamat</td><td>: ${titik(d.alamat, 30)}</td></tr>
<tr><td>Alasan</td><td>: ${titik(d.alasan, 26)}</td></tr></table>
<p>Kami bersedia menerima mutasi dari Sekolah/Madrasah yang Bapak/Ibu kelola dengan beberapa persyaratan :</p>
<ol style="margin-left:24px">${syarat.map((x) => `<li>${h(x)}</li>`).join("")}</ol>
<p style="margin-top:16px">Demikian atas perhatian dan kerjasamanya disampaikan terima kasih.</p>
</div></div>`;
      return { main, ttd: c.ttd({ tanggal: false, jabatan: "Kepala<br/>MTs. Al Qodiri I Jember" }) };
    },
  },
  {
    key: "pinjam_barang",
    label: "Peminjaman Barang",
    kode: "PJM",
    kategori: "Umum",
    perihal: "Permohonan Peminjaman Barang",
    needSiswa: false,
    fields: [
      { name: "kepada", label: "Kepada (Yth.)", full: true },
      { name: "alamat_tujuan", label: "Alamat tujuan (Jl.)", full: true },
      { name: "kegiatan", label: "Nama kegiatan", full: true },
      { name: "hari_tanggal", label: "Hari / Tanggal", type: "date" },
      { name: "waktu", label: "Waktu" },
      { name: "tempat", label: "Tempat", default: "MTs Unggulan Al Qodiri I Jember", full: true },
      { name: "barang", label: "Barang yang dipinjam (satu per baris)", type: "textarea", full: true },
    ],
    pihak: (d) => d.kepada || "",
    body: (d) =>
      [
        `Kepada Yth. ${d.kepada || "..."}`,
        `Sehubungan dengan adanya kegiatan ${d.kegiatan || "..."} yang akan dilaksanakan pada ${hariTgl(d.hari_tanggal)}, waktu ${d.waktu || "..."}, tempat ${d.tempat || "..."}, kami mengharapkan kesediaan Bapak/Ibu untuk meminjamkan: ${baris(d.barang).join("; ") || "..."}`,
        `Demikian surat permohonan ini kami sampaikan. Atas kerjasamanya kami ucapkan banyak terima kasih.`,
      ].join("\n"),
    layout: (d, c) => {
      const barang = baris(d.barang);
      const main = `${LT_CSS}<div class="lt">
<table style="margin-bottom:18px">
<tr><td style="width:56px">Nomor</td><td>: ${h(c.nomor || "-")}</td></tr>
<tr><td>Lamp</td><td>: -</td></tr>
<tr><td>Hal</td><td>: Permohonan Peminjaman Barang</td></tr></table>
<div class="in">
<p style="letter-spacing:3px;margin-bottom:2px">Kepada</p>
<p style="margin:2px 0">Yth. <b>${titik(d.kepada, 34)}</b></p>
<p style="margin:2px 0 18px">Jl. ${titik(d.alamat_tujuan, 28)}</p>
<p><i>Assalaamu’alaikum Wr. Wb.</i></p>
<p>Puji syukur kehadirat Allah SWT, Sholawat serta salam tetap tercurah limpahkan kepada Nabi Muhammad SAW..</p>
<p>Sehubungan dengan adanya Kegiatan <b>${titik(d.kegiatan, 20)}</b> yang Insya Allah akan dilaksanakan pada :</p>
<table style="margin:8px 0 14px 0">
<tr><td style="width:100px">Hari/tanggal</td><td>: ${d.hari_tanggal ? h(hariTgl(d.hari_tanggal)) : "……………………………………"}</td></tr>
<tr><td>Waktu</td><td>: ${titik(d.waktu, 30)}</td></tr>
<tr><td>Tempat</td><td>: ${titik(d.tempat, 30)}</td></tr></table>
<p>Untuk itu kami mengharapkan kesediaan Bapak/Ibu untuk meminjamkan</p>
<ol style="font-weight:bold;margin:2px 0 8px 0">${(barang.length ? barang : ["……………………………"]).map((x) => `<li>${h(x)}</li>`).join("")}</ol>
<p style="margin-top:14px">Demikian surat permohonan ini kami sampaikan. Atas kerjasamanya kami ucapkan banyak terima kasih.</p>
<p><i>Wassalamu’alaikum Wr. Wb.</i></p>
</div></div>`;
      return { main, ttd: c.ttd({ tanggal: true, jabatan: "Kepala Madrasah" }) };
    },
  },
  {
    key: "selesai_meneliti",
    label: "Selesai Meneliti",
    kode: "PEN",
    kategori: "Umum",
    perihal: "Surat Keterangan Selesai Penelitian",
    needSiswa: false,
    fields: [
      { name: "nama", label: "Nama peneliti", full: true },
      { name: "nim", label: "NIM" },
      { name: "prodi", label: "Program Studi", default: "Pendidikan Agama Islam" },
      { name: "judul_penelitian", label: "Judul penelitian", type: "textarea", full: true },
      { name: "tanggal_mulai", label: "Mulai penelitian", type: "date" },
      { name: "tanggal_selesai", label: "Selesai penelitian", type: "date" },
    ],
    pihak: (d) => d.nama || "",
    body: (d) =>
      [
        `Yang bertanda tangan di bawah ini, Kepala ${NAMA_MADRASAH}, menerangkan bahwa:`,
        `Nama :: ${d.nama || "..."}`,
        `NIM :: ${d.nim || "..."}`,
        `Program Studi :: ${d.prodi || "..."}`,
        `Judul Penelitian :: ${d.judul_penelitian || "..."}`,
        `benar-benar telah melakukan penelitian di lembaga kami sejak ${tglPenelitian(d.tanggal_mulai, d.tanggal_selesai)}.`,
        `Demikian surat keterangan ini dibuat untuk digunakan sebagaimana mestinya.`,
      ].join("\n"),
    layout: (d, c) => {
      const kosong = "……………………………………";
      const main = `${LT_CSS}<div class="lt">
<table style="width:100%;margin-bottom:14px">
<tr><td style="width:84px">Nomor</td><td>: ${h(c.nomor || "-")}</td><td style="text-align:right;white-space:nowrap">${h(c.tgl)}</td></tr>
<tr><td>Perihal</td><td colspan="2">: Surat Keterangan Selesai Penelitian</td></tr></table>
<p style="text-align:left;margin-top:18px">Yang bertanda tangan dibawah ini:</p>
<table>
<tr><td style="width:150px">Nama</td><td style="width:14px">:</td><td>${h(c.kepala.nama)}</td></tr>
<tr><td>Jabatan</td><td>:</td><td>Kepala MTs Al Qodiri I Jember</td></tr></table>
<p style="text-align:left;margin-top:18px">Menerangkan bahwa :</p>
<table>
<tr><td style="width:150px">Nama</td><td style="width:14px">:</td><td>${d.nama ? h(d.nama) : kosong}</td></tr>
<tr><td>NIM</td><td>:</td><td>${d.nim ? h(d.nim) : kosong}</td></tr>
<tr><td>Program Studi</td><td>:</td><td>${d.prodi ? h(d.prodi) : kosong}</td></tr>
<tr><td style="vertical-align:top">Judul Penelitian</td><td style="vertical-align:top">:</td><td style="text-align:left">${d.judul_penelitian ? h(d.judul_penelitian) : kosong}</td></tr></table>
<p style="margin-top:26px">benar-benar telah melakukan penelitian di lembaga kami sejak ${h(tglPenelitian(d.tanggal_mulai, d.tanggal_selesai))}.</p>
<p>Demikian surat keterangan ini dibuat untuk digunakan sebagaimana mestinya.</p>
</div>`;
      return { main, ttd: c.ttd({ tanggal: false, jabatan: "Kepala<br/>MTs. Al Qodiri I Jember" }) };
    },
  },
  {
    key: "permohonan_izin",
    label: "Permohonan Izin",
    kode: "PI",
    kategori: "Umum",
    perihal: "Permohonan Izin",
    needSiswa: false,
    fields: [
      { name: "kepada", label: "Yth. (pengurus)", default: "Pengurus Putri PP Al-Qodiri I" },
      { name: "kegiatan", label: "Nama kegiatan", full: true },
      { name: "hari_tanggal", label: "Hari/Tanggal" },
      { name: "jam", label: "Jam (contoh: 08.00)" },
      { name: "acara", label: "Acara" },
      { name: "peserta", label: "Peserta yang diizinkan (satu nama per baris)", type: "textarea", full: true },
    ],
    pihak: (d) => d.kegiatan || "",
    body: (d) =>
      [
        `Sehubungan dengan kegiatan ${d.kegiatan || "..."} yang akan dilaksanakan pada`,
        `Hari/Tanggal :: ${d.hari_tanggal || "..."}`,
        `Jam :: ${d.jam ? d.jam + " s/d selesai" : "..."}`,
        `Acara :: ${d.acara || "..."}`,
        `Oleh karena itu, kami mohon agar memberikan ijin kepada :`,
        ...(String(d.peserta ?? "").trim() ? String(d.peserta).split("\n").filter((x) => x.trim()).map((x, i) => `${i + 1}. ${x.trim()}`) : ["1. ......", "2. ......"]),
        `Untuk mengikuti kegiatan tersebut`,
        `Demikian surat ini kami buat, atas ijinnya kami sampaikan terima kasih.`,
      ].join("\n"),
    layout: (d, c) => {
      const peserta = String(d.peserta ?? "")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      const daftar = peserta.length ? peserta.map((x) => `<li>${h(x)}</li>`).join("") : "<li>.......</li><li>.......</li>";
      const main = `${LT_CSS}<div class="lt">
<table style="margin-bottom:12px">
<tr><td style="width:60px">Nomor</td><td>: ${h(c.nomor || "-")}</td></tr>
<tr><td>Lamp.</td><td>: -</td></tr>
<tr><td>Hal</td><td>: <b><u>Permohonan Izin</u></b></td></tr></table>
<p style="margin-top:22px;text-align:left;letter-spacing:2px">Kepada</p>
<p style="margin:0;text-align:left">Yth. <b>${h(d.kepada || "Pengurus Putri PP Al-Qodiri I")}</b></p>
<p style="margin:0;text-align:left">Di – <u>Tempat</u></p>
<p style="margin-top:22px;text-align:left"><i>Assalaamu’alaikum Wr. Wb.</i></p>
<p>Puji syukur kehadirat Alloh SWT, Sholawat dan Salam tetap tercurah limpahkan kepada Nabi Muhammad SAW.</p>
<p style="text-align:left;margin-bottom:0">Sehubungan dengan kegiatan ${d.kegiatan ? h(d.kegiatan) : "……………………"} yang akan dilaksanakan pada</p>
<table class="in" style="margin-left:24px">
<tr><td style="width:110px">Hari/Tanggal</td><td>: ${d.hari_tanggal ? h(d.hari_tanggal) : "……………"}</td></tr>
<tr><td>Jam</td><td>: ${d.jam ? h(d.jam) + " s/d selesai" : "………s/d selesai"}</td></tr>
<tr><td>Acara</td><td>: ${d.acara ? h(d.acara) : "……………"}</td></tr></table>
<p style="text-align:left;margin-top:10px">Oleh karena itu, kami mohon agar memberikan ijin kepada :</p>
<ol style="list-style:decimal;padding-left:26px;margin:0 0 12px">${daftar}</ol>
<p style="text-align:left">Untuk mengikuti kegiatan tersebut</p>
<p>Demikian surat ini kami buat, atas ijinnya kami sampaikan terima kasih.</p>
<p style="text-align:left"><i>Wassalaamu’alaikum Wr. Wb.</i></p>
</div>`;
      return { main, ttd: c.ttd() };
    },
  },
];

export const getTemplate = (key?: string | null) => TEMPLATES.find((t) => t.key === key);
