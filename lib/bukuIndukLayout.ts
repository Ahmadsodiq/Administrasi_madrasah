import { esc } from "./cetak";
import { NAMA_MADRASAH } from "./identitas";
import { fotoSrc } from "./foto";
import { qrSvg } from "./qr";
import { qrBukuInduk } from "./qrData";
import { getQrAktif } from "./qrPref";
import { MAPEL_A, MAPEL_B, KOLOM_NILAI, fmtNilai, jumlahRata, type NilaiMap } from "./mapel";

// Susunan halaman Buku Induk mengikuti sheet "CETAK BUKIN" pada
// APLIKASI_BUKU_INDUK (Bagian I–IX, kolom kiri data siswa, kolom kanan nilai).
// Dipakai untuk pratinjau di layar DAN untuk cetak, supaya tampilannya sama.

export type BIMurid = {
  id?: string | null;
  nis?: string | null;
  nisn?: string | null;
  nama_lengkap: string;
  jenis_kelamin?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  agama?: string | null;
  alamat?: string | null;
  kelas_nama?: string | null;
};

const KKM = 75;

const fmtTgl = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";

const jk = (v?: string | null) => (v === "L" ? "Laki-laki" : v === "P" ? "Perempuan" : v || "");

const dots = (w = 70) => `<span class="bi-dots" style="min-width:${w}px"></span>`;
const val = (v: any, w?: number) => (v ? esc(v) : dots(w));

function kvRow(no: string | number, label: string, value: string) {
  return `<tr><td class="bi-no">${no}</td><td class="bi-lbl">${esc(label)}</td><td class="bi-sep">:</td><td>${value}</td></tr>`;
}
const kvTable = (rows: string) => `<table class="bi-kv">${rows}</table>`;
const sec = (rom: string, title: string) => `<div class="bi-sec"><b>${rom}</b>&nbsp; ${esc(title)}</div>`;

const blankRows = (n: number, cols: number, first = false) =>
  Array.from({ length: n }, (_, i) =>
    `<tr>${first ? `<td class="c">${i + 1}</td>` : ""}${Array.from({ length: cols - (first ? 1 : 0) }, () => "<td>&nbsp;</td>").join("")}</tr>`
  ).join("");

function nilaiRows(list: string[], startNo: number | undefined, nilai?: NilaiMap) {
  return list
    .map((m, i) => {
      const sel = KOLOM_NILAI.map((k) => {
        const v = nilai?.[k]?.[m];
        return typeof v === "number" ? `<td class="c">${fmtNilai(v)}</td>` : "<td>&nbsp;</td>";
      }).join("");
      return `<tr><td class="c">${startNo ? startNo + i : ""}</td><td>${esc(m)}</td><td class="c">${KKM}</td>${sel}</tr>`;
    })
    .join("");
}

