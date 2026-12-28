// Umur persis dari tanggal lahir (YYYY-MM-DD): "13 tahun 4 bulan 12 hari".
export function umurDari(tanggal?: string | null): string {
  const m = (tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const lahir = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const kini = new Date();
  kini.setHours(0, 0, 0, 0);
  if (lahir > kini) return "";
  let tahun = kini.getFullYear() - lahir.getFullYear();
  let bulan = kini.getMonth() - lahir.getMonth();
  let hari = kini.getDate() - lahir.getDate();
  if (hari < 0) {
    bulan -= 1;
    hari += new Date(kini.getFullYear(), kini.getMonth(), 0).getDate();
  }
  if (bulan < 0) {
    tahun -= 1;
    bulan += 12;
  }
  return `${tahun} tahun ${bulan} bulan ${hari} hari`;
}
