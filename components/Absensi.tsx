"use client";

import { useEffect, useMemo, useState } from "react";
import { Save, CheckCheck, Download, Printer } from "lucide-react";
import { supabase } from "../lib/supabase";
import { bukaCetak, esc } from "../lib/cetak";

const db = supabase();

const STATUS = ["Hadir", "Izin", "Sakit", "Alpa"] as const;
type Status = (typeof STATUS)[number];
type Kelas = { id: string; nama_kelas: string };
type Murid = { id: string; nama_lengkap: string; nis: string | null };

const today = () => new Date().toLocaleDateString("sv-SE");
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const pad = (n: number) => String(n).padStart(2, "0");

export default function Absensi() {
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [tanggal, setTanggal] = useState(today());
  const [murid, setMurid] = useState<Murid[]>([]);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [mode, setMode] = useState<"catat" | "rekap">("catat");
  const [bulan, setBulan] = useState(today().slice(0, 7));
  const [bulanAkhir, setBulanAkhir] = useState(today().slice(0, 7));
  const [rekap, setRekap] = useState<any[]>([]);

  useEffect(() => {
    db.from("kelas")
      .select("id,nama_kelas")
      .eq("aktif", true)
      .order("nama_kelas")
      .then(({ data, error }) => {
        if (error) {
          setMsg(error.message);
          return;
        }
        setKelas((data ?? []) as Kelas[]);
      });
  }, []);

  useEffect(() => {
    if (!kelasId) {
      setMurid([]);
      setStatus({});
      return;
    }
    let cancelled = false;

    (async () => {
      setBusy(true);
      setMsg("");

      const { data: sw, error: e1 } = await db
        .from("siswa")
        .select("id,nama_lengkap,nis")
        .eq("kelas_id", kelasId)
        .eq("status_siswa", "Aktif")
        .order("nama_lengkap");

      if (cancelled) return;
      if (e1) {
        setMsg(e1.message);
        setBusy(false);
        return;
      }

      const list = (sw ?? []) as Murid[];
      const map: Record<string, Status> = {};
      list.forEach((s) => {
        map[s.id] = "Hadir";
      });

      if (list.length) {
        const { data: ab, error: e2 } = await db
          .from("absensi_siswa")
          .select("siswa_id,status")
          .eq("tanggal", tanggal)
          .in(
            "siswa_id",
            list.map((s) => s.id)
          );
        if (cancelled) return;
        if (e2) setMsg(e2.message);
        (ab ?? []).forEach((a: any) => {
          if (STATUS.includes(a.status)) map[a.siswa_id] = a.status;
        });
      }

      setMurid(list);
      setStatus(map);
      setBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [kelasId, tanggal]);

  function setAll(s: Status) {
    const map: Record<string, Status> = {};
    murid.forEach((m) => {
      map[m.id] = s;
    });
    setStatus(map);
  }

  async function simpan() {
    setBusy(true);
    setMsg("");
    const rows = murid.map((m) => ({
      siswa_id: m.id,
      tanggal,
      status: status[m.id] ?? "Hadir",
    }));
    const { error } = await db
      .from("absensi_siswa")
      .upsert(rows, { onConflict: "siswa_id,tanggal" });
    setBusy(false);
    setMsg(error ? error.message : "Absensi berhasil disimpan.");
  }

  // urutan bulan selalu benar walaupun pengguna memilih terbalik
  const dari = bulan <= bulanAkhir ? bulan : bulanAkhir;
  const sampai = bulan <= bulanAkhir ? bulanAkhir : bulan;

  useEffect(() => {
    if (mode !== "rekap" || !murid.length) {
      setRekap([]);
      return;
    }
    let batal = false;
    (async () => {
      const [y, m] = dari.split("-").map(Number);
      const [y2, m2] = sampai.split("-").map(Number);
      const akhir = `${y2}-${pad(m2)}-${pad(new Date(y2, m2, 0).getDate())}`;
      const { data, error } = await db
        .from("absensi_siswa")
        .select("siswa_id,status,tanggal")
        .gte("tanggal", `${y}-${pad(m)}-01`)
        .lte("tanggal", akhir)
        .in("siswa_id", murid.map((x) => x.id))
        .range(0, 9999);
      if (batal) return;
      if (error) setMsg(error.message);
      setRekap(data ?? []);
    })();
    return () => {
      batal = true;
    };
  }, [mode, dari, sampai, murid]);

  const namaBln = (v: string) => {
    const [y, m] = v.split("-").map(Number);
    return `${BULAN[(m || 1) - 1]} ${y}`;
  };
  const namaBulan = dari === sampai ? namaBln(dari) : `${namaBln(dari)} s.d. ${namaBln(sampai)}`;
  const kelasNama = kelas.find((k) => k.id === kelasId)?.nama_kelas ?? "";

  const hasil = useMemo(() => {
    const hari = new Set(rekap.map((r) => r.tanggal)).size;
    return {
      hari,
      data: murid.map((m) => {
        const c: Record<Status, number> = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
        rekap.filter((r) => r.siswa_id === m.id).forEach((r) => {
          if (r.status in c) c[r.status as Status] += 1;
        });
        const total = c.Hadir + c.Izin + c.Sakit + c.Alpa;
        return { m, c, persen: total ? Math.round((c.Hadir / total) * 100) : 0 };
      }),
    };
  }, [rekap, murid]);

  async function unduh() {
    const XLSX = await import("xlsx");
    const aoa: any[][] = [
      ["REKAP ABSENSI SISWA"],
      [`Kelas ${kelasNama} - ${namaBulan}`],
      [`Hari tercatat: ${hasil.hari}`],
      [],
      ["No", "NIS", "Nama", ...STATUS, "% Hadir"],
      ...hasil.data.map(({ m, c, persen }, i) => [i + 1, m.nis ?? "", m.nama_lengkap, ...STATUS.map((x) => c[x]), persen]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap");
    XLSX.writeFile(wb, `Rekap_Absensi_${kelasNama}_${dari}${dari === sampai ? "" : "_sd_" + sampai}.xlsx`);
  }

  function cetak() {
    const isi = hasil.data
      .map(({ m, c, persen }, i) => `<tr><td>${i + 1}</td><td>${esc(m.nis ?? "")}</td><td class="n">${esc(m.nama_lengkap)}</td>${STATUS.map((x) => `<td>${c[x]}</td>`).join("")}<td>${persen}%</td></tr>`)
      .join("");
    bukaCetak(
      `Rekap Absensi ${kelasNama} ${namaBulan}`,
      `<div style="text-align:center;font-weight:bold;font-size:13pt">REKAP ABSENSI SISWA</div>
       <div style="text-align:center;margin-bottom:14px">Kelas ${esc(kelasNama)} &middot; ${dari === sampai ? "Bulan" : "Periode"} ${esc(namaBulan)} &middot; ${hasil.hari} hari tercatat</div>
       <table class="rk"><thead><tr><th>No</th><th>NIS</th><th>Nama</th>${STATUS.map((x) => `<th>${x}</th>`).join("")}<th>% Hadir</th></tr></thead><tbody>${isi}</tbody></table>`,
      ".rk{width:100%;border-collapse:collapse;font-size:11pt}.rk th,.rk td{border:1px solid #000;padding:4px 6px;text-align:center}.rk td.n{text-align:left}",
    );
  }

  const hitung = (s: Status) => murid.filter((m) => status[m.id] === s).length;

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">BIMBINGAN KONSELING</p>
          <h2>Absensi Harian</h2>
          <p className="muted">Pilih kelas dan tanggal, tandai kehadiran, lalu simpan.</p>
        </div>
        {mode === "catat" && (
          <button className="primary" onClick={simpan} disabled={busy || !murid.length}>
            <Save size={18} />
            {busy ? "Memproses..." : "Simpan Absensi"}
          </button>
        )}
      </div>

      {msg && <div className="notice">{msg}</div>}

      <div className="studentPanel">
        <div className="toolbar">
          <select className="selectInset" value={kelasId} onChange={(e) => setKelasId(e.target.value)} style={{ minWidth: 180, flex: "0 1 220px" }} aria-label="Pilih kelas">
            <option value="">Pilih kelas</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>

          {mode === "catat" ? (
            <input
              type="date"
              className="selectInset"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value || today())}
            />
          ) : (
            <>
              <label className="rentang">
                <span>Dari bulan</span>
                <input type="month" className="selectInset" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Dari bulan" />
              </label>
              <label className="rentang">
                <span>Sampai bulan</span>
                <input type="month" className="selectInset" value={bulanAkhir} onChange={(e) => e.target.value && setBulanAkhir(e.target.value)} aria-label="Sampai bulan" />
              </label>
            </>
          )}

          {mode === "catat" ? (
            <button className="secondary" onClick={() => setAll("Hadir")} disabled={!murid.length}>
              <CheckCheck size={16} /> Hadir semua
            </button>
          ) : (
            <>
              <button className="secondary" onClick={unduh} disabled={!murid.length}>
                <Download size={16} /> Excel
              </button>
              <button className="secondary" onClick={cetak} disabled={!murid.length}>
                <Printer size={16} /> Cetak
              </button>
            </>
          )}
        </div>

        <div className="segGroup" style={{ margin: "12px 0" }}>
          <button type="button" className={"seg" + (mode === "catat" ? " on" : "")} onClick={() => setMode("catat")}>
            Catat harian
          </button>
          <button type="button" className={"seg" + (mode === "rekap" ? " on" : "")} onClick={() => setMode("rekap")}>
            Rekap bulanan
          </button>
        </div>

        {mode === "rekap" && (
          <>
            <p className="muted" style={{ margin: "4px 0 10px" }}>
              Rekap absensi <b>{kelasNama ? `Kelas ${kelasNama}` : "kelas"}</b> {dari === sampai ? "bulan" : "periode"} <b>{namaBulan}</b> · {hasil.hari} hari tercatat
            </p>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Siswa</th>
                    {STATUS.map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                    <th>% Hadir</th>
                  </tr>
                </thead>
                <tbody>
                  {hasil.data.map(({ m, c, persen }, i) => (
                    <tr key={m.id}>
                      <td>{i + 1}</td>
                      <td>
                        <b>{m.nama_lengkap}</b>
                        <br />
                        <small>NIS {m.nis || "-"}</small>
                      </td>
                      {STATUS.map((x) => (
                        <td key={x}>{c[x]}</td>
                      ))}
                      <td>
                        <b>{persen}%</b>
                      </td>
                    </tr>
                  ))}
                  {!murid.length && (
                    <tr>
                      <td colSpan={7} className="emptyRow">
                        {kelasId ? "Tidak ada siswa aktif di kelas ini." : "Pilih kelas terlebih dahulu."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {mode === "catat" && !!murid.length && (
          <div className="sumRow">
            {STATUS.map((s) => (
              <span key={s} className="sumChip">
                {s}: <b>{hitung(s)}</b>
              </span>
            ))}
          </div>
        )}

        {mode === "catat" && (
        <div className="studentTable absTabel">
          <style>{`
@media (max-width:760px){
.absTabel table{table-layout:auto}
.absTabel th,.absTabel td{padding:7px 6px;vertical-align:middle}
.absTabel td:first-child{width:26px;text-align:center;color:var(--text-muted)}
.absTabel td b{font-size:13.5px;line-height:1.25}
.absTabel td small{font-size:11.5px;color:var(--text-muted);word-break:break-all}
.absTabel .segGroup{display:flex;flex-wrap:nowrap;gap:4px}
.absTabel .seg{padding:7px 9px;font-size:12px;border-radius:999px;white-space:nowrap;box-shadow:none}
.absTabel .seg.Hadir.on{background:#14532d;color:#fff}
.absTabel .seg.Izin.on{background:#dbeafe;color:#1d4ed8}
.absTabel .seg.Sakit.on{background:#fef3c7;color:#92400e}
.absTabel .seg.Alpa.on{background:#fee2e2;color:#991b1b}
}
`}</style>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Siswa</th>
                <th>Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              {murid.map((m, i) => (
                <tr key={m.id}>
                  <td>{i + 1}</td>
                  <td>
                    <b>{m.nama_lengkap}</b>
                    <br />
                    <small>NIS {m.nis || "-"}</small>
                  </td>
                  <td>
                    <div className="segGroup">
                      {STATUS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={"seg " + s + (status[m.id] === s ? " on" : "")}
                          onClick={() => setStatus((p) => ({ ...p, [m.id]: s }))}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}

              {!murid.length && !busy && (
                <tr>
                  <td colSpan={3} className="emptyRow">
                    {kelasId ? "Tidak ada siswa aktif di kelas ini." : "Pilih kelas terlebih dahulu."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </section>
  );
}
