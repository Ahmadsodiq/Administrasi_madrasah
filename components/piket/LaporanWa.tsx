"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { Button } from "../arc/button/button";
import { catat } from "../../lib/log";
import { Guru, HARI, Hadir, Jadwal, Kelas, Status, db, hariDari, hm, iso, namaGuru, tglPanjang } from "./shared";

/* ====================== LAPORAN KEHADIRAN GURU UNTUK GRUP WA ====================== */

const IKON: Record<Status, string> = {
  Hadir: "✅",
  Terlambat: "⏰",
  Izin: "❎",
  Sakit: "😷",
  Dinas: "📙",
  Alpa: "❌",
};

const LEGENDA = ["✅ : Hadir", "⏰ : Terlambat", "📙 : Dinas (ada tugas)", "❎ : Izin", "😷 : Sakit", "❌ : Alpa (tanpa keterangan)", "⚪ : Belum dicatat"];

export type BarisLaporan = {
  label: string;
  nama: string;
  status: Status | null;
  jam_datang?: string | null;
  keterangan?: string | null;
};

// Susun teks laporan dengan format grup WA: judul tebal, satu baris per jam mengajar, ikon status di ujung.
export function buatRedaksi(o: { judul: string; tanggal: string; jamKe: number | null; baris: BarisLaporan[]; sertakanLegenda: boolean }): string {
  const kepala = `*${o.judul}* hari ${tglPanjang(o.tanggal)}${o.jamKe !== null ? ` jam ke ${o.jamKe}` : ""}`;
  const isi = o.baris.map((b) => {
    const ikon = b.status ? IKON[b.status] : "⚪";
    const tambahan: string[] = [];
    if (b.status === "Terlambat") tambahan.push(b.jam_datang ? `terlambat ${hm(b.jam_datang)}` : "terlambat");
    if (b.keterangan) tambahan.push(b.keterangan);
    if (!b.status) tambahan.push("belum dicatat");
    return `${b.label} : ${b.nama} ${ikon}${tambahan.length ? ` (${tambahan.join(", ")})` : ""}`;
  });
  const bagian = [kepala, "", ...isi];
  if (o.sertakanLegenda) bagian.push("", "Catatan:", ...LEGENDA);
  return bagian.join("\n");
}

