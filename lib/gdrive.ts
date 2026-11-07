import { dokumenHtml, suratBody, type SuratPrint } from "./cetak";
import { supabase } from "./supabase";
import { scopeCss } from "./scopeCss";
export { scopeCss };

// Penyimpanan hasil surat ke Google Drive pribadi lewat Google Apps Script (lihat gdrive/apps_script.gs).
// PDF dibuat di browser, lalu dikirim ke skrip yang menyimpannya ke folder Drive dan mengembalikan tautan.

export type GdriveCfg = { url: string; token: string };
let cfg: GdriveCfg | null | undefined;

export function resetGdriveCfg() {
  cfg = undefined;
}

export async function getGdriveConfig(): Promise<GdriveCfg | null> {
  if (cfg !== undefined) return cfg;
  const { data } = await supabase().from("pengaturan_surat").select("gdrive_url,gdrive_token").eq("id", 1).maybeSingle();
  const d: any = data;
  cfg = d?.gdrive_url && d?.gdrive_token ? { url: String(d.gdrive_url).trim(), token: String(d.gdrive_token).trim() } : null;
  return cfg;
}

// ---------- Nama file ----------
const bersih = (s: any) =>
  String(s ?? "")
    .replace(/[\\/:*?"<>|#%\r\n\t]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Siswa: Nama_NISN_Jenis Surat. Guru: Nama Guru_Jenis Surat. Lainnya: Tujuan_Jenis Surat. */
export async function namaFileDokumen(row: any, jenisLabel: string) {
  const db = supabase();
  const jenis = bersih(jenisLabel) || "Surat";
  if (row.siswa_id) {
    const { data } = await db.from("siswa").select("nama_lengkap,nis,nisn").eq("id", row.siswa_id).maybeSingle();
    const s: any = data;
    if (s) return { nama: `${bersih(s.nama_lengkap)}_${bersih(s.nisn || s.nis || "-")}_${jenis}`, folder: "Surat Siswa" };
  }
  if (row.guru_id) {
    const { data } = await db.from("gtk").select("nama_lengkap").eq("id", row.guru_id).maybeSingle();
    const g: any = data;
    if (g) return { nama: `${bersih(g.nama_lengkap)}_${jenis}`, folder: "Surat Guru" };
  }
  const tujuan = bersih(row.pihak);
  return { nama: tujuan ? `${tujuan}_${jenis}` : `${jenis}_${bersih(row.nomor_surat || row.tanggal || "")}`, folder: "Surat Lainnya" };
}

// ---------- PDF (dibuat di browser) ----------
const HTML2PDF = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";

function muatHtml2pdf(): Promise<any> {
  const w = window as any;
  if (w.html2pdf) return Promise.resolve(w.html2pdf);
  return new Promise((ok, gagal) => {
    const s = document.createElement("script");
    s.src = HTML2PDF;
    s.onload = () => (w.html2pdf ? ok(w.html2pdf) : gagal(new Error("Pustaka PDF gagal dimuat.")));
    s.onerror = () => gagal(new Error("Pustaka PDF tidak bisa diunduh. Periksa koneksi internet."));
    document.head.appendChild(s);
  });
}

const LEBAR_PX = 680; // 180 mm (A4 dikurangi margin 15 mm kiri-kanan) pada 96 dpi

/** Ubah satuan cqw (container query) menjadi px tetap supaya aman dirender ke kanvas. */
export function cqwKePx(html: string, lebar = LEBAR_PX) {
  return html.replace(/(-?\d*\.?\d+)cqw/g, (_m, n) => `${(parseFloat(n) * lebar) / 100}px`);
}

/** Pecah dokumen lengkap menjadi CSS (sudah dibatasi ke #root) dan isi body. */
export function htmlPdfSiap(body: string, root = "pdfroot") {
  const extra = `html,body{background:#fff} body{padding:0 !important;width:${LEBAR_PX}px;margin:0}`;
  const penuh = cqwKePx(dokumenHtml("Dokumen", body, extra));
  const css = /<style>([\s\S]*?)<\/style>/.exec(penuh)?.[1] ?? "";
  const isi = penuh.split("</head><body>")[1] ?? "";
  return { css: scopeCss(css, `#${root}`), isi };
}

export async function htmlKePdfBase64(body: string): Promise<string> {
  const html2pdf = await muatHtml2pdf();
  const { css, isi } = htmlPdfSiap(body);
  // Dirender di halaman ini (bukan iframe) di luar layar; gaya dibatasi ke #pdfroot.
  const wadah = document.createElement("div");
  wadah.style.cssText = "position:fixed;left:-10000px;top:0;background:#fff";
  wadah.innerHTML = `<style>${css}</style><div id="pdfroot">${isi}</div>`;
  document.body.appendChild(wadah);
  const root = wadah.querySelector("#pdfroot") as HTMLElement;
  try {
    await Promise.all(
      Array.from(root.querySelectorAll("img")).map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = () => r(null); })))
    );
    const blob: Blob = await html2pdf()
      .set({
        margin: [12, 15, 12, 15],
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] },
      })
      .from(root)
      .outputPdf("blob");
    return await new Promise<string>((ok, gagal) => {
      const fr = new FileReader();
      fr.onload = () => ok(String(fr.result).split("base64,")[1] || "");
      fr.onerror = () => gagal(new Error("Gagal membaca PDF."));
      fr.readAsDataURL(blob);
    });
  } finally {
    wadah.remove();
  }
}

export const suratKePdfBase64 = (r: SuratPrint) => htmlKePdfBase64(suratBody(r));

// ---------- Kirim ke Drive ----------
export async function kirimKeDrive(
  c: GdriveCfg,
  p: { nama: string; folder: string; data?: string; ganti?: string | null; ping?: boolean }
): Promise<{ url?: string; nama?: string; pesan?: string }> {
  let res: Response;
  try {
    // text/plain agar tidak memicu preflight CORS (Apps Script tidak mendukung OPTIONS).
    res = await fetch(c.url, { method: "POST", body: JSON.stringify({ token: c.token, mime: "application/pdf", ...p }) });
  } catch {
    throw new Error("Tidak bisa menghubungi Google Apps Script. Periksa URL & koneksi, dan pastikan akses 'Siapa saja'.");
  }
  let j: any;
  try {
    j = await res.json();
  } catch {
    throw new Error("Jawaban skrip tidak dikenali. Pastikan URL berakhiran /exec dan sudah di-deploy ulang.");
  }
  if (!j.ok) throw new Error(j.error || "Skrip menolak permintaan.");
  return j;
}
