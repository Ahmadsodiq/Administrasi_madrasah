// Huruf kapital gaya kalimat (sentence case): hanya kata pertama dan singkatan/nama diri yang tetap kapital.
const TETAP = new Set(["Google", "Drive", "Excel", "PDF", "QR", "Supabase", "Al-Qur'an", "Islam", "Indonesia", "Arab", "Inggris", "Madrasah"]);

export function sc(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .split(" ")
    .map((w, i) => {
      if (i === 0) return w;
      const bersih = w.replace(/[^A-Za-z'’-]/g, "");
      if (bersih.length > 1 && bersih === bersih.toUpperCase()) return w; // BK, SP, NISN
      if (TETAP.has(bersih) && bersih !== "Madrasah") return w;
      return w.charAt(0).toLowerCase() + w.slice(1);
    })
    .join(" ");
}

/** Tingkat pesan untuk Alert: kesalahan, berhasil, atau info. */
export function nadaPesan(m: string): "danger" | "success" | "info" {
  if (/gagal|error|salah|tidak (bisa|ditemukan|berhak)|violates|does not exist|jalankan|diblokir|✘/i.test(m)) return "danger";
  if (/berhasil|tersimpan|disimpan|selesai|terhubung|dihapus|diperbarui|ditambahkan|✔/i.test(m)) return "success";
  return "info";
}
