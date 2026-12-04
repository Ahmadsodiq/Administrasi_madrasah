"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, Download, ChevronDown } from "lucide-react";
import { Button } from "../arc/button/button";
import { bukaCetak, esc } from "../../lib/cetak";
import { BULAN, Guru, Hadir, Jadwal, Kelas, STATUS, Status, ambilSemua, db, hariDari, hm, iso, namaGuru, tone } from "./shared";

export /* ====================== REKAP BULANAN ====================== */


function Rekap({ guru, jadwal, kelas, setMsg }: { guru: Guru[]; jadwal: Jadwal[]; kelas: Kelas[]; setMsg: (m: string) => void }) {
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7));
  const [data, setData] = useState<Hadir[]>([]);
  const [q, setQ] = useState("");
  const [buka, setBuka] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const jadwalMap = useMemo(() => new Map(jadwal.map((j) => [j.id, j])), [jadwal]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  const [th, bl] = bulan.split("-").map(Number);
  const judul = `${BULAN[bl - 1]} ${th}`;

  useEffect(() => {
    let batal = false;
    setBusy(true);
    const awal = `${bulan}-01`;
    const akhir = iso(new Date(th, bl, 1));
    ambilSemua(() => db.from("kehadiran_guru").select("*").gte("tanggal", awal).lt("tanggal", akhir).order("tanggal"))
      .then((d) => !batal && setData(d))
      .catch((e) => !batal && setMsg(e.message))
      .finally(() => !batal && setBusy(false));
    return () => {
      batal = true;
    };
  }, [bulan, th, bl, setMsg]);

  const rekap = useMemo(() => {
    // Hari yang tidak punya satu pun catatan dianggap libur / piket tidak bertugas.
    const hariAktif = [...new Set(data.map((d) => d.tanggal))];
    const terjadwal = new Map<string, number>();
    hariAktif.forEach((t) => {
      jadwal.filter((j) => j.aktif && j.hari === hariDari(t)).forEach((j) => terjadwal.set(j.guru_id, (terjadwal.get(j.guru_id) ?? 0) + 1));
    });
    const ids = new Set<string>([...data.map((d) => d.guru_id), ...terjadwal.keys()]);
    return [...ids]
      .map((id) => {
        const rows = data.filter((d) => d.guru_id === id);
        const n = Object.fromEntries(STATUS.map((s) => [s, rows.filter((r) => r.status === s).length])) as Record<Status, number>;
        const tercatat = rows.length;
        const jt = terjadwal.get(id) ?? tercatat;
        return {
          id,
          nama: namaGuru(guruMap.get(id)),
          rows,
          n,
          tercatat,
          jt,
          belum: Math.max(0, jt - tercatat),
          persen: tercatat ? Math.round(((n.Hadir + n.Terlambat) / tercatat) * 100) : 0,
        };
      })
      .filter((r) => r.nama.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data, jadwal, guruMap, q]);

  const detail = (r: Hadir) => {
    const j = r.jadwal_id ? jadwalMap.get(r.jadwal_id) : null;
    return {
      tanggal: r.tanggal,
      jam: j ? `${hm(j.jam_mulai)} - ${hm(j.jam_selesai)}` : "-",
      kelas: j?.kelas_id ? (kelasMap.get(j.kelas_id) ?? "-") : "-",
      mapel: j?.mata_pelajaran ?? "-",
    };
  };

  async function excel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["No", "Guru", "Jam terjadwal", ...STATUS, "Belum dicatat", "% hadir"],
        ...rekap.map((r, i) => [i + 1, r.nama, r.jt, ...STATUS.map((s) => r.n[s]), r.belum, r.persen / 100]),
      ]),
      "Rekap",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Tanggal", "Guru", "Jam", "Kelas", "Mata pelajaran", "Status", "Jam datang", "Keterangan"],
        ...rekap.flatMap((r) =>
          r.rows.map((x) => {
            const d = detail(x);
            return [d.tanggal, r.nama, d.jam, d.kelas, d.mapel, x.status, hm(x.jam_datang), x.keterangan ?? ""];
          }),
        ),
      ]),
      "Detail",
    );
    XLSX.writeFile(wb, `rekap_kehadiran_guru_${bulan}.xlsx`);
  }

  function cetak() {
    const css = `table.rk{border-collapse:collapse;width:100%;font-size:10pt;margin-top:10px}table.rk th,table.rk td{border:1px solid #000;padding:4px 6px;text-align:center}table.rk td.l{text-align:left}table.rk th{background:#eee}`;
    const body = `<div class="judul">REKAPITULASI KEHADIRAN GURU</div><div class="nomor">Bulan ${esc(judul)}</div>
<table class="rk"><thead><tr><th>No</th><th>Nama guru</th><th>Jam terjadwal</th>${STATUS.map((s) => `<th>${s}</th>`).join("")}<th>Belum dicatat</th><th>% hadir</th></tr></thead><tbody>
${rekap.map((r, i) => `<tr><td>${i + 1}</td><td class="l">${esc(r.nama)}</td><td>${r.jt}</td>${STATUS.map((s) => `<td>${r.n[s]}</td>`).join("")}<td>${r.belum}</td><td>${r.persen}%</td></tr>`).join("")}
</tbody></table>
<p style="font-size:10pt;margin-top:10px">Persen hadir = (Hadir + Terlambat) dibagi jam yang dicatat. Hari tanpa catatan piket dianggap libur.</p>`;
    bukaCetak(`Rekap Kehadiran Guru ${judul}`, body, css);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru" aria-label="Cari guru" />
        </div>
        <Button variant="secondary" onClick={excel} disabled={!rekap.length}>
          <Download size={16} aria-hidden="true" />
          Excel
        </Button>
        <Button variant="primary" onClick={cetak} disabled={!rekap.length}>
          <Printer size={16} aria-hidden="true" />
          Cetak rekap
        </Button>
      </div>

      <p className="pkTitle">Rekap kehadiran guru, {judul}</p>

      <div className="studentTable">
        <table className="rekapTable">
          <thead>
            <tr>
              <th>Guru</th>
              <th>Jam</th>
              {STATUS.map((s) => (
                <th key={s}>{s}</th>
              ))}
              <th>Belum</th>
              <th>% hadir</th>
              <th aria-label="Rincian" />
            </tr>
          </thead>
          <tbody>
            {busy && (
              <tr>
                <td colSpan={11} className="emptyRow">
                  Memuat...
                </td>
              </tr>
            )}
            {!busy &&
              rekap.map((r) => (
                <FragmentRow key={r.id} r={r} buka={buka === r.id} toggle={() => setBuka(buka === r.id ? null : r.id)} detail={detail} />
              ))}
            {!busy && rekap.length === 0 && (
              <tr>
                <td colSpan={11} className="emptyRow">
                  Belum ada catatan kehadiran pada bulan ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FragmentRow({ r, buka, toggle, detail }: { r: any; buka: boolean; toggle: () => void; detail: (x: Hadir) => any }) {
  return (
    <>
      <tr>
        <td>
          <b>{r.nama}</b>
        </td>
        <td>{r.jt}</td>
        {STATUS.map((s) => (
          <td key={s} className={r.n[s] ? "t-" + tone(s) : "zero"}>
            {r.n[s]}
          </td>
        ))}
        <td className={r.belum ? "t-warn" : "zero"}>{r.belum}</td>
        <td>
          <span className={"pct " + (r.persen >= 90 ? "t-ok" : r.persen >= 75 ? "t-warn" : "t-bad")}>{r.persen}%</span>
        </td>
        <td>
          <button className="iconBtn" onClick={toggle} aria-expanded={buka} aria-label={`Rincian ${r.nama}`}>
            <ChevronDown size={16} style={{ transform: buka ? "rotate(180deg)" : "none", transition: "transform 220ms" }} />
          </button>
        </td>
      </tr>
      {buka && (
        <tr className="detailRow">
          <td colSpan={11}>
            {r.rows.length === 0 ? (
              <span className="muted">Belum ada catatan.</span>
            ) : (
              <ul className="detailList">
                {r.rows.map((x: Hadir) => {
                  const d = detail(x);
                  return (
                    <li key={x.id}>
                      <span>{d.tanggal.split("-").reverse().join("/")}</span>
                      <span>{d.jam}</span>
                      <span>
                        {d.mapel} | {d.kelas}
                      </span>
                      <b className={"t-" + tone(x.status)}>{x.status}</b>
                      <span className="muted">{[x.status === "Terlambat" && x.jam_datang ? "datang " + hm(x.jam_datang) : "", x.keterangan].filter(Boolean).join(" | ")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
