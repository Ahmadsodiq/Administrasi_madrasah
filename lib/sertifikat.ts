import { esc } from "./cetak";
import { kepalaAktif } from "./kepala";
import { KOTA, LOGO_URL } from "./identitas";

/* Sertifikat (piagam) ranking siswa, A4 landscape, digambar dengan SVG. */

export type DataSertifikat = { nama: string; kelas: string; rank: number };
export type OpsiSertifikat = { tapel: string; semester: string; tanggal: string };

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const ROMAWI: Record<string, string> = { "7": "VII", "8": "VIII", "9": "IX" };

const tglIndo = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${BULAN[m - 1]} ${y}` : "....................";
};
// "7A" / "7-A" menjadi "VII A"
const kelasRomawi = (k: string) => k.replace(/^\s*([789])\s*[-.]?\s*/, (_, t: string) => ROMAWI[t] + " ").trim();
// Huruf sambung tidak terbaca bila semua kapital, jadi nama diubah ke huruf judul.
const namaJudul = (n: string) => n.trim().toLowerCase().replace(/(^|[\s.(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

function medali(cx: number, cy: number, i: number) {
  const pt = (r: number, a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const f = (p: number[]) => p.map((v) => v.toFixed(1)).join(",");
  let bingkai = "";
  for (let s = 0; s < 10; s++) {
    const a = -72 + 36 * s;
    bingkai += (s ? "" : `M${f(pt(200, a - 18))}`) + `L${f(pt(239, a - 5))}Q${f(pt(251, a))} ${f(pt(239, a + 5))}L${f(pt(200, a + 18))}`;
  }
  let daun = "";
  for (let a = 112; a <= 214; a += 14.5) {
    for (const [sudut, arah] of [[a, 1], [180 - a, -1]]) {
      for (const [r, off] of [[137, 34], [119, -34]]) {
        const [x, y] = pt(r, sudut);
        daun += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="13" ry="5" transform="rotate(${sudut + 90 * arah - off * arah} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      }
    }
  }
  const bintang = (x: number, y: number, r: number) => {
    const p: string[] = [];
    for (let s = 0; s < 10; s++) {
      const a = ((-90 + 36 * s) * Math.PI) / 180;
      const q = s % 2 ? r * 0.42 : r;
      p.push(`${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${p.join(" ")}"/>`;
  };
  return `<path d="${bingkai}Z" fill="url(#emas${i})" style="filter:drop-shadow(0 7px 9px rgba(60,40,0,.35))"/>
<circle cx="${cx}" cy="${cy}" r="163" fill="url(#emas${i})"/>
<circle cx="${cx}" cy="${cy}" r="153" fill="url(#teal${i})"/>
<circle cx="${cx}" cy="${cy}" r="100" fill="none" stroke="url(#emas${i})" stroke-width="4"/>
<g fill="#e4c678">${daun}${bintang(cx, cy - 125, 19)}${bintang(cx - 40, cy - 118, 11)}${bintang(cx + 40, cy - 118, 11)}${bintang(cx, cy + 130, 22)}</g>`;
}

