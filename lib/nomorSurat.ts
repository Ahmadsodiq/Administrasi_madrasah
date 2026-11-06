export const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export const FORMAT_DEFAULT = "{no}/{kode}/{klasifikasi}/{bulan}/{tahun}";

export type PengaturanSurat = {
  kode_madrasah: string;
  format_nomor: string;
  digit: number;
  urut_per: "semua" | "klasifikasi";
  reset_tahunan: boolean;
};

// Harus sama dengan fungsi ambil_nomor_surat di supabase/nomor_surat.sql.
export function formatNomor(p: PengaturanSurat, no: number, klasifikasi: string, tanggal = new Date()) {
  return (p.format_nomor || FORMAT_DEFAULT)
    .replaceAll("{no}", String(no).padStart(p.digit || 3, "0"))
    .replaceAll("{kode}", p.kode_madrasah)
    .replaceAll("{klasifikasi}", klasifikasi || "-")
    .replaceAll("{bulan}", ROMAWI[tanggal.getMonth()])
    .replaceAll("{tahun}", String(tanggal.getFullYear()));
}
