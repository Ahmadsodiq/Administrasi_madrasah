// Pengaturan Buku Tamu bersama: dipakai menu Buku Tamu (admin/piket)
// dan halaman publik /tamu. Nilai bawaan harus sama dengan
// supabase/buku_tamu.sql.

export type PengaturanBukuTamu = {
  id: number;
  aktif: boolean;
  judul_sambutan: string;
  subjudul: string;
  kolom_instansi: boolean;
  kolom_alamat: boolean;
  kolom_telepon: boolean;
  kolom_keperluan: boolean;
  kolom_bertemu: boolean;
  kolom_rombongan: boolean;
  kolom_catatan: boolean;
  kolom_tanda_tangan: boolean;
  kolom_foto: boolean;
  fitur_jam_keluar: boolean;
  fitur_tambah_manual: boolean;
  fitur_statistik: boolean;
  fitur_ekspor: boolean;
  daftar_keperluan: string;
  gambar_latar: string | null;
};

export const ATUR_BUKU_TAMU_BAWAAN: PengaturanBukuTamu = {
  id: 1,
  aktif: true,
  judul_sambutan: "Selamat Datang",
  subjudul: "Silakan isi buku tamu berikut ini.",
  kolom_instansi: true,
  kolom_alamat: false,
  kolom_telepon: true,
  kolom_keperluan: true,
  kolom_bertemu: true,
  kolom_rombongan: true,
  kolom_catatan: false,
  kolom_tanda_tangan: true,
  kolom_foto: false,
  fitur_jam_keluar: true,
  fitur_tambah_manual: true,
  fitur_statistik: true,
  fitur_ekspor: true,
  daftar_keperluan:
    "Bertemu Kepala Madrasah\nUrusan Tata Usaha\nWali Murid\nDinas / Instansi\nLainnya",
  gambar_latar: null,
};

/** True bila error Supabase karena tabel buku tamu belum dibuat. */
export function tabelBukuTamuHilang(
  error: { code?: string; message?: string } | null
) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|could not find the table/i.test(error.message ?? "")
  );
}
