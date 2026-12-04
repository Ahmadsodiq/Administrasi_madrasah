// Logika pengingat daftar hadir piket. Murni (tanpa React) agar mudah diuji.
// Waktu dihitung menurut zona Asia/Jakarta, bukan zona perangkat.

export type Pengingat = { id: string; tingkat: "penting" | "info"; judul: string; isi: string };

// Pengingat "belum diisi" untuk hari ini mulai pukul 07.30 WIB.
export const MULAI_PENGINGAT_MENIT = 7 * 60 + 30;

export type DataPengingat = {
  tanggal: string; // hari ini, YYYY-MM-DD (WIB)
  menit: number; // menit sejak 00.00 WIB
  def: Record<number, string>; // petugas default per hari (1 Senin ... 6 Sabtu)
  harian: Record<string, { guru_id?: string | null; status?: string | null; pengganti_id?: string | null; ttd_at?: string | null }>;
  nama: Record<string, string>; // id guru -> nama tampil
};

const HARI_NAMA = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const BULAN_NAMA = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function waktuJakarta(d: Date = new Date()): { tanggal: string; menit: number } {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "0";
  return {
    tanggal: `${get("year")}-${get("month")}-${get("day")}`,
    menit: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

// 1 = Senin ... 7 = Minggu
export function hariNomor(t: string): number {
  const [y, m, d] = t.split("-").map(Number);
  const g = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return g === 0 ? 7 : g;
}

export function geserTanggal(t: string, n: number): string {
  const [y, m, d] = t.split("-").map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-${String(x.getUTCDate()).padStart(2, "0")}`;
}

const hariSekolah = (t: string) => {
  const h = hariNomor(t);
  return h >= 1 && h <= 6;
};

function labelTanggal(t: string): string {
  const [y, m, d] = t.split("-").map(Number);
  return `${HARI_NAMA[hariNomor(t)]}, ${d} ${BULAN_NAMA[m - 1]} ${y}`;
}

// Daftar pengingat yang berlaku saat ini. Fungsi ini tidak punya efek samping.
export function hitungPengingat(data: DataPengingat): Pengingat[] {
  const out: Pengingat[] = [];
  const { tanggal: t, menit } = data;

  const petugasDari = (tgl: string): string | null => {
    const id = data.harian[tgl]?.guru_id ?? data.def[hariNomor(tgl)];
    return id ? data.nama[id] ?? "(tidak diketahui)" : null;
  };

  if (hariSekolah(t)) {
    const r = data.harian[t] ?? {};
    const petugas = petugasDari(t);
    if (petugas) {
      if (!r.status && menit >= MULAI_PENGINGAT_MENIT)
        out.push({ id: `belum-diisi-${t}`, tingkat: "penting", judul: "Daftar hadir hari ini belum diisi", isi: `${labelTanggal(t)}. Petugas: ${petugas}.` });
      if (r.status === "Tidak Hadir" && !r.pengganti_id)
        out.push({ id: `tanpa-pengganti-${t}`, tingkat: "info", judul: "Petugas tidak hadir, pengganti belum dipilih", isi: `${labelTanggal(t)}. Petugas: ${petugas}.` });
      if (r.status && !r.ttd_at)
        out.push({ id: `belum-ttd-${t}`, tingkat: "info", judul: "Tanda tangan petugas belum ada", isi: `${labelTanggal(t)}. Petugas: ${petugas}.` });
    }
  }

  const kemarin = geserTanggal(t, -1);
  if (hariSekolah(kemarin)) {
    const r = data.harian[kemarin] ?? {};
    const petugas = petugasDari(kemarin);
    if (petugas && !r.status)
      out.push({ id: `kemarin-${kemarin}`, tingkat: "penting", judul: "Daftar hadir kemarin belum dicatat", isi: `${labelTanggal(kemarin)}. Petugas: ${petugas}.` });
  }

  return out;
}

// Ambil data yang dibutuhkan pengingat dari Supabase (hari ini dan kemarin).
export async function ambilDataPengingat(db: any): Promise<DataPengingat> {
  const { tanggal, menit } = waktuJakarta();
  const kemarin = geserTanggal(tanggal, -1);
  const [def, harian, gtk] = await Promise.all([
    db.from("piket_default").select("hari,guru_id"),
    db.from("piket_harian").select("tanggal,guru_id,status,pengganti_id,ttd_at").gte("tanggal", kemarin).lte("tanggal", tanggal),
    db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang"),
  ]);
  for (const r of [def, harian, gtk]) if (r.error) throw new Error(r.error.message);

  const defMap: Record<number, string> = {};
  (def.data ?? []).forEach((x: any) => x.guru_id && (defMap[x.hari] = x.guru_id));

  const harianMap: Record<string, any> = {};
  (harian.data ?? []).forEach((x: any) => (harianMap[x.tanggal] = x));

  const nama: Record<string, string> = {};
  (gtk.data ?? []).forEach(
    (g: any) => (nama[g.id] = [g.gelar_depan, g.nama_lengkap].filter(Boolean).join(" ") + (g.gelar_belakang ? ", " + g.gelar_belakang : "")),
  );

  return { tanggal, menit, def: defMap, harian: harianMap, nama };
}

// Penanda notifikasi browser agar satu pengingat tidak berbunyi berulang kali.
export const sudahDiberitahu = (id: string) => {
  try {
    return !!window.localStorage.getItem("am-pengingat-" + id);
  } catch {
    return false;
  }
};

export const tandaiDiberitahu = (id: string) => {
  try {
    window.localStorage.setItem("am-pengingat-" + id, "1");
  } catch {
    /* penyimpanan penuh atau diblokir: tidak masalah, hanya notifikasi bisa berulang */
  }
};
