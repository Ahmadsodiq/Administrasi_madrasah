import { supabase } from "../../lib/supabase";

export const db = supabase();

export type Guru = { id: string; nama_lengkap: string; gelar_depan?: string | null; gelar_belakang?: string | null; mata_pelajaran?: string | null };

export type Kelas = { id: string; nama_kelas: string };

export type Jadwal = {
  id: string;
  hari: number;
  jam_ke: number | null;
  jam_mulai: string;
  jam_selesai: string;
  kelas_id: string | null;
  guru_id: string;
  mata_pelajaran: string;
  aktif: boolean;
};

export type Hadir = {
  id: string;
  tanggal: string;
  jadwal_id: string | null;
  guru_id: string;
  status: Status;
  jam_datang: string | null;
  keterangan: string | null;
  dicatat_oleh?: string | null;
};

export const STATUS = ["Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa"] as const;

export type Status = (typeof STATUS)[number];

export const HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export const pad = (n: number) => String(n).padStart(2, "0");

export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const hariDari = (s: string) => {
  const g = parse(s).getDay();
  return g === 0 ? 7 : g;
};

export const geser = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const hm = (t?: string | null) => (t ? t.slice(0, 5) : "");

export const sekarang = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const tglPanjang = (s: string) => {
  const d = parse(s);
  return `${HARI[hariDari(s)]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

export const namaGuru = (g?: Guru | null) =>
  g ? [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "") : "(guru dihapus)";

export const norm = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Supabase membatasi 1000 baris per permintaan; ambil bertahap sampai habis.

export async function ambilSemua(buat: () => any) {
  const out: any[] = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await buat().range(dari, dari + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export const tone = (s: Status) => ({ Hadir: "ok", Terlambat: "warn", Izin: "info", Sakit: "vio", Dinas: "teal", Alpa: "bad" }[s]);
