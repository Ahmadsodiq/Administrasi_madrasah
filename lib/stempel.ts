// Daftar surat yang diberi stempel + tanda tangan kepala madrasah (disimpan di browser ini).
const KUNCI = "am-stempel-surat";

function baca(): string[] {
  try {
    const a = JSON.parse(localStorage.getItem(KUNCI) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

export function stempelAktif(id?: string | null): boolean {
  return !!id && baca().includes(id);
}

export function setStempel(id: string, on: boolean) {
  const sisa = baca().filter((x) => x !== id);
  if (on) sisa.push(id);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(sisa));
  } catch {}
}
