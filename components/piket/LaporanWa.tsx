"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { Button } from "../arc/button/button";
import { catat } from "../../lib/log";
import { Guru, HARI, Hadir, Jadwal, Kelas, Status, db, hariDari, hm, iso, namaGuru, tglPanjang } from "./shared";
import { HadirTendik, Tendik, muatTendik } from "./TendikPantau";
import { blokJam, labelBlok, teksBlok } from "./Pantau";

/* ====================== LAPORAN KEHADIRAN UNTUK GRUP WA ====================== */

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

// Satu baris laporan: "label : nama ikon (keterangan)".
function barisTeks(b: BarisLaporan): string {
  const ikon = b.status ? IKON[b.status] : "⚪";
  const tambahan: string[] = [];
  if (b.status === "Terlambat") tambahan.push(b.jam_datang ? `terlambat ${hm(b.jam_datang)}` : "terlambat");
  if (b.keterangan) tambahan.push(b.keterangan);
  if (!b.status) tambahan.push("belum dicatat");
  return `${b.label} : ${b.nama} ${ikon}${tambahan.length ? ` (${tambahan.join(", ")})` : ""}`;
}

// Susun teks laporan guru per jam ke, format grup WA.
export function buatRedaksi(o: { judul: string; tanggal: string; jamKe: number | null; baris: BarisLaporan[]; sertakanLegenda: boolean }): string {
  const kepala = `*${o.judul}* hari ${tglPanjang(o.tanggal)}${o.jamKe !== null ? ` jam ke ${teksBlok(o.jamKe)}` : ""}`;
  const bagian = [kepala, "", ...o.baris.map(barisTeks)];
  if (o.sertakanLegenda) bagian.push("", "Catatan:", ...LEGENDA);
  return bagian.join("\n");
}

// Susun teks laporan tendik harian, bernomor.
export function buatRedaksiTendik(o: { judul: string; tanggal: string; baris: BarisLaporan[]; sertakanLegenda: boolean }): string {
  const kepala = `*${o.judul}* hari ${tglPanjang(o.tanggal)}`;
  const bagian = [kepala, "", ...o.baris.map((b, i) => `${i + 1}. ${barisTeks(b)}`)];
  if (o.sertakanLegenda) bagian.push("", "Catatan:", ...LEGENDA);
  return bagian.join("\n");
}

function salinKeClipboard(teks: string, setPesan: (s: string) => void, modul: string, rincian: string) {
  navigator.clipboard
    .writeText(teks)
    .then(() => {
      setPesan("Tersalin. Tempel di grup WA.");
      catat("Piket", "Buat laporan WA", `${modul}: ${rincian}`);
    })
    .catch(() => setPesan("Gagal menyalin otomatis. Blok teks di kotak lalu salin manual."))
    .finally(() => setTimeout(() => setPesan(""), 4000));
}

export function LaporanWa({ guru, kelas, jadwal, setMsg }: { guru: Guru[]; kelas: Kelas[]; jadwal: Jadwal[]; setMsg: (m: string) => void }) {
  const [jenis, setJenis] = useState<"guru" | "tendik">("guru");
  return (
    <div>
      <div className="toolbar piketBar">
        <select className="selectInset" value={jenis} onChange={(e) => setJenis(e.target.value as "guru" | "tendik")} aria-label="Jenis laporan">
          <option value="guru">Guru (per jam ke)</option>
          <option value="tendik">Tendik (harian)</option>
        </select>
      </div>
      {jenis === "guru" ? <LaporanGuru guru={guru} kelas={kelas} jadwal={jadwal} setMsg={setMsg} /> : <LaporanTendik setMsg={setMsg} />}
    </div>
  );
}

