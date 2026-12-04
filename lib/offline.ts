// Antrian simpan offline untuk daftar hadir petugas piket.
// Perubahan disimpan di localStorage perangkat saat internet putus, lalu dikirim
// ke server saat tersambung lagi. Satu entri per tanggal; yang terakhir disimpan
// yang dikirim (last write wins).

export type AntrianItem = { tanggal: string; data: Record<string, any>; waktu: string };

const KUNCI_ANTRIAN = "am-antrian-piket";

function baca<T>(kunci: string, awal: T): T {
  try {
    const v = window.localStorage.getItem(kunci);
    return v ? (JSON.parse(v) as T) : awal;
  } catch {
    return awal;
  }
}

function tulis(kunci: string, nilai: unknown): boolean {
  try {
    window.localStorage.setItem(kunci, JSON.stringify(nilai));
    return true;
  } catch {
    return false;
  }
}

export const antrianBaca = (): AntrianItem[] => baca<AntrianItem[]>(KUNCI_ANTRIAN, []);

export function antrianTambah(tanggal: string, data: Record<string, any>): boolean {
  const sisa = antrianBaca().filter((x) => x.tanggal !== tanggal);
  sisa.push({ tanggal, data, waktu: new Date().toISOString() });
  return tulis(KUNCI_ANTRIAN, sisa);
}

export function antrianHapus(tanggal: string) {
  tulis(KUNCI_ANTRIAN, antrianBaca().filter((x) => x.tanggal !== tanggal));
}

// Cache data terakhir yang berhasil dimuat, dipakai saat offline.
export const cacheBaca = <T>(kunci: string, awal: T): T => baca<T>("am-cache-" + kunci, awal);
export const cacheTulis = (kunci: string, nilai: unknown) => tulis("am-cache-" + kunci, nilai);

export function apakahGangguanJaringan(pesan?: string | null): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  return /failed to fetch|networkerror|network|load failed/i.test(pesan || "");
}

// Kirim antrian satu per satu. Berhenti saat jaringan putus. Entri yang ditolak server
// (misalnya karena izin) tetap di antrian dan pesannya dikembalikan.
export async function kirimAntrian(db: any): Promise<{ terkirim: number; sisa: number; pesanGagal?: string }> {
  let terkirim = 0;
  let pesanGagal: string | undefined;
  for (const item of antrianBaca()) {
    const { error } = await db.from("piket_harian").upsert(item.data, { onConflict: "tanggal" });
    if (error) {
      if (apakahGangguanJaringan(error.message)) break;
      pesanGagal = error.message;
      continue;
    }
    terkirim++;
    // hapus hanya entri yang baru dikirim; simpanan baru untuk tanggal yang sama tetap ada
    tulis(
      KUNCI_ANTRIAN,
      antrianBaca().filter((x) => !(x.tanggal === item.tanggal && x.waktu === item.waktu)),
    );
  }
  return { terkirim, sisa: antrianBaca().length, pesanGagal };
}
