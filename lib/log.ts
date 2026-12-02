import { supabase } from "./supabase";

const db = supabase();

type Pelaku = { id: string; nama: string; role: string };
let cache: Pelaku | null = null;

async function pelaku(): Promise<Pelaku | null> {
  if (cache) return cache;
  const { data: u } = await db.auth.getUser();
  if (!u.user) return null;
  const { data: p } = await db.from("profiles").select("nama_lengkap,role").eq("id", u.user.id).maybeSingle();
  cache = { id: u.user.id, nama: (p as any)?.nama_lengkap || u.user.email || "-", role: (p as any)?.role || "-" };
  return cache;
}

/** Catat satu kegiatan. Gagal diam-diam: pencatatan tidak boleh menghalangi aksi utama. */
export async function catat(modul: string, aksi: string, ringkasan = "") {
  try {
    const p = await pelaku();
    if (!p) return;
    await db.from("log_kegiatan").insert({
      pelaku_id: p.id,
      nama_pelaku: p.nama,
      role: p.role,
      modul,
      aksi,
      ringkasan: ringkasan.slice(0, 500) || null,
    });
  } catch {}
}

/** Profil akun yang sedang login (untuk menentukan hak lihat log). */
export async function profilSaya() {
  return pelaku();
}
