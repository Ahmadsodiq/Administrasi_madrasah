"use client";

import { useEffect, useState } from "react";
import { X, Trash2, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { catat } from "../lib/log";

const db = supabase();

const TINGKAT = ["Madrasah", "Kecamatan", "Kabupaten", "Provinsi", "Nasional", "Internasional"];
const fmt = (v: any) => (v ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-");

// Kelola prestasi & riwayat penyakit satu siswa (tampil juga di Riwayat Siswa).
export default function PrestasiPenyakit({ siswaId, nama, onClose }: { siswaId: string; nama: string; onClose: () => void }) {
  const [pres, setPres] = useState<any[]>([]);
  const [peny, setPeny] = useState<any[]>([]);
  const [fp, setFp] = useState<Record<string, string>>({ tanggal: "", nama_prestasi: "", tingkat: "", peringkat: "", penyelenggara: "" });
  const [fk, setFk] = useState<Record<string, string>>({ nama_penyakit: "", tanggal: "", keterangan: "" });
  const [msg, setMsg] = useState("");

  async function load() {
    const [p, k]: any[] = await Promise.all([
      db.from("prestasi_siswa").select("*").eq("siswa_id", siswaId).order("tanggal", { ascending: false }),
      db.from("riwayat_penyakit").select("*").eq("siswa_id", siswaId).order("tanggal", { ascending: false }),
    ]);
    const err = p.error || k.error;
    if (err) setMsg(err.message + (/relation|does not exist/i.test(err.message) ? ". Jalankan supabase/nilai_prestasi_penyakit.sql dahulu." : ""));
    setPres(p.data ?? []);
    setPeny(k.data ?? []);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siswaId]);

  async function tambahPrestasi(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const row: any = { siswa_id: siswaId };
    Object.entries(fp).forEach(([k, v]) => (row[k] = v.trim() || null));
    const { error } = await db.from("prestasi_siswa").insert(row);
    if (error) return setMsg(error.message);
    catat("BK", "Catat prestasi siswa", `${row.nama_prestasi ?? "-"} (${row.tanggal ?? "tanpa tanggal"})`);
    setFp({ tanggal: "", nama_prestasi: "", tingkat: "", peringkat: "", penyelenggara: "" });
    load();
  }
  async function tambahPenyakit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const row: any = { siswa_id: siswaId };
    Object.entries(fk).forEach(([k, v]) => (row[k] = v.trim() || null));
    const { error } = await db.from("riwayat_penyakit").insert(row);
    if (error) return setMsg(error.message);
    catat("BK", "Catat riwayat penyakit", `${row.nama_penyakit ?? "-"} (${row.tanggal ?? "tanpa tanggal"})`);
    setFk({ nama_penyakit: "", tanggal: "", keterangan: "" });
    load();
  }
  async function hapus(tabel: string, id: string) {
    if (!confirm("Hapus data ini?")) return;
    const { error } = await db.from(tabel).delete().eq("id", id);
    if (error) return setMsg(error.message);
    load();
  }

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" style={{ maxWidth: 900, width: "96%" }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div>
            <p className="eyebrow">DATA SISWA</p>
            <h3>Prestasi &amp; Riwayat Penyakit — {nama}</h3>
          </div>
          <button type="button" className="iconBtn" onClick={onClose}>
            <X />
          </button>
        </div>
        {msg && <div className="notice">{msg}</div>}

        <h3 className="subTitle">Prestasi</h3>
        <form className="formGrid" onSubmit={tambahPrestasi}>
          <label className="fullSpan">
            Nama prestasi / lomba *
            <input required value={fp.nama_prestasi} onChange={(e) => setFp({ ...fp, nama_prestasi: e.target.value })} placeholder="Lomba pidato, Olimpiade IPA, ..." />
          </label>
          <label>
            Peringkat
            <input value={fp.peringkat} onChange={(e) => setFp({ ...fp, peringkat: e.target.value })} placeholder="Juara 1" />
          </label>
          <label>
            Tingkat
            <select value={fp.tingkat} onChange={(e) => setFp({ ...fp, tingkat: e.target.value })}>
              <option value="">—</option>
              {TINGKAT.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Tanggal
            <input type="date" value={fp.tanggal} onChange={(e) => setFp({ ...fp, tanggal: e.target.value })} />
          </label>
          <label>
            Penyelenggara
            <input value={fp.penyelenggara} onChange={(e) => setFp({ ...fp, penyelenggara: e.target.value })} />
          </label>
          <div className="actions" style={{ gridColumn: "1 / -1" }}>
            <button className="primary">
              <Plus size={16} /> Tambah Prestasi
            </button>
          </div>
        </form>
        <div className="studentTable">
          <table>
            <thead>
              <tr><th>Tanggal</th><th>Prestasi</th><th>Peringkat</th><th>Tingkat</th><th></th></tr>
            </thead>
            <tbody>
              {pres.map((p) => (
                <tr key={p.id}>
                  <td>{fmt(p.tanggal)}</td>
                  <td>{p.nama_prestasi}{p.penyelenggara ? ` (${p.penyelenggara})` : ""}</td>
                  <td>{p.peringkat || "-"}</td>
                  <td>{p.tingkat || "-"}</td>
                  <td><button className="editBtn" onClick={() => hapus("prestasi_siswa", p.id)} title="Hapus"><Trash2 size={15} /></button></td>
                </tr>
              ))}
              {!pres.length && <tr><td colSpan={5} className="emptyRow">Belum ada prestasi.</td></tr>}
            </tbody>
          </table>
        </div>

        <h3 className="subTitle" style={{ marginTop: 18 }}>Riwayat Penyakit yang Pernah Diderita</h3>
        <form className="formGrid" onSubmit={tambahPenyakit}>
          <label>
            Nama penyakit *
            <input required value={fk.nama_penyakit} onChange={(e) => setFk({ ...fk, nama_penyakit: e.target.value })} placeholder="Asma, tifus, ..." />
          </label>
          <label>
            Waktu (perkiraan boleh)
            <input type="date" value={fk.tanggal} onChange={(e) => setFk({ ...fk, tanggal: e.target.value })} />
          </label>
          <label className="fullSpan">
            Keterangan (penanganan / kondisi sekarang)
            <input value={fk.keterangan} onChange={(e) => setFk({ ...fk, keterangan: e.target.value })} />
          </label>
          <div className="actions" style={{ gridColumn: "1 / -1" }}>
            <button className="primary">
              <Plus size={16} /> Tambah Riwayat Penyakit
            </button>
          </div>
        </form>
        <div className="studentTable">
          <table>
            <thead>
              <tr><th>Waktu</th><th>Penyakit</th><th>Keterangan</th><th></th></tr>
            </thead>
            <tbody>
              {peny.map((p) => (
                <tr key={p.id}>
                  <td>{fmt(p.tanggal)}</td>
                  <td>{p.nama_penyakit}</td>
                  <td>{p.keterangan || "-"}</td>
                  <td><button className="editBtn" onClick={() => hapus("riwayat_penyakit", p.id)} title="Hapus"><Trash2 size={15} /></button></td>
                </tr>
              ))}
              {!peny.length && <tr><td colSpan={4} className="emptyRow">Belum ada riwayat penyakit.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="actions">
          <button type="button" className="secondary" onClick={onClose}>Tutup</button>
        </div>
      </div>
    </div>
  );
}
