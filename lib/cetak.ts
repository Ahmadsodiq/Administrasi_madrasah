import { NAMA_MADRASAH, ALAMAT, KOTA, KEPALA, NIP_KEPALA } from "./identitas";

export const esc = (s: any) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );

export function bukaCetak(title: string, body: string, css = "") {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
    return;
  }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<style>
  body{font-family:'Times New Roman',serif;padding:40px 60px;line-height:1.55;font-size:12pt;color:#000}
  .kop{text-align:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:20px}
  .kop h2{margin:0;font-size:16pt}
  .kop p{margin:2px 0 0;font-size:10.5pt}
  .judul{text-align:center;font-weight:bold;text-decoration:underline;font-size:13pt;margin-top:8px}
  .nomor{text-align:center;margin-bottom:18px}
  table.data{margin:6px 0 10px 24px;border-collapse:collapse}
  table.data td{padding:1px 6px 1px 0;vertical-align:top}
  table.data td.l{min-width:170px}
  p{margin:8px 0;text-align:justify}
  .ttd{margin-top:36px;margin-left:55%}
  @media print{body{padding:0}}
  ${css}
</style></head><body>
<div class="kop"><h2>${esc(NAMA_MADRASAH)}</h2><p>${esc(ALAMAT)}</p></div>
${body}
<script>window.onload=function(){window.print()}<\/script>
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
        rows += `<tr><td class="l">${esc(a.trim())}</td><td>: ${esc(b.join("::").trim())}</td></tr>`;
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
};

export function cetakSurat(r: SuratPrint) {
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

  const ttd = `<div class="ttd">${esc(KOTA)}, ${esc(tgl)}<br/>Kepala Madrasah<br/><br/><br/><br/>
    <b><u>${esc(KEPALA)}</u></b><br/>${esc(NIP_KEPALA)}</div>`;

  bukaCetak(r.nomor_surat || r.perihal || "Surat", head + isiHtml(r.isi) + ttd);
}
