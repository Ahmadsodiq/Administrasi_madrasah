import { bukaCetak, esc } from "./cetak";
import { fotoSrc } from "./foto";
import { qrSvg } from "./qr";
import { potong, urlVerifikasi } from "./qrData";
import { getQrAktif } from "./qrPref";

const tgl = (v: any) => (v ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const tglPanjang = (v: any) => (v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "—");

const CSS = `
 body{font-size:11pt}
 .rw-judul{text-align:center;font-weight:bold;font-size:14pt;text-decoration:underline;margin:4px 0 14px}
 .rw-head{display:flex;gap:18px;align-items:flex-start;margin-bottom:10px}
 .rw-foto{width:30mm;height:40mm;border:1px solid #000;flex:none;display:flex;align-items:center;justify-content:center;font-size:9pt;text-align:center;overflow:hidden}
 .rw-foto img{width:100%;height:100%;object-fit:cover}
 .rw-id{border-collapse:collapse;flex:1}
 .rw-id td{padding:1px 6px 1px 0;vertical-align:top;font-size:11pt}
 .rw-id td.l{width:130px}
 .rw-qr{flex:none;text-align:center;font-size:7pt;line-height:1.1}
 .rw-qr svg{display:block;margin:0 auto 2px}
 .rw-sum{margin:6px 0 10px;font-size:10.5pt}
 h4.rw-h{margin:12px 0 4px;font-size:11.5pt;text-transform:uppercase}
 table.rw-t{width:100%;border-collapse:collapse;font-size:10pt;page-break-inside:auto}
 table.rw-t th,table.rw-t td{border:1px solid #000;padding:3px 5px;vertical-align:top;text-align:left}
 table.rw-t th{background:#eee}
 table.rw-t tr{page-break-inside:avoid}
 .rw-kosong{text-align:center;color:#555;font-style:italic}
`;

function tabel(judul: string, kolom: string[], baris: string[][], kosong: string) {
  return `<h4 class="rw-h">${esc(judul)}</h4><table class="rw-t"><thead><tr>${kolom.map((k) => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>${
    baris.length
      ? baris.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
      : `<tr><td class="rw-kosong" colspan="${kolom.length}">${esc(kosong)}</td></tr>`
  }</tbody></table>`;
}

export type RiwayatData = { siswa: any; abs: any[]; pel: any[]; lay: any[]; pres: any[]; peny: any[] };

/** Cetak Riwayat Siswa (dengan foto) — kop surat sama seperti dokumen lain. */
export function cetakRiwayat(d: RiwayatData) {
  const s = d.siswa ?? {};
  const hitung = (x: string) => d.abs.filter((a) => a.status === x).length;
  const poin = d.pel.reduce((n, p) => n + (Number(p.poin) || 0), 0);
  const kelas = Array.isArray(s.kelas) ? s.kelas[0]?.nama_kelas : s.kelas?.nama_kelas;

  const foto = s.foto_url
    ? `<div class="rw-foto"><img src="${esc(fotoSrc(s.foto_url, 300))}" alt="" referrerpolicy="no-referrer"/></div>`
    : `<div class="rw-foto">FOTO<br/>3 x 4</div>`;

  const isiQr = [
    "RIWAYAT SISWA",
    `Nama: ${potong(s.nama_lengkap, 50)}`,
    `NIS/NISN: ${s.nis || "-"} / ${s.nisn || "-"}`,
    kelas && `Kelas: ${kelas}`,
    `Poin pelanggaran: ${poin}`,
    `Prestasi: ${d.pres.length}`,
    `Dicetak: ${new Date().toISOString().slice(0, 10)}`,
    urlVerifikasi("siswa", s.id) && `Cek keaslian: ${urlVerifikasi("siswa", s.id)}`,
  ]
    .filter(Boolean)
    .join("\n");
  const qr = getQrAktif() ? `<div class="rw-qr">${qrSvg(isiQr, "26mm")}Pindai untuk data</div>` : "";

  const idRow = (l: string, v: any) => `<tr><td class="l">${esc(l)}</td><td>: ${esc(v || "—")}</td></tr>`;
  const body =
    `<div class="rw-judul">RIWAYAT SISWA</div>` +
    `<div class="rw-head">${foto}<table class="rw-id"><tbody>` +
    idRow("Nama", s.nama_lengkap) +
    idRow("NIS / NISN", `${s.nis || "—"} / ${s.nisn || "—"}`) +
    idRow("Kelas", kelas) +
    idRow("Tempat, tgl lahir", [s.tempat_lahir, s.tanggal_lahir ? tglPanjang(s.tanggal_lahir) : ""].filter(Boolean).join(", ")) +
    idRow("Jenis kelamin", s.jenis_kelamin === "L" ? "Laki-laki" : s.jenis_kelamin === "P" ? "Perempuan" : s.jenis_kelamin) +
    idRow("Alamat", s.alamat) +
    `</tbody></table>${qr}</div>` +
    `<div class="rw-sum"><b>Ringkasan:</b> Hadir ${hitung("Hadir")} · Izin ${hitung("Izin")} · Sakit ${hitung("Sakit")} · Alpa ${hitung("Alpa")} · Total poin pelanggaran ${poin} · Layanan BK ${d.lay.length} · Prestasi ${d.pres.length} · Riwayat penyakit ${d.peny.length}</div>` +
    tabel("Pelanggaran", ["Tanggal", "Pelanggaran", "Poin", "Tindak Lanjut"], d.pel.map((p) => [tgl(p.tanggal), p.jenis_pelanggaran || "—", String(p.poin ?? 0), p.tindak_lanjut || "—"]), "Belum ada pelanggaran.") +
    tabel("Layanan BK", ["Tanggal", "Layanan", "Topik", "Status"], d.lay.map((l) => [tgl(l.tanggal), l.jenis_layanan || "—", l.topik || "—", l.status || "—"]), "Belum ada layanan BK.") +
    tabel("Prestasi", ["Tanggal", "Prestasi", "Peringkat", "Tingkat"], d.pres.map((p) => [tgl(p.tanggal), p.nama_prestasi + (p.penyelenggara ? ` (${p.penyelenggara})` : ""), p.peringkat || "—", p.tingkat || "—"]), "Belum ada prestasi.") +
    tabel("Riwayat Penyakit", ["Waktu", "Penyakit", "Keterangan"], d.peny.map((p) => [tgl(p.tanggal), p.nama_penyakit, p.keterangan || "—"]), "Belum ada riwayat penyakit.");

  bukaCetak(`Riwayat - ${s.nama_lengkap ?? "Siswa"}`, body, CSS);
}
