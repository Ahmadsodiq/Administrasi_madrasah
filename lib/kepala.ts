import { KEPALA, NIP_KEPALA } from "./identitas";

// Nama & NIP kepala madrasah dari menu Pengaturan (tabel pengaturan_surat).
// Disimpan di memori + localStorage agar cetakSurat (sinkron) langsung bisa memakainya.
const KEY = "kepala_madrasah";
let cache: { nama: string; nip: string } | null = null;

function baca() {
  if (cache) return cache;
  try {
    const s = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    if (s) cache = JSON.parse(s);
  } catch {}
  return cache;
}

export function simpanKepalaLokal(nama: string, nip: string) {
  cache = { nama, nip };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
}

export function kepalaAktif() {
  const c = baca();
  return { nama: c?.nama?.trim() || KEPALA, nip: c?.nip?.trim() || NIP_KEPALA };
}

/** Ambil dari database; dipanggil sekali setelah login. */
export async function muatKepala() {
  const { supabase } = await import("./supabase");
  const { data } = await supabase().from("pengaturan_surat").select("nama_kepala,nip_kepala").eq("id", 1).maybeSingle();
  if (data) simpanKepalaLokal((data as any).nama_kepala || "", (data as any).nip_kepala || "");
}