function LaporanGuru({ guru, kelas, jadwal, setMsg }: { guru: Guru[]; kelas: Kelas[]; jadwal: Jadwal[]; setMsg: (m: string) => void }) {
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
      if (j.aktif && j.hari === hari && j.jam_ke !== null) set.add(blokJam(j.jam_ke));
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
    const dipilih = jadwal.filter((j) => j.aktif && j.hari === hari && blokJam(j.jam_ke) === jamKe);
    const beberapaJam = new Set(dipilih.map((j) => j.jam_ke)).size > 1;
    return dipilih
      .sort((a, b) => (a.jam_ke ?? 0) - (b.jam_ke ?? 0) || labelJadwal(a).localeCompare(labelJadwal(b), "id", { numeric: true }))
      .map((j) => {
        const r = rec[j.id];
        return {
          label: labelJadwal(j) + (beberapaJam ? ` (jam ${j.jam_ke})` : ""),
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

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
        <select className="selectInset" value={jamKe ?? ""} onChange={(e) => setJamKe(e.target.value === "" ? null : Number(e.target.value))} aria-label="Jam ke">
          {jamKeList.length === 0 && <option value="">Tidak ada jadwal</option>}
          {jamKeList.map((n) => (
            <option key={n} value={n}>
              Jam ke {teksBlok(n)}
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
        {jamKe !== null ? ` | Jam ke ${teksBlok(jamKe)}` : ""}
      </p>

      {baris.length === 0 ? (
        <div className="emptyRow">
          Tidak ada jadwal pada hari {HARI[hari]}
          {jamKe !== null ? ` jam ke ${teksBlok(jamKe)}` : ""}. Atur di tab Jadwal pelajaran.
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
            <Button variant="primary" onClick={() => salinKeClipboard(teks, setPesan, "Guru", `${tglPanjang(tanggal)}, jam ke ${jamKe ?? "-"}`)}>
              <Copy size={16} aria-hidden="true" />
              Salin untuk WA
            </Button>
          </div>
          {pesan && <p className="muted">{pesan}</p>}
          <p className="muted">Teks bisa diedit sebelum disalin. Judul memakai tanda * agar tebal di WA.</p>
        </>
      )}
    </div>
  );
}

function LaporanTendik({ setMsg }: { setMsg: (m: string) => void }) {
  const [tanggal, setTanggal] = useState(iso(new Date()));
  const [data, setData] = useState<{ tendik: Tendik[]; rec: Record<string, HadirTendik> }>({ tendik: [], rec: {} });
  const [judul, setJudul] = useState("Laporan Kehadiran Tendik");
  const [legenda, setLegenda] = useState(true);
  const [edit, setEdit] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    let batal = false;
    muatTendik(tanggal).then(({ tendik, rec, error }) => {
      if (batal) return;
      if (error) return setMsg(error);
      setData({ tendik, rec });
    });
    return () => {
      batal = true;
    };
  }, [tanggal, setMsg]);

  const baris: BarisLaporan[] = useMemo(
    () =>
      data.tendik.map((t) => {
        const r = data.rec[t.id];
        return {
          label: "",
          nama: namaGuru(t),
          status: r?.status ?? null,
          jam_datang: r?.jam_datang ?? null,
          keterangan: r?.keterangan ?? null,
        };
      }),
    [data],
  );

  const hasil = useMemo(() => buatRedaksiTendik({ judul, tanggal, baris, sertakanLegenda: legenda }), [judul, tanggal, baris, legenda]);

  useEffect(() => {
    setEdit(null);
  }, [tanggal, judul, legenda, data]);

  const teks = edit ?? hasil;

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
        <input className="selectInset" value={judul} onChange={(e) => setJudul(e.target.value)} aria-label="Judul laporan" />
        <label className="muted" style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={legenda} onChange={(e) => setLegenda(e.target.checked)} /> Sertakan catatan
        </label>
      </div>

      <p className="pkTitle">{tglPanjang(tanggal)}</p>

      {baris.length === 0 ? (
        <div className="emptyRow">Belum ada tendik. Tendik adalah data GTK dengan jabatan selain "Guru".</div>
      ) : (
        <>
          <textarea
            value={teks}
            onChange={(e) => setEdit(e.target.value)}
            rows={Math.min(30, baris.length + 12)}
            aria-label="Teks laporan tendik"
            style={{ width: "100%", fontFamily: "inherit", fontSize: 14, lineHeight: 1.5, padding: 12, borderRadius: 12 }}
          />
          <div className="actions" style={{ marginTop: 10 }}>
            <Button variant="secondary" onClick={() => setEdit(null)} disabled={edit === null}>
              <RefreshCw size={16} aria-hidden="true" />
              Buat ulang dari data
            </Button>
            <Button variant="primary" onClick={() => salinKeClipboard(teks, setPesan, "Tendik", tglPanjang(tanggal))}>
              <Copy size={16} aria-hidden="true" />
              Salin untuk WA
            </Button>
          </div>
          {pesan && <p className="muted">{pesan}</p>}
          <p className="muted">Tendik yang belum diisi di tab Kehadiran tendik akan tampil ⚪.</p>
        </>
      )}
    </div>
  );
}
