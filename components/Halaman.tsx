"use client";

// Pagination daftar (25 per halaman) + penanda refresh latar.
// Daftar dirender per halaman agar HP ringan; data tetap satu kali ambil
// lalu disaring di perangkat, jadi pindah halaman/filter tidak menunggu jaringan.
export const PER_HALAMAN = 25;

export default function Halaman({
  total,
  halaman,
  setHalaman,
  menyegarkan,
}: {
  total: number;
  halaman: number;
  setHalaman: (h: number) => void;
  menyegarkan?: boolean;
}) {
  const jml = Math.max(1, Math.ceil(total / PER_HALAMAN));
  const dari = total === 0 ? 0 : halaman * PER_HALAMAN + 1;
  const sampai = Math.min(total, (halaman + 1) * PER_HALAMAN);
  return (
    <div className="amHalaman">
      <span className="muted">
        Menampilkan {dari}–{sampai} dari {total}
        {menyegarkan && (
          <span className="amRefresh" style={{ marginLeft: 10 }}>
            <i aria-hidden="true" /> memperbarui data…
          </span>
        )}
      </span>
      {jml > 1 && (
        <span className="tombol">
          <button type="button" disabled={halaman === 0} onClick={() => setHalaman(halaman - 1)}>
            Sebelumnya
          </button>
          <span className="muted">
            {halaman + 1} / {jml}
          </span>
          <button type="button" disabled={halaman >= jml - 1} onClick={() => setHalaman(halaman + 1)}>
            Berikutnya
          </button>
        </span>
      )}
    </div>
  );
}