export function LaporanWa({ guru, kelas, jadwal, setMsg }: { guru: Guru[]; kelas: Kelas[]; jadwal: Jadwal[]; setMsg: (m: string) => void }) {
  const [tanggal, setTanggal] = useState(iso(new Date()));
  const hari = hariDari(tanggal);
  const [rec, setRec] = useState<Record<string, Hadir>>({});
  const [jamKe, setJamKe] = useState<number | null>(null);
  const [judul, setJudul] = useState("Laporan Kehadiran Guru Piket");
  const [legenda, setLegenda] = useState(true);
  const [edit, setEdit] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  const labelJadwal = (j: Jadwal) => (j.kelas_id ? kelasMap.get(j.kelas_id) ?? "-" : j.mata_pelajaran);

  // jam ke yang ada di jadwal hari itu (termasuk jam ke 0)
  const jamKeList = useMemo(() => {
    const set = new Set<number>();
    jadwal.forEach((j) => {
      if (j.aktif && j.hari === hari && j.jam_ke !== null) set.add(j.jam_ke);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [jadwal, hari]);

  // pilih jam pertama yang tersedia saat hari berganti
  useEffect(() => {
    setJamKe((cur) => (cur !== null && jamKeList.includes(cur) ? cur : jamKeList[0] ?? null));
  }, [jamKeList]);

  useEffect(() => {
    let batal = false;
    db.from("kehadiran_guru")
      .select("*")
      .eq("tanggal", tanggal)
      .then(({ data, error }) => {
        if (batal) return;
        if (error) return setMsg(error.message);
        const m: Record<string, Hadir> = {};
        (data ?? []).forEach((r: any) => r.jadwal_id && (m[r.jadwal_id] = r));
        setRec(m);
      });
    return () => {
      batal = true;
    };
  }, [tanggal, setMsg]);

  const baris: BarisLaporan[] = useMemo(() => {
    if (jamKe === null) return [];
    return jadwal
      .filter((j) => j.aktif && j.hari === hari && j.jam_ke === jamKe)
      .sort((a, b) => labelJadwal(a).localeCompare(labelJadwal(b), "id", { numeric: true }))
      .map((j) => {
        const r = rec[j.id];
        return {
          label: labelJadwal(j),
          nama: namaGuru(guruMap.get(j.guru_id)),
          status: r?.status ?? null,
          jam_datang: r?.jam_datang ?? null,
          keterangan: r?.keterangan ?? null,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jadwal, hari, jamKe, rec, kelasMap, guruMap]);

  const hasil = useMemo(
    () => (jamKe === null ? "" : buatRedaksi({ judul, tanggal, jamKe, baris, sertakanLegenda: legenda })),
    [judul, tanggal, jamKe, baris, legenda],
  );

  // setelah tanggal, jam, judul, atau pengaturan berubah, teks kembali mengikuti data
  useEffect(() => {
    setEdit(null);
  }, [tanggal, jamKe, judul, legenda]);

  const teks = edit ?? hasil;

  async function salinTeks() {
    try {
      await navigator.clipboard.writeText(teks);
      setPesan("Tersalin. Tempel di grup WA.");
      catat("Piket", "Buat laporan WA", `${tglPanjang(tanggal)}, jam ke ${jamKe ?? "-"}`);
    } catch {
      setPesan("Gagal menyalin otomatis. Blok teks di kotak lalu salin manual.");
    }
    setTimeout(() => setPesan(""), 4000);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
        <select className="selectInset" value={jamKe ?? ""} onChange={(e) => setJamKe(e.target.value === "" ? null : Number(e.target.value))} aria-label="Jam ke">
          {jamKeList.length === 0 && <option value="">Tidak ada jadwal</option>}
          {jamKeList.map((n) => (
            <option key={n} value={n}>
              Jam ke {n}
            </option>
          ))}
        </select>
        <input className="selectInset" value={judul} onChange={(e) => setJudul(e.target.value)} aria-label="Judul laporan" />
        <label className="muted" style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={legenda} onChange={(e) => setLegenda(e.target.checked)} /> Sertakan catatan
        </label>
      </div>

      <p className="pkTitle">
        {tglPanjang(tanggal)}
        {jamKe !== null ? ` | Jam ke ${jamKe}` : ""}
      </p>

      {baris.length === 0 ? (
        <div className="emptyRow">
          Tidak ada jadwal pada hari {HARI[hari]}
          {jamKe !== null ? ` jam ke ${jamKe}` : ""}. Atur di tab Jadwal pelajaran.
        </div>
      ) : (
        <>
          <textarea
            value={teks}
            onChange={(e) => setEdit(e.target.value)}
            rows={Math.min(30, baris.length + 12)}
            aria-label="Teks laporan"
            style={{ width: "100%", fontFamily: "inherit", fontSize: 14, lineHeight: 1.5, padding: 12, borderRadius: 12 }}
          />
          <div className="actions" style={{ marginTop: 10 }}>
            <Button variant="secondary" onClick={() => setEdit(null)} disabled={edit === null}>
              <RefreshCw size={16} aria-hidden="true" />
              Buat ulang dari data
            </Button>
            <Button variant="primary" onClick={salinTeks}>
              <Copy size={16} aria-hidden="true" />
              Salin untuk WA
            </Button>
          </div>
          {pesan && <p className="muted">{pesan}</p>}
          <p className="muted">Teks bisa diedit sebelum disalin. Tempel hasilnya di grup WA. Judul memakai tanda * agar tebal di WA.</p>
        </>
      )}
    </div>
  );
}