export function bukuIndukHtml(s: BIMurid, b: any): string {
  const pasFoto = b?.foto_url
    ? `<div class="bi-foto"><img src="${esc(fotoSrc(b.foto_url, 300))}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover"/></div>`
    : `<div class="bi-foto">FOTO<br/>3 x 4</div>`;
  const alamatOrtu = b?.alamat_ortu || s.alamat;
  // nilai semester, tapel, dan prestasi (dimuat terpisah; boleh kosong)
  const nilai: NilaiMap | undefined = b?.nilai;
  const tp = (smt: number) => esc(b?.tapel?.[smt] || b?.tapel?.[smt + 1] || "....../......");
  const prestasiTeks = ((b?.prestasi ?? []) as any[])
    .slice(0, 4)
    .map((p) => [p.peringkat, p.nama_prestasi, p.tingkat && `(${p.tingkat}${p.tanggal ? " " + String(p.tanggal).slice(0, 4) : ""})`].filter(Boolean).join(" "))
    .join("; ");
  const piagam = [prestasiTeks, b?.catatan].filter(Boolean).join(" — ").slice(0, 230);

  const kiri =
    sec("I", "SISWA") +
    `<div class="bi-head">${pasFoto}${kvTable(
      kvRow("", "NIS", val(s.nis)) + kvRow("", "NISM", val(b?.nism)) + kvRow("", "NISN", val(s.nisn))
    )}</div>` +
    kvTable(
      kvRow(1, "Nama", `<b>${val(s.nama_lengkap)}</b>`) +
        kvRow(2, "Jenis kelamin", val(jk(s.jenis_kelamin))) +
        kvRow(3, "Tempat, tanggal lahir", val([s.tempat_lahir, fmtTgl(s.tanggal_lahir)].filter(Boolean).join(", "))) +
        kvRow(4, "Anak ke", val(b?.anak_ke, 40) + (b?.status_dalam_keluarga ? ` (${esc(b.status_dalam_keluarga)})` : "")) +
        kvRow(5, "Jumlah saudara", `Kandung ${b?.jumlah_saudara != null ? esc(b.jumlah_saudara) : dots(30)} orang &nbsp; Tiri ${dots(30)} orang`) +
        kvRow(6, "Alamat", val(s.alamat))
    ) +
    sec("II", "ORANG TUA / WALI") +
    kvTable(
      kvRow(7, "Nama orang tua", `Ayah : ${val(b?.nama_ayah, 80)}<br/>Ibu : ${val(b?.nama_ibu, 80)}`) +
        kvRow(8, "Pendidikan orang tua", `Ayah : ${val(b?.pendidikan_ayah, 80)}<br/>Ibu : ${val(b?.pendidikan_ibu, 80)}`) +
        kvRow(9, "Pekerjaan orang tua", `Ayah : ${val(b?.pekerjaan_ayah, 80)}<br/>Ibu : ${val(b?.pekerjaan_ibu, 80)}`) +
        kvRow(10, "Agama", `Ayah : ${val(s.agama, 60)}<br/>Ibu : ${val(s.agama, 60)}`) +
        kvRow(11, "Alamat orang tua", val(alamatOrtu)) +
        kvRow(12, "Nama wali", val(b?.nama_wali) + (b?.nama_wali && b?.hubungan_wali ? ` (${esc(b.hubungan_wali)})` : "")) +
        kvRow(13, "Pekerjaan wali", val(b?.pekerjaan_wali)) +
        kvRow(14, "Alamat wali", val(b?.alamat_wali || (b?.nama_wali ? alamatOrtu : "")))
    ) +
    sec("III", "MASUK MADRASAH INI") +
    kvTable(
      kvRow(15, "Dari SD / MI", val(b?.asal_sekolah)) +
        kvRow(16, "Tanggal", val(fmtTgl(b?.tanggal_masuk))) +
        kvRow(17, "Kelas", val(s.kelas_nama, 40)) +
        kvRow(18, "Alamat SD / MI", val(b?.alamat_sekolah_asal, 150)) +
        kvRow(19, "Nilai Ijazah / STTB", [b?.nomor_ijazah_sd ? "No. " + esc(b.nomor_ijazah_sd) : "", b?.tahun_ijazah_sd ? "Th. " + esc(b.tahun_ijazah_sd) : ""].filter(Boolean).join(" &nbsp; "))
    ) +
    `<table class="bi-grid"><thead><tr><th rowspan="2" style="width:28px">No</th><th rowspan="2">MATA PELAJARAN</th><th colspan="2">NILAI</th></tr>
      <tr><th style="width:60px">ANGKA</th><th style="width:60px">HURUF</th></tr></thead>
      <tbody>${blankRows(5, 4, true)}</tbody></table>` +
    sec("IV", "MENINGGALKAN MADRASAH INI") +
    kvTable(
      kvRow(20, "Tanggal", val(fmtTgl(b?.tanggal_keluar))) +
        kvRow(21, "Alasan", val(b?.keterangan_keluar)) +
        kvRow(22, "Kelanjutan", val(b?.melanjutkan_ke, 150))
    ) +
    sec("V", "PEMBAYARAN PERAN SERTA MASYARAKAT") +
    `<table class="bi-grid"><thead><tr><th style="width:28px">NO</th><th>TAPEL</th><th>NAMA BAYAR</th><th>BESAR DANA</th><th>TGL</th></tr></thead>
      <tbody>${blankRows(5, 5, true)}</tbody></table>`;

  const semHead = Array.from({ length: 6 }, (_, i) => `<th>SMT ${i + 1}</th>`).join("");
  const six = (n: number) => "<td>&nbsp;</td>".repeat(n);

  const kanan =
    sec("VI", "PENILAIAN HASIL BELAJAR") +
    `<table class="bi-grid bi-nilai"><thead>
      <tr><th rowspan="2" style="width:20px">&nbsp;</th><th rowspan="2">A &nbsp;MATA PELAJARAN</th><th rowspan="2" style="width:30px">KKM</th>
        <th colspan="2">TAPEL ${tp(1)}</th><th colspan="2">TAPEL ${tp(3)}</th><th colspan="2">TAPEL ${tp(5)}</th>
        <th rowspan="2">UM</th><th rowspan="2">IJAZAH</th></tr>
      <tr>${semHead}</tr>
     </thead><tbody>
      <tr class="bi-grp"><td colspan="11">KELOMPOK A</td></tr>
      ${nilaiRows(MAPEL_A, 1, nilai)}
      <tr class="bi-grp"><td colspan="11">KELOMPOK B</td></tr>
      ${nilaiRows(MAPEL_B, 1, nilai)}
      <tr><td colspan="3"><b>JUMLAH</b></td>${KOLOM_NILAI.map((k) => { const j = jumlahRata(nilai, k); return j ? `<td class="c">${fmtNilai(j.jumlah)}</td>` : "<td>&nbsp;</td>"; }).join("")}</tr>
      <tr><td colspan="3"><b>RATA-RATA</b></td>${KOLOM_NILAI.map((k) => { const j = jumlahRata(nilai, k); return j ? `<td class="c">${fmtNilai(j.rata)}</td>` : "<td>&nbsp;</td>"; }).join("")}</tr>
     </tbody></table>` +
    `<table class="bi-grid bi-small"><thead><tr><th style="width:150px">B &nbsp;KEGIATAN EKSTRAKURIKULER</th>${semHead}</tr>
      <tr><th></th>${"<th>PREDIKAT</th>".repeat(6)}</tr></thead><tbody>
      ${["1.", "2.", "3.", "4."].map((n) => `<tr><td>${n}</td>${six(6)}</tr>`).join("")}
     </tbody></table>` +
    `<table class="bi-grid bi-small"><thead><tr><th style="width:150px">C &nbsp;KETIDAKHADIRAN</th>${"<th>JUMLAH</th>".repeat(6)}</tr></thead><tbody>
      <tr><td>1. SAKIT &nbsp;(S)</td>${six(6)}</tr>
      <tr><td>2. IZIN &nbsp;(I)</td>${six(6)}</tr>
      <tr><td>3. TANPA KETERANGAN / ALPA &nbsp;(A)</td>${six(6)}</tr>
      <tr><td><b>Naik / Tidak Naik, Lulus / Tidak Lulus</b></td>${"<td class='c'>N / TN</td>".repeat(5)}<td class="c">Lulus / Tidak</td></tr>
     </tbody></table>` +
    `<div class="bi-tail">${getQrAktif() ? `<div class="bi-qr">${qrSvg(qrBukuInduk(s, b), "30mm")}<div>Pindai: data siswa</div></div>` : ""}` +
    sec("VII", "STTB / IJAZAH DARI MADRASAH TSANAWIYAH INI") +
    kvTable(kvRow("23.", "Nomor", val(b?.nomor_ijazah, 150)) + kvRow("24.", "Tanggal", dots(150)) + kvRow("25.", "Tanggal diberikan", dots(150))) +
    sec("VIII", "SEKOLAH LANJUTAN") +
    kvTable(kvRow("26.", "Melanjutkan ke", val(b?.melanjutkan_ke, 150))) +
    sec("IX", "LAIN-LAIN") +
    `<div class="bi-line"><b>27.</b> Piagam penghargaan yang pernah diterima</div>
     <div class="bi-line2">${piagam ? esc(piagam) : dots(300)}</div>
     <div class="bi-line"><b>28.</b> Surat keterangan yang pernah diberikan oleh madrasah ini</div>
     <div class="bi-line2">${dots(300)}</div></div>`

  return `<div class="bi">
    <div class="bi-title">BUKU INDUK SISWA<br/><span>${esc(NAMA_MADRASAH)}</span></div>
    <div class="bi-cols"><div class="bi-left">${kiri}</div><div class="bi-right">${kanan}</div></div>
  </div>`;
}

