// Daftar mata pelajaran Buku Induk, alias judul kolom Excel, dan helper nilai (murni, tanpa Supabase).
export const MAPEL_A = [
  "Al-Qur'an Hadits",
  "Akidah Akhlak",
  "Fikih",
  "Sejarah Kebudayaan Islam",
  "Pendidikan Kewarganegaraan",
  "Bahasa Indonesia",
  "Bahasa Arab",
  "Matematika",
  "Ilmu Pengetahuan Alam",
  "Ilmu Pengetahuan Sosial",
  "Bahasa Inggris",
];
export const MAPEL_B = ["Seni Budaya", "PJOK", "Informatika", "Mulok : Bahasa Jawa"];
export const SEMUA_MAPEL = [...MAPEL_A, ...MAPEL_B];

/** 1–6 = semester, 7 = Ujian Madrasah, 8 = Ijazah (sesuai kolom SMT 1–6, UM, IJAZAH di Buku Induk). */
export const KOLOM_NILAI = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const NAMA_SEMESTER: Record<number, string> = { 1: "Semester 1", 2: "Semester 2", 3: "Semester 3", 4: "Semester 4", 5: "Semester 5", 6: "Semester 6", 7: "Ujian Madrasah (UM)", 8: "Ijazah" };

const A = (nama: string, ...alias: string[]) => alias.map((a) => [a, nama] as const);
/** judul kolom (huruf kecil, tanpa simbol) -> nama mapel resmi */
export const ALIAS_MAPEL: Record<string, string> = Object.fromEntries([
  ...A("Al-Qur'an Hadits", "alquranhadits", "alquranhadis", "quranhadits", "quranhadis", "qh", "alquranhaditsqh", "alquran", "quran"),
  ...A("Akidah Akhlak", "akidahakhlak", "aqidahakhlak", "akidahakhlaq", "aqidahakhlaq", "aa"),
  ...A("Fikih", "fikih", "fiqih", "fiqh"),
  ...A("Sejarah Kebudayaan Islam", "ski", "sejarahkebudayaanislam", "sejarahkebudayaanislamski"),
  ...A("Pendidikan Kewarganegaraan", "pkn", "ppkn", "pancasila", "pendidikankewarganegaraan", "pendidikanpancasila", "pendidikanpancasiladankewarganegaraan"),
  ...A("Bahasa Indonesia", "bahasaindonesia", "bindonesia", "bindo", "indonesia"),
  ...A("Bahasa Arab", "bahasaarab", "barab", "arab"),
  ...A("Matematika", "matematika", "mtk", "mat"),
  ...A("Ilmu Pengetahuan Alam", "ipa", "ilmupengetahuanalam"),
  ...A("Ilmu Pengetahuan Sosial", "ips", "ilmupengetahuansosial"),
  ...A("Bahasa Inggris", "bahasainggris", "binggris", "bing", "inggris"),
  ...A("Seni Budaya", "senibudaya", "sbk", "senibudayadanprakarya", "senibudayaprakarya", "sb"),
  ...A("PJOK", "pjok", "pjkor", "penjaskes", "pendidikanjasmani", "pendidikanjasmanioahragadankesehatan", "pendidikanjasmaniolahragadankesehatan"),
  ...A("Informatika", "informatika", "tik", "prakarya", "informatikaprakarya"),
  ...A("Mulok : Bahasa Jawa", "mulokbahasajawa", "bahasajawa", "bj", "mulokbj", "mulok", "muatanlokal", "muatanlokalbahasajawa"),
]);

export type NilaiMap = Record<number, Record<string, number>>;

export const fmtNilai = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Jumlah & rata-rata satu kolom (semester). */
export function jumlahRata(nilai: NilaiMap | undefined, smt: number) {
  const v = SEMUA_MAPEL.map((m) => nilai?.[smt]?.[m]).filter((x): x is number => typeof x === "number");
  if (!v.length) return null;
  const j = v.reduce((a, b) => a + b, 0);
  return { jumlah: j, rata: j / v.length };
}

/** Teks semester dari sel/nama sheet: "1".."6", "semester 3", "smt4", "UM", "ijazah" -> 1..8 */
export function bacaSemester(v: any): number | null {
  const t = String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!t) return null;
  if (t === "um" || t.includes("ujianmadrasah")) return 7;
  if (t.includes("ijazah")) return 8;
  const m = t.match(/^(?:semester|smt|sem|s)?([1-6])$/) || t.match(/(?:semester|smt)([1-6])/);
  return m ? Number(m[1]) : null;
}
