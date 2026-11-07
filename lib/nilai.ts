import { supabase } from "./supabase";
import type { NilaiMap } from "./mapel";

/** Muat nilai semester, prestasi, (dan tapel) satu siswa untuk Buku Induk. Gagal = kosong (tabel mungkin belum dibuat). */
export async function muatTambahanInduk(siswaId: string): Promise<{ nilai: NilaiMap; tapel: Record<number, string>; prestasi: any[] }> {
  const db = supabase();
  const [n, p]: any[] = await Promise.all([
    db.from("nilai_siswa").select("semester,mapel,nilai,tapel").eq("siswa_id", siswaId),
    db.from("prestasi_siswa").select("tanggal,nama_prestasi,tingkat,peringkat").eq("siswa_id", siswaId).order("tanggal", { ascending: true }),
  ]);
  const nilai: NilaiMap = {};
  const tapel: Record<number, string> = {};
  (n.data ?? []).forEach((r: any) => {
    (nilai[r.semester] ??= {})[r.mapel] = Number(r.nilai);
    if (r.tapel) tapel[r.semester] = r.tapel;
  });
  return { nilai, tapel, prestasi: p.data ?? [] };
}
