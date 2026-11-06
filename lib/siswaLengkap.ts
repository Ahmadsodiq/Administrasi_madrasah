// Pemetaan kolom Excel (DASIS / template) → kolom database, dipakai Import Siswa.

export const norm = (h: any) => String(h ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function txt(v: any): string {
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("fullwide", { useGrouping: false }) : String(v);
  return String(v ?? "").trim();
}

// kolom tabel siswa
export const SISWA_INT = ["anak_ke", "jumlah_saudara"];
export const SISWA_DATE = ["tanggal_lahir", "tanggal_masuk", "tanggal_keluar"];
export const SISWA_TEXT = [
  "nama_lengkap", "nis", "nism", "nisn", "tempat_lahir", "agama", "no_hp", "alamat",
  "status_dalam_keluarga", "sekolah_asal", "alamat_sekolah_asal", "tahun_ijazah_sd",
  "nomor_ijazah_sd", "alasan_keluar", "melanjutkan_ke", "foto_url",
];
// kolom tabel orang_tua_wali
export const ORTU_TEXT = [
  "nama_ayah", "pekerjaan_ayah", "pendidikan_ayah", "nama_ibu", "pekerjaan_ibu", "pendidikan_ibu",
  "nama_wali", "hubungan_wali", "pekerjaan_wali", "no_hp_wali", "alamat_orang_tua", "alamat_wali",
];

const A = (field: string, ...names: string[]) => names.map((n) => [n, field] as const);

export const ALIAS: Record<string, string> = Object.fromEntries([
  ...A("nama_lengkap", "namalengkap", "nama", "namasiswa"),
  ...A("nis", "nis"),
  ...A("nism", "nism"),
  ...A("nisn", "nisn"),
  ...A("jenis_kelamin", "jeniskelamin", "jk", "lp"),
  ...A("tempat_lahir", "tempatlahir"),
  ...A("tanggal_lahir", "tanggallahir", "tgllahir"),
  ...A("ttl", "ttl", "tempattanggallahir", "tempatdantanggallahir"),
  ...A("agama", "agama"),
  ...A("no_hp", "nohp", "hp", "telepon", "telphp", "telp", "nohpsiswa"),
  ...A("alamat", "alamat", "alamatlengkap", "alamatsiswa"),
  ...A("status_siswa", "status", "statussiswa"),
  ...A("kelas", "kelas", "namakelas", "kelasbaru"),
  ...A("anak_ke", "anakke"),
  ...A("jumlah_saudara", "jmlsaudara", "jumlahsaudara"),
  ...A("status_dalam_keluarga", "statusdlmkluarga", "statusdlmkeluarga", "statusdalamkeluarga"),
  ...A("sekolah_asal", "asalsekolah", "sekolahasal", "dari"),
  ...A("alamat_sekolah_asal", "alamatsekolahasal", "alamatsd", "alamatsdmi"),
  ...A("tanggal_masuk", "tanggalmasuk", "tglmasuk"),
  ...A("tahun_ijazah_sd", "tahunijazah", "tahunijazahsd"),
  ...A("nomor_ijazah_sd", "noijazah", "nomorijazah", "nomorijazahsd", "noijazahsd"),
  ...A("tanggal_keluar", "tanggalkeluar", "tanggallulus", "tglkeluar"),
  ...A("alasan_keluar", "alasankeluar", "alasan"),
  ...A("melanjutkan_ke", "lanjut", "melanjutkanke", "sekolahlanjutan"),
  ...A("foto_url", "foto", "fotourl", "linkfoto", "linkfotodrive", "fotodrive"),
  ...A("nama_ayah", "namaayah", "ayah"),
  ...A("nama_ibu", "namaibu", "ibu"),
  ...A("pekerjaan_ayah", "pekerjaanayah"),
  ...A("pekerjaan_ibu", "pekerjaanibu"),
  ...A("pendidikan_ayah", "pendidikanayah"),
  ...A("pendidikan_ibu", "pendidikanibu"),
  ...A("nama_wali", "namawali", "walinama"),
  ...A("pekerjaan_wali", "pekerjaanwali", "walipekerjaan"),
  ...A("alamat_wali", "alamatwali", "walialamat"),
  ...A("hubungan_wali", "statuswali", "walistatus", "hubunganwali"),
  ...A("no_hp_wali", "nohpwali", "walitelp", "telpwali", "walihp"),
  ...A("alamat_orang_tua", "alamatorangtua", "alamatortu"),
]);

const SUBS = new Set(["ayah", "ibu", "nama", "alamat", "pekerjaan", "status", "telp", "hp"]);

// Mencari baris judul (dukung judul dua baris seperti sheet DASIS: "Pekerjaan → Ayah/Ibu", "WALI → Nama/Alamat/...").
export function bacaTabel(aoa: any[][]): { headers: string[]; rows: { rowNo: number; cells: any[] }[] } | null {
  let h = -1;
  for (let i = 0; i < Math.min(aoa.length, 25); i++) {
    const set = new Set((aoa[i] ?? []).map(norm));
    if ((set.has("namalengkap") || set.has("nama")) && (set.has("nis") || set.has("nisn"))) {
      h = i;
      break;
    }
  }
  if (h < 0) return null;

  const h1 = aoa[h] ?? [];
  const next = aoa[h + 1] ?? [];
  const nz = next.filter((c) => txt(c) !== "");
  const dua = nz.length >= 2 && nz.every((c) => SUBS.has(norm(c)));

  const width = Math.max(h1.length, dua ? next.length : 0);
  const headers: string[] = [];
  let parent = "";
  for (let j = 0; j < width; j++) {
    const a = norm(h1[j]);
    const b = dua ? norm(next[j]) : "";
    if (a) parent = a;
    let key = a;
    if (b) key = (a || parent) + b;
    headers.push(key);
  }

  const rows: { rowNo: number; cells: any[] }[] = [];
  for (let i = h + (dua ? 2 : 1); i < aoa.length; i++) rows.push({ rowNo: i + 1, cells: aoa[i] ?? [] });
  return { headers, rows };
}

const BULAN: Record<string, string> = {
  januari: "01", februari: "02", maret: "03", april: "04", mei: "05", juni: "06", juli: "07",
  agustus: "08", september: "09", oktober: "10", november: "11", desember: "12",
};

export function toDate(v: any): { value: string | null; bad: boolean } {
  if (v === "" || v == null) return { value: null, bad: false };
  if (v instanceof Date && !isNaN(v.getTime())) {
    return { value: new Date(v.getTime() + 12 * 3600 * 1000).toISOString().slice(0, 10), bad: false };
  }
  const s = txt(v);
  if (!s) return { value: null, bad: false };
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { value: `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`, bad: false };
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return { value: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, bad: false };
  m = s.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  if (m && BULAN[m[2]]) return { value: `${m[3]}-${BULAN[m[2]]}-${m[1].padStart(2, "0")}`, bad: false };
  return { value: null, bad: true };
}

// "Jember, 18 Februari 2010" → { tempat: "Jember", tanggal: "18 Februari 2010" }
export function pecahTTL(v: any) {
  const s = txt(v);
  const i = s.indexOf(",");
  if (i < 0) return { tempat: "", tanggal: s };
  return { tempat: s.slice(0, i).trim(), tanggal: s.slice(i + 1).trim() };
}

export function toJK(v: any): string | null {
  const s = txt(v).toUpperCase();
  if (s.startsWith("L")) return "L";
  if (s.startsWith("P")) return "P";
  return null;
}

export function toInt(v: any): number | null {
  const s = txt(v).replace(/[^\d]/g, "");
  return s ? Number(s) : null;
}
