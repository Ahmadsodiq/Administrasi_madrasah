"use client";

import { useEffect, useState } from "react";
import { Search, Printer } from "lucide-react";
import { cetakRiwayat } from "../lib/riwayatCetak";
import { supabase } from "../lib/supabase";

const db = supabase();

type Murid = { id: string; nama_lengkap: string; nis: string | null };

const fmt = (v: any) =>
  v
    ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

export default function RiwayatSiswa() {
  const [siswa, setSiswa] = useState<Murid[]>([]);
  const [q, setQ] = useState("");
  const [id, setId] = useState("");
  const [abs, setAbs] = useState<any[]>([]);
  const [pel, setPel] = useState<any[]>([]);
  const [lay, setLay] = useState<any[]>([]);
  const [pres, setPres] = useState<any[]>([]);
  const [peny, setPeny] = useState<any[]>([]);
  const [det, setDet] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    db.from("siswa")
      .select("id,nama_lengkap,nis")
      .order("nama_lengkap")
      .then(({ data, error }) => {
        if (error) {
          setMsg(error.message);
          return;
        }
        setSiswa((data ?? []) as Murid[]);
      });
  }, []);

  useEffect(() => {
    if (!id) {
      setAbs([]);
      setPel([]);
      setLay([]);
      setPres([]);
      setPeny([]);
      setDet(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setMsg("");

    Promise.all([
      db.from("absensi_siswa").select("*").eq("siswa_id", id).order("tanggal", { ascending: false }),
      db.from("pelanggaran_siswa").select("*").eq("siswa_id", id).order("tanggal", { ascending: false }),
      db.from("layanan_bk").select("*").eq("siswa_id", id).order("tanggal", { ascending: false }),
    ]).then(([a, p, l]) => {
      if (cancelled) return;
      setBusy(false);
      const err = a.error || p.error || l.error;
      if (err) setMsg(err.message);
      setAbs(a.data ?? []);
      setPel(p.data ?? []);
      setLay(l.data ?? []);
    });

    db.from("siswa")
      .select("*, kelas(nama_kelas)")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => !cancelled && setDet(data));

    // Prestasi & riwayat penyakit (tabel dari supabase/nilai_prestasi_penyakit.sql; kosong bila belum dibuat / tanpa hak akses)
    Promise.all([
      db.from("prestasi_siswa").select("*").eq("siswa_id", id).order("tanggal", { ascending: false }),
      db.from("riwayat_penyakit").select("*").eq("siswa_id", id).order("tanggal", { ascending: false }),
    ]).then(([pr, pe]) => {
      if (cancelled) return;
      setPres(pr.data ?? []);
      setPeny(pe.data ?? []);
    });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const filtered = siswa.filter((s) =>
    (s.nama_lengkap + " " + (s.nis || "")).toLowerCase().includes(q.toLowerCase())
  );
  const hitung = (s: string) => abs.filter((a) => a.status === s).length;
  const totalPoin = pel.reduce((n, p) => n + (Number(p.poin) || 0), 0);

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">BIMBINGAN KONSELING</p>
          <h2>Riwayat Siswa</h2>
          <p className="muted">Lihat rekap kehadiran, pelanggaran, layanan BK, prestasi, dan riwayat penyakit per siswa.</p>
        </div>
      </div>

      {msg && <div className="notice">{msg}</div>}

      <div className="studentPanel">
        <div className="toolbar">
          <div className="recess">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau NIS..." />
          </div>
          <select className="selectInset" value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">— Pilih siswa —</option>
            {filtered.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama_lengkap}
              </option>
            ))}
          </select>
        </div>

        {!id && <p className="muted">Pilih siswa untuk melihat riwayatnya.</p>}

        {!!id && (
          <>
            <div className="actions" style={{ justifyContent: "flex-end", marginBottom: 8 }}>
              <button className="primary" disabled={!det || busy} onClick={() => cetakRiwayat({ siswa: det, abs, pel, lay, pres, peny })}>
                <Printer size={16} />
                Cetak Riwayat
              </button>
            </div>

            <div className="sumRow">
              <span className="sumChip">Hadir: <b>{hitung("Hadir")}</b></span>
              <span className="sumChip">Izin: <b>{hitung("Izin")}</b></span>
              <span className="sumChip">Sakit: <b>{hitung("Sakit")}</b></span>
              <span className="sumChip">Alpa: <b>{hitung("Alpa")}</b></span>
              <span className="sumChip">Total poin: <b>{totalPoin}</b></span>
              <span className="sumChip">Layanan BK: <b>{lay.length}</b></span>
              <span className="sumChip">Prestasi: <b>{pres.length}</b></span>
              <span className="sumChip">Riwayat penyakit: <b>{peny.length}</b></span>
            </div>

            <h3 className="subTitle">Pelanggaran</h3>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Pelanggaran</th>
                    <th>Poin</th>
                    <th>Tindak Lanjut</th>
                  </tr>
                </thead>
                <tbody>
                  {pel.map((p) => (
                    <tr key={p.id}>
                      <td>{fmt(p.tanggal)}</td>
                      <td>{p.jenis_pelanggaran || "—"}</td>
                      <td>{p.poin ?? 0}</td>
                      <td>{p.tindak_lanjut || "—"}</td>
                    </tr>
                  ))}
                  {!pel.length && !busy && (
                    <tr>
                      <td colSpan={4} className="emptyRow">Belum ada pelanggaran.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <h3 className="subTitle">Layanan BK</h3>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Layanan</th>
                    <th>Topik</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lay.map((l) => (
                    <tr key={l.id}>
                      <td>{fmt(l.tanggal)}</td>
                      <td>{l.jenis_layanan || "—"}</td>
                      <td>{l.topik || "—"}</td>
                      <td>{l.status || "—"}</td>
                    </tr>
                  ))}
                  {!lay.length && !busy && (
                    <tr>
                      <td colSpan={4} className="emptyRow">Belum ada layanan BK.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <h3 className="subTitle">Prestasi</h3>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Prestasi</th>
                    <th>Peringkat</th>
                    <th>Tingkat</th>
                  </tr>
                </thead>
                <tbody>
                  {pres.map((p) => (
                    <tr key={p.id}>
                      <td>{fmt(p.tanggal)}</td>
                      <td>{p.nama_prestasi}{p.penyelenggara ? ` (${p.penyelenggara})` : ""}</td>
                      <td>{p.peringkat || "—"}</td>
                      <td>{p.tingkat || "—"}</td>
                    </tr>
                  ))}
                  {!pres.length && !busy && (
                    <tr>
                      <td colSpan={4} className="emptyRow">Belum ada prestasi.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <h3 className="subTitle">Riwayat Penyakit</h3>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Penyakit</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {peny.map((p) => (
                    <tr key={p.id}>
                      <td>{fmt(p.tanggal)}</td>
                      <td>{p.nama_penyakit}</td>
                      <td>{p.keterangan || "—"}</td>
                    </tr>
                  ))}
                  {!peny.length && !busy && (
                    <tr>
                      <td colSpan={3} className="emptyRow">Belum ada riwayat penyakit.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <h3 className="subTitle">Absensi terakhir</h3>
            <div className="studentTable">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {abs.slice(0, 30).map((a) => (
                    <tr key={a.id}>
                      <td>{fmt(a.tanggal)}</td>
                      <td>{a.status}</td>
                    </tr>
                  ))}
                  {!abs.length && !busy && (
                    <tr>
                      <td colSpan={2} className="emptyRow">Belum ada absensi.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
