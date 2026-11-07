import { NAMA_MADRASAH } from "./identitas";
import { qrSvg } from "./qr";

export const potong = (v: any, n: number) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
const tgl = (v?: string | null) => (v ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

const baris = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join("\n");

/** Tautan verifikasi keaslian (halaman publik /verifikasi). Hanya dibuat di browser dan bila id tersedia. */
export function urlVerifikasi(tipe: "surat" | "siswa", id?: string | null): string {
  if (!id || typeof window === "undefined") return "";
  return `${window.location.origin}/verifikasi?t=${tipe}&k=${id}`;
}

export type QrSurat = {
  id?: string | null;
  jenis?: string | null; // Surat Keluar / Surat Masuk
  nomor_surat?: string | null;
  klasifikasi?: string | null;
  tanggal?: string | null;
  perihal?: string | null;
  pihak?: string | null;
  siswa?: string | null;
  status?: string | null;
};

/** Isi QR untuk surat (cetak maupun arsip): data inti dokumen, ringkas agar mudah dipindai. */
export function qrSurat(r: QrSurat): string {
  return baris(
    NAMA_MADRASAH,
    (r.jenis || "SURAT").toUpperCase(),
    `No: ${potong(r.nomor_surat || "-", 60)}`,
    r.klasifikasi && `Kode: ${potong(r.klasifikasi, 20)}`,
    r.tanggal && `Tgl: ${tgl(r.tanggal)}`,
    `Perihal: ${potong(r.perihal || "-", 80)}`,
    r.pihak && `${r.jenis === "Surat Masuk" ? "Dari" : "Kepada"}: ${potong(r.pihak, 50)}`,
    r.siswa && `Siswa: ${potong(r.siswa, 40)}`,
    r.status && `Status: ${potong(r.status, 15)}`,
    urlVerifikasi("surat", r.id) && `Cek keaslian: ${urlVerifikasi("surat", r.id)}`
  );
}

/** Isi QR untuk lembar Buku Induk siswa. */
export function qrBukuInduk(s: any, b: any): string {
  const ttl = [s.tempat_lahir, tgl(s.tanggal_lahir)].filter(Boolean).join(", ");
  return baris(
    "BUKU INDUK SISWA",
    NAMA_MADRASAH,
    `Nama: ${potong(s.nama_lengkap, 50)}`,
    `NIS: ${s.nis || "-"}  NISN: ${s.nisn || "-"}`,
    b?.nism && `NISM: ${b.nism}`,
    ttl && `TTL: ${potong(ttl, 45)}`,
    s.jenis_kelamin && `JK: ${s.jenis_kelamin}`,
    s.kelas_nama && `Kelas: ${s.kelas_nama}`,
    (b?.nama_ayah || b?.nama_ibu) && `Ortu: ${potong([b?.nama_ayah, b?.nama_ibu].filter(Boolean).join(" / "), 60)}`,
    urlVerifikasi("siswa", s.id) && `Cek keaslian: ${urlVerifikasi("siswa", s.id)}`
  );
}

/** Blok HTML QR (untuk dicetak di dokumen). */
export function qrBlokHtml(isi: string, mm = 26, caption = "Pindai untuk data dokumen"): string {
  return `<div class="qrdoc">${qrSvg(isi, `${mm}mm`)}<div class="qrcap">${caption}</div></div>`;
}

export const QR_CSS = `
  .qrdoc{display:inline-block;text-align:center;font-family:Arial,sans-serif}
  .qrdoc svg{display:block}
  .qrcap{font-size:6.5pt;line-height:1.1;margin-top:-1mm}
`;
