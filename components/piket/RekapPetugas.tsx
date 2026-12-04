"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, Download, ChevronDown } from "lucide-react";
import { Button } from "../arc/button/button";
import { bukaCetak, esc } from "../../lib/cetak";
import { Rekap } from "./RekapGuru";
import { BULAN, Guru, HARI, Hadir, Jadwal, Kelas, ambilSemua, db, hariDari, iso } from "./shared";

export /* ====================== REKAP PETUGAS PIKET ====================== */


function RekapWrap(props: { guru: Guru[]; jadwal: Jadwal[]; kelas: Kelas[]; setMsg: (m: string) => void }) {
  const [mode, setMode] = useState<"guru" | "petugas">("guru");
  return (
    <>
      <div className="rombelFilter" role="group" aria-label="Jenis rekap" style={{ marginBottom: 12 }}>
        {([["guru", "Kehadiran guru"], ["petugas", "Petugas piket"]] as const).map(([k, l]) => (
          <button key={k} type="button" className={mode === k ? "rombel on" : "rombel"} aria-pressed={mode === k} onClick={() => setMode(k)}>
            {l}
          </button>
        ))}
      </div>
      {mode === "guru" ? <Rekap {...props} /> : <RekapPetugas setMsg={props.setMsg} />}
    </>
  );
}

// Petugas piket = akun yang mencatat kehadiran guru (kolom dicatat_oleh). Satu hari dicatat = satu hari bertugas.