export const BI_CSS = `
.bi{font-family:'Times New Roman',serif;font-size:9pt;line-height:1.3;color:#000;background:#fff;text-align:left}
.bi *{box-sizing:border-box}
.bi-title{text-align:center;font-weight:bold;font-size:13pt;margin-bottom:6px}
.bi-title span{font-size:10pt;font-weight:normal}
.bi-cols{display:flex;gap:14px;align-items:flex-start}
.bi-left{width:42%}
.bi-right{width:58%}
.bi-sec{background:#e4e4e4;border:1px solid #000;padding:2px 5px;margin:6px 0 3px;font-size:9pt}
.bi-head{display:flex;gap:8px;align-items:flex-start}
.bi-foto{width:60px;height:80px;border:1px solid #000;display:flex;align-items:center;justify-content:center;text-align:center;font-size:7.5pt;flex:none}
table.bi-kv{border-collapse:collapse;width:100%}
table.bi-kv td{padding:1px 3px;vertical-align:top}
.bi-no{width:24px;text-align:right}
.bi-lbl{width:130px}
.bi-sep{width:8px}
.bi-dots{display:inline-block;border-bottom:1px dotted #000;height:1em;vertical-align:baseline}
table.bi-grid{border-collapse:collapse;width:100%;margin-top:3px}
table.bi-grid th,table.bi-grid td{border:1px solid #000;padding:2px 3px;font-weight:normal}
table.bi-grid th{text-align:center;font-weight:bold;background:#f1f1f1;font-size:8pt}
table.bi-grid td.c{text-align:center}
table.bi-nilai td:nth-child(n+3){text-align:center}
tr.bi-grp td{font-weight:bold;background:#f7f7f7}
table.bi-small{font-size:8pt}
.bi-tail{position:relative}
.bi-qr{position:absolute;right:2px;top:22px;text-align:center;font-size:6.5pt;line-height:1.1;z-index:1;background:#fff}
.bi-qr svg{display:block;margin:0 auto}
.bi-line{padding:1px 3px}
.bi-line2{padding:1px 3px 1px 22px}
`;

export const BI_PRINT_CSS = `
@page{size:A4 landscape;margin:8mm}
.kop{display:none}
body{padding:0 !important;font-size:9pt !important;position:relative}
body::before{content:"";position:fixed;left:50%;top:53%;transform:translate(-50%,-50%);width:118vw;height:118vw;background:url(/logo.png) center/contain no-repeat;opacity:.10;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bi{zoom:0.66;position:relative}
${BI_CSS}
`;
