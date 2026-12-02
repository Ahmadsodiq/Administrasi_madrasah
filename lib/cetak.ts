import { stempelAktif } from "./stempel";
import { qrSurat, qrBlokHtml, QR_CSS } from "./qrData";
import { getQrAktif } from "./qrPref";
import { qrSvg } from "./qr";
import { NAMA_YAYASAN, NAMA_MADRASAH, ALAMAT, NPSN, NSM, KONTAK, LOGO_URL, KOTA } from "./identitas";
import { kepalaAktif } from "./kepala";
import { getTemplate } from "./templateSurat";

export const esc = (s: any) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );

/** Dokumen HTML lengkap (kop + isi). Dipakai untuk cetak dan untuk membuat PDF ke Google Drive. */
export function dokumenHtml(title: string, body: string, css = "", origin = location.origin, kop = true) {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<style>
  body{font-family:'Times New Roman',serif;padding:40px 60px;line-height:1.55;font-size:12pt;color:#000}
  .kopw{container-type:inline-size;width:100%}
  .kop{position:relative;width:100%;height:15.506cqw;border-bottom:0.475cqw double #000;margin-bottom:20px;font-family:Arial,Helvetica,sans-serif;color:#000}
  .kop img{position:absolute;left:0;top:-0.870cqw;width:15.190cqw;height:15.190cqw;object-fit:contain}
  .kop .k{position:absolute;left:0;right:0;margin:0;padding:0;text-align:center;line-height:1;white-space:nowrap}
  .kop .k1{top:0.520cqw;font-size:3.030cqw;font-weight:bold}
  .kop .k2{top:4.324cqw;font-size:2.555cqw;font-weight:bold}
  .kop .k3{top:7.570cqw;font-size:1.899cqw}
  .kop .k4{top:9.785cqw;font-size:1.899cqw}
  .kop .k5{top:12.475cqw;font-size:1.899cqw}
  .judul{text-align:center;font-weight:bold;text-decoration:underline;font-size:13pt;margin-top:8px}
  .nomor{text-align:center;margin-bottom:18px}
  table.data{margin:6px 0 10px 24px;border-collapse:collapse}
  table.data td{padding:1px 6px 1px 0;vertical-align:top}
  table.data td.l{min-width:170px}
  p{margin:8px 0;text-align:justify}
  .ttd{margin-top:36px;margin-left:55%}
  .foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:36px;page-break-inside:avoid}
  .foot .ttd{margin:0 0 0 auto;width:45%}
  .foot .qrdoc{flex:none}
  ${QR_CSS}
  @media print{body{padding:0}}
  ${css}
</style></head><body>
${kop ? `<div class="kopw"><div class="kop"><img src="${origin}${LOGO_URL}" alt=""/>
  <p class="k k1">${esc(NAMA_YAYASAN)}</p><p class="k k2">${esc(NAMA_MADRASAH)}</p>
  <p class="k k3">${esc(ALAMAT)}</p><p class="k k4">NPSN : ${esc(NPSN)} &nbsp; NSM : ${esc(NSM)}</p>
  <p class="k k5">${esc(KONTAK)}</p></div></div>` : ""}
${body}`;
}

export function bukaCetak(title: string, body: string, css = "", kop = true) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
    return;
  }
  w.document.write(`${dokumenHtml(title, body, css, undefined, kop)}
<script>window.onload=function(){var im=[].slice.call(document.images).filter(function(i){return !i.complete});var n=im.length,done=false;function go(){if(done)return;done=true;window.print()}if(!n){go();return}im.forEach(function(i){i.onload=i.onerror=function(){if(--n<=0)go()}});setTimeout(go,4000)}<\/script>
</body></html>`);
  w.document.close();
}

// Baris berformat "Label :: isi" menjadi tabel; baris lain menjadi paragraf.
function isiHtml(isi?: string | null) {
  let html = "";
  let rows = "";
  const flush = () => {
    if (rows) {
      html += `<table class="data">${rows}</table>`;
      rows = "";
    }
  };
  String(isi ?? "")
    .split("\n")
    .forEach((line) => {
      if (line.includes("::")) {
        const [a, ...b] = line.split("::");
        rows += `<tr><td class="l">${esc(a.trim())}</td><td>: ${esc(b.join("::").trim()).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</td></tr>`;
      } else {
        flush();
        if (line.trim()) html += `<p>${esc(line)}</p>`;
      }
    });
  flush();
  return html;
}

export type SuratPrint = {
  nomor_surat?: string | null;
  perihal?: string | null;
  pihak?: string | null;
  tanggal?: string | null;
  isi?: string | null;
  judul?: string | null;
  id?: string | null;
  jenis?: string | null;
  klasifikasi?: string | null;
  siswa?: string | null;
  status?: string | null;
  qr?: string; // isi QR; bila kosong dibuat otomatis dari data surat
  jenis_surat?: string | null; // kunci template (untuk format cetak khusus)
  data?: Record<string, any> | null; // isian form surat
  stempel?: boolean; // bila kosong, mengikuti tombol "Tambah stempel" pada surat ini
};

/** Isi surat (judul, isi, tanda tangan, QR) tanpa kop. */
// Semua dokumen persuratan memakai font Arial.
const pakaiArial = (html: string) => `<div style="font-family:Arial,Helvetica,sans-serif">${html}</div>`;

export function suratBody(r: SuratPrint) {
  const tgl = r.tanggal
    ? new Date(r.tanggal).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "";

  const head = r.judul
    ? `<div class="judul">${esc(r.judul)}</div><div class="nomor">Nomor: ${esc(r.nomor_surat || "-")}</div>`
    : `<table class="data" style="margin-left:0">
         <tr><td class="l" style="min-width:80px">Nomor</td><td>: ${esc(r.nomor_surat || "-")}</td></tr>
         <tr><td class="l" style="min-width:80px">Perihal</td><td>: ${esc(r.perihal || "-")}</td></tr>
       </table>
       ${r.pihak ? `<p style="text-align:left">Kepada Yth.<br/>${esc(r.pihak)}<br/>di Tempat</p>` : ""}`;

  const kp = kepalaAktif();
  const pakaiStempel = r.stempel ?? stempelAktif(r.id);
  const gbrStempel = pakaiStempel
    ? `<img src="${location.origin}/stempel.png" alt="" style="position:absolute;left:-30px;bottom:23px;width:170px;height:auto"/>`
    : "";
  const buatTtd = (o?: { tanggal?: boolean; jabatan?: string }) =>
    `<div class="ttd"${pakaiStempel ? ' style="position:relative"' : ""}>${gbrStempel}${o?.tanggal === false ? "" : `${esc(KOTA)}, ${esc(tgl)}<br/>`}${o?.jabatan ?? "Kepala Madrasah"}<br/><br/><br/><br/>
    <b><u>${esc(kp.nama)}</u></b><br/>${esc(kp.nip)}</div>`;
  const ttd = buatTtd();

  const isiQr = r.qr ?? qrSurat({ ...r, jenis: r.jenis ?? "Surat Keluar" });
  const qr = getQrAktif() ? qrBlokHtml(isiQr, 26) : "";

  // Format cetak khusus (mis. Surat Tugas, Terima Mutasi, Peminjaman Barang)
  const tpl = getTemplate(r.jenis_surat);
  if (tpl?.layout) {
    const out = tpl.layout((r.data ?? {}) as Record<string, string>, {
      nomor: r.nomor_surat || "",
      tgl,
      kota: KOTA,
      kepala: kp,
      ttd: buatTtd,
    });
    return pakaiArial(`${out.main}<div class="foot">${qr}${out.ttd ?? ttd}</div>${out.after ?? ""}`);
  }

  const foot = `<div class="foot">${qr}${ttd}</div>`;

  return pakaiArial(head + isiHtml(r.isi) + foot);
}

export function cetakSurat(r: SuratPrint) {
  bukaCetak(r.nomor_surat || r.perihal || "Surat", suratBody(r));
}

// Label QR kecil untuk ditempel di berkas fisik arsip.
export function cetakLabelQr(isi: string, judul: string, baris2 = "") {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
    return;
  }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Label QR</title>
<style>@page{size:A4;margin:10mm}body{font-family:Arial,sans-serif;margin:0}
.lbl{display:inline-block;width:52mm;border:1px dashed #888;padding:3mm;text-align:center;font-size:7.5pt}
.lbl b{display:block;font-size:8.5pt;margin-top:1mm;word-break:break-all}</style></head><body>
<div class="lbl">${qrSvg(isi, "44mm")}<b>${esc(judul)}</b>${esc(baris2)}</div>
<script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
}
