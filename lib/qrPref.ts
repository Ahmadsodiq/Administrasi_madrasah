// Pilihan pengguna: sertakan QR code pada hasil cetak atau tidak (tersimpan di browser, default: ya).
const KEY = "qr_cetak_aktif";
export function getQrAktif(): boolean {
  try {
    return typeof window === "undefined" || window.localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}
export function setQrAktif(v: boolean) {
  try {
    window.localStorage.setItem(KEY, v ? "1" : "0");
  } catch {}
}
