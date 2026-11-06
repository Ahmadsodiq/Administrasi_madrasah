// Mengubah tautan Google Drive (atau tautan gambar biasa) menjadi alamat gambar yang bisa ditampilkan.
// Berkas Drive harus dibagikan dengan "Siapa saja yang memiliki link".
export function driveId(url?: string | null): string | null {
  if (!url) return null;
  const s = url.trim();
  const m =
    s.match(/\/file\/d\/([\w-]{10,})/) ||
    s.match(/[?&]id=([\w-]{10,})/) ||
    s.match(/\/d\/([\w-]{10,})/);
  return m ? m[1] : null;
}

export function fotoSrc(url?: string | null, lebar = 300): string {
  const id = driveId(url);
  if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w${lebar}`;
  return (url ?? "").trim();
}