export function RekapPetugas({ setMsg }: { setMsg: (m: string) => void }) {
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7));
  const [data, setData] = useState<Hadir[]>([]);
  const [nama, setNama] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [buka, setBuka] = useState<string | null>(null);

  const [th, bl] = bulan.split("-").map(Number);
  const judul = `${BULAN[bl - 1]} ${th}`;

  useEffect(() => {
    let batal = false;
    setBusy(true);
    const awal = `${bulan}-01`;
    const akhir = iso(new Date(th, bl, 1));
    (async () => {
      try {
        const d = await ambilSemua(() => db.from("kehadiran_guru").select("id,tanggal,status,dicatat_oleh").gte("tanggal", awal).lt("tanggal", akhir).order("tanggal"));
        if (batal) return;
        setData(d);
        // nama petugas dari profiles (bila tidak boleh dibaca, dipakai label cadangan)
        const m: Record<string, string> = {};
        const pr: any = await db.from("profiles").select("id,nama_lengkap").in("id", [...new Set(d.map((x: any) => x.dicatat_oleh).filter(Boolean))] as string[]);
        (pr.data ?? []).forEach((x: any) => (m[x.id] = x.nama_lengkap));
        if (!batal) setNama(m);
      } catch (e: any) {
        if (!batal) setMsg(e.message || "Gagal memuat rekap petugas.");
      }
      if (!batal) setBusy(false);
    })();
    return () => {
      batal = true;
    };
  }, [bulan, th, bl, setMsg]);

  const petugas = useMemo(() => {
    const ids = [...new Set(data.map((d) => d.dicatat_oleh ?? "-"))];
    return ids
      .map((id, i) => {
        const rows = data.filter((d) => (d.dicatat_oleh ?? "-") === id);
        const tgl = [...new Set(rows.map((r) => r.tanggal))].sort();
        const hari = [...new Set(tgl.map((t) => hariDari(t)))].sort().map((h) => HARI[h]);
        return {
          id,
          nama: nama[id] || (id === "-" ? "(tidak tercatat)" : `Petugas ${i + 1}`),
          tgl,
          hari: hari.join(", "),
          jam: rows.length,
          perTgl: tgl.map((t) => ({ t, n: rows.filter((r) => r.tanggal === t).length })),
        };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data, nama]);

  const totalHari = new Set(data.map((d) => d.tanggal)).size;
  const fmt = (t: string) => `${HARI[hariDari(t)]}, ${t.split("-").reverse().join("/")}`;

  async function excel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([
      [`REKAP KEHADIRAN PETUGAS PIKET - ${judul.toUpperCase()}`],
      [],
      ["No", "Nama petugas", "Hari piket", "Jumlah hari bertugas", "Jam kehadiran guru dicatat"],
      ...petugas.map((p, i) => [i + 1, p.nama, p.hari, p.tgl.length, p.jam]),
      [],
      ["", "Total hari efektif piket", "", totalHari, data.length],
    ]);
    ws1["!cols"] = [{ wch: 5 }, { wch: 32 }, { wch: 28 }, { wch: 22 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, ws1, "Rekap");
    const semuaTgl = [...new Set(data.map((d) => d.tanggal))].sort();
    const ws2 = XLSX.utils.aoa_to_sheet([
      ["Tanggal", "Hari", "Petugas piket", "Jam dicatat"],
      ...semuaTgl.map((t) => {
        const rows = data.filter((d) => d.tanggal === t);
        const pt = [...new Set(rows.map((r) => petugas.find((p) => p.id === (r.dicatat_oleh ?? "-"))?.nama ?? "-"))].join(", ");
        return [t.split("-").reverse().join("/"), HARI[hariDari(t)], pt, rows.length];
      }),
    ]);
    ws2["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 34 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws2, "Per tanggal");
    XLSX.writeFile(wb, `rekap_petugas_piket_${bulan}.xlsx`);
  }

  function pdf() {
    const semuaTgl = [...new Set(data.map((d) => d.tanggal))].sort();
    const css = `table.rk{border-collapse:collapse;width:100%;font-size:10pt;margin-top:10px}table.rk th,table.rk td{border:1px solid #000;padding:4px 6px;text-align:center}table.rk td.l{text-align:left}table.rk th{background:#eee}h4{margin:18px 0 0;font-size:10.5pt}.rk{page-break-inside:auto}.rk tr{page-break-inside:avoid}`;
    const body = `<div class="judul">REKAPITULASI KEHADIRAN PETUGAS PIKET</div><div class="nomor">Bulan ${esc(judul)}</div>
<table class="rk"><thead><tr><th>No</th><th>Nama petugas</th><th>Hari piket</th><th>Hari bertugas</th><th>Jam dicatat</th></tr></thead><tbody>
${petugas.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${esc(p.nama)}</td><td>${esc(p.hari)}</td><td>${p.tgl.length}</td><td>${p.jam}</td></tr>`).join("")}
<tr><td colspan="3"><b>Total hari efektif piket</b></td><td><b>${totalHari}</b></td><td><b>${data.length}</b></td></tr>
</tbody></table>
<h4>Rincian per tanggal</h4>
<table class="rk"><thead><tr><th>No</th><th>Tanggal</th><th>Petugas piket</th><th>Jam dicatat</th></tr></thead><tbody>
${semuaTgl
  .map((t, i) => {
    const rows = data.filter((d) => d.tanggal === t);
    const pt = [...new Set(rows.map((r) => petugas.find((p) => p.id === (r.dicatat_oleh ?? "-"))?.nama ?? "-"))].join(", ");
    return `<tr><td>${i + 1}</td><td class="l">${esc(fmt(t))}</td><td class="l">${esc(pt)}</td><td>${rows.length}</td></tr>`;
  })
  .join("")}
</tbody></table>`;
    // Pada jendela cetak pilih "Simpan sebagai PDF" untuk mendapatkan file PDF.
    bukaCetak(`Rekap Petugas Piket ${judul}`, body, css);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
        <div className="recess" />
        <Button variant="secondary" onClick={excel} disabled={!petugas.length}>
          <Download size={16} aria-hidden="true" />
          Excel
        </Button>
        <Button variant="primary" onClick={pdf} disabled={!petugas.length}>
          <Printer size={16} aria-hidden="true" />
          PDF
        </Button>
      </div>

      <p className="pkTitle">Rekap kehadiran petugas piket, {judul}</p>
      <div className="pkSummary">
        <span className="sum"><b>{petugas.length}</b> petugas</span>
        <span className="sum"><b>{totalHari}</b> hari piket</span>
        <span className="sum"><b>{data.length}</b> jam dicatat</span>
      </div>

      <div className="studentTable">
        <table className="rekapTable">
          <thead>
            <tr>
              <th>Petugas</th>
              <th>Hari piket</th>
              <th>Hari bertugas</th>
              <th>Jam dicatat</th>
              <th aria-label="Rincian" />
            </tr>
          </thead>
          <tbody>
            {busy && (
              <tr>
                <td colSpan={5} className="emptyRow">Memuat...</td>
              </tr>
            )}
            {!busy &&
              petugas.map((p) => (
                <FragmentPetugas key={p.id} p={p} buka={buka === p.id} toggle={() => setBuka(buka === p.id ? null : p.id)} fmt={fmt} />
              ))}
            {!busy && petugas.length === 0 && (
              <tr>
                <td colSpan={5} className="emptyRow">Belum ada catatan piket pada bulan ini.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        Satu hari dihitung bertugas bila petugas mencatat kehadiran guru pada hari itu. Untuk PDF, pilih "Simpan sebagai PDF" di jendela cetak.
      </p>
    </div>
  );
}

export function FragmentPetugas({ p, buka, toggle, fmt }: { p: any; buka: boolean; toggle: () => void; fmt: (t: string) => string }) {
  return (
    <>
      <tr>
        <td><b>{p.nama}</b></td>
        <td>{p.hari}</td>
        <td>{p.tgl.length}</td>
        <td>{p.jam}</td>
        <td>
          <button className="iconBtn" onClick={toggle} aria-expanded={buka} aria-label={`Rincian ${p.nama}`}>
            <ChevronDown size={16} style={{ transform: buka ? "rotate(180deg)" : "none", transition: "transform 220ms" }} />
          </button>
        </td>
      </tr>
      {buka && (
        <tr className="detailRow">
          <td colSpan={5}>
            <ul className="detailList">
              {p.perTgl.map((x: { t: string; n: number }) => (
                <li key={x.t}>
                  <span>{fmt(x.t)}</span>
                  <span>{x.n} jam dicatat</span>
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}