function halaman(d: DataSertifikat, o: OpsiSertifikat, kepala: string, logo: string, i: number) {
  const CX = 1081;
  const nama = namaJudul(d.nama);
  const ukuranNama = Math.min(94, Math.floor((94 * 28) / Math.max(1, nama.length)));
  const serif = `font-family="'Times New Roman','Liberation Serif',serif" font-weight="700" fill="#1c1614"`;
  const skrip = `font-family="AlexBrush" font-size="43" fill="#2b2522"`;
  const angka = (x: string) => `<tspan font-family="'Times New Roman','Liberation Serif',serif" font-style="italic" font-size="32">${esc(x)}</tspan>`;
  const t = (y: number, isi: string, attr: string) => `<text x="${CX}" y="${y}" text-anchor="middle" ${attr}>${isi}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1671 1182" preserveAspectRatio="none">
<defs>
<linearGradient id="emas${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b98f37"/><stop offset=".45" stop-color="#f7e29c"/><stop offset=".75" stop-color="#d9b466"/><stop offset="1" stop-color="#b78c33"/></linearGradient>
<linearGradient id="teal${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b6662"/><stop offset="1" stop-color="#044946"/></linearGradient>
</defs>
<rect width="1671" height="1182" fill="#ffffff"/>
<path fill="#b78d35" d="M0,948C90,1012 230,1072 420,1072C620,1072 800,1005 1000,915C1150,845 1270,771 1440,769C1540,769 1610,784 1671,802V1182H0Z"/>
<path fill="url(#emas${i})" d="M0,988C100,1048 240,1103 430,1102C640,1100 830,1032 1010,950C1170,877 1290,810 1440,808C1540,808 1610,826 1671,846V1182H0Z"/>
<path fill="url(#teal${i})" d="M0,1022C100,1082 250,1137 440,1134C660,1130 850,1062 1030,980C1180,912 1300,850 1440,846C1540,845 1610,862 1671,884V1182H0Z"/>
<rect x="212" y="0" width="158" height="1182" fill="url(#emas${i})"/>
<rect x="224" y="0" width="133" height="1182" fill="url(#teal${i})"/>
<g fill="url(#teal${i})" stroke="url(#emas${i})" stroke-width="5" stroke-linejoin="round"><path d="M182,680L143,808L200,801L229,842L282,700Z"/><path d="M398,680L437,808L380,801L351,842L298,700Z"/></g>
${medali(290, 538, i)}
<g font-family="Montserrat" font-weight="800" text-anchor="middle" fill="#f2d98f"><text x="290" y="522" font-size="32">RANGKING</text><text x="290" y="603" font-size="82">${d.rank}</text></g>
<image href="${logo}" x="${CX - 62}" y="30" width="124" height="126"/>
${t(266, "Piagam Penghargaan", `font-family="Blackletter" font-size="112" fill="#1c1210"`)}
${t(318, "Diberikan kepada :", `${serif} font-style="italic" font-size="33"`)}
${t(434, esc(nama), `font-family="GreatVibes" font-size="${ukuranNama}" fill="#241a17"`)}
<line x1="${CX - 349}" x2="${CX + 349}" y1="464" y2="464" stroke="#8d857e" stroke-width="2.5"/>
${t(518, "atas prestasinya sebagai :", skrip)}
${t(578, `“RANGKING ${d.rank}”`, `${serif} font-size="46"`)}
${t(638, `Pada tahun pelajaran ${angka(o.tapel)} semester ${esc(o.semester)} di kelas ${angka(kelasRomawi(d.kelas))}`, skrip)}
${t(686, `MTs “Unggulan” Al-Qodiri ${angka("I")} Jember.`, skrip)}
<g font-family="Montserrat" fill="#ffffff" text-anchor="middle"><text x="1366" y="956" font-size="25" font-weight="500">${esc(KOTA)}, ${tglIndo(o.tanggal)}</text><text x="1366" y="992" font-size="25" font-weight="500">Kepala Madrasah</text><text x="1366" y="1116" font-size="27" font-weight="700">${esc(kepala)}</text></g>
<line x1="1196" x2="1536" y1="1134" y2="1134" stroke="#cfe0de" stroke-width="3"/>
</svg>`;
}

export function sertifikatHtml(daftar: DataSertifikat[], o: OpsiSertifikat, origin: string, kepala: string) {
  const font = (nama: string, file: string, berat = "400") => `@font-face{font-family:'${nama}';font-weight:${berat};src:url('${origin}/fonts/${file}') format('truetype')}`;
  const isi = daftar
    .map((d, i) => `<div class="hal${i === daftar.length - 1 ? " akhir" : ""}">${halaman(d, o, kepala, origin + LOGO_URL, i)}</div>`)
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Sertifikat Ranking ${esc(o.tapel)}</title><style>
@page{size:A4 landscape;margin:0}
${font("Blackletter", "UnifrakturMaguntia-Book.ttf")}${font("GreatVibes", "GreatVibes-Regular.ttf")}${font("AlexBrush", "AlexBrush-Regular.ttf")}${font("Montserrat", "Montserrat.ttf", "100 900")}
html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hal{width:297mm;height:209.8mm;overflow:hidden;page-break-after:always;break-after:page}
.hal.akhir{page-break-after:auto;break-after:auto}
.hal svg{display:block;width:100%;height:100%}
</style></head><body>${isi}
<script>window.onload=function(){var f=["Blackletter","GreatVibes","AlexBrush","Montserrat"].map(function(n){return document.fonts.load("40px "+n)});Promise.all(f).catch(function(){}).then(function(){setTimeout(function(){window.print()},500)})}<\/script>
</body></html>`;
}

export function cetakSertifikat(daftar: DataSertifikat[], o: OpsiSertifikat) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
    return;
  }
  w.document.write(sertifikatHtml(daftar, o, window.location.origin, kepalaAktif().nama));
  w.document.close();
}
