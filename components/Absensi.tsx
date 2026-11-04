"use client";

import { useEffect, useState } from "react";
import { Save, CheckCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();

const STATUS = ["Hadir", "Izin", "Sakit", "Alpa"] as const;
type Status = (typeof STATUS)[number];
type Kelas = { id: string; nama_kelas: string };
type Murid = { id: string; nama_lengkap: string; nis: string | null };

const today = () => new Date().toLocaleDateString("sv-SE");

export default function Absensi() {
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [kelasId, setKelasId] = useState("");
  const [tanggal, setTanggal] = useState(today());
  const [murid, setMurid] = useState<Murid[]>([]);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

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

  const hitung = (s: Status) => murid.filter((m) => status[m.id] === s).length;

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">BIMBINGAN KONSELING</p>
          <h2>Absensi Harian</h2>
          <p className="muted">Pilih kelas dan tanggal, tandai kehadiran, lalu simpan.</p>
        </div>
        <button className="primary" onClick={simpan} disabled={busy || !murid.length}>
          <Save size={18} />
          {busy ? "Memproses..." : "Simpan Absensi"}
        </button>
      </div>

      {msg && <div className="notice">{msg}</div>}

      <div className="studentPanel">
        <div className="toolbar">
          <select className="selectInset" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
            <option value="">— Pilih kelas —</option>
            {kelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="selectInset"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value || today())}
          />

          <button className="secondary" onClick={() => setAll("Hadir")} disabled={!murid.length}>
            <CheckCheck size={16} /> Hadir semua
          </button>
        </div>

        {!!murid.length && (
          <div className="sumRow">
            {STATUS.map((s) => (
              <span key={s} className="sumChip">
                {s}: <b>{hitung(s)}</b>
              </span>
            ))}
          </div>
        )}

        <div className="studentTable">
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
                    <small>NIS {m.nis || "—"}</small>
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
      </div>
    </section>
  );
}
