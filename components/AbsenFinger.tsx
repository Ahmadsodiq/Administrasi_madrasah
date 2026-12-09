"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { ambilSemua, BULAN, geser, hariDari, hm, iso, namaGuru, norm, pad, parse, tglPanjang } from "./piket/shared";

const db = supabase();

/* Absen Finger (mesin fingerprint) guru.
   Format mengikuti file rekap fingerprint lama: per guru, per tanggal,
   satu sel berisi "jam hadir" dan "jam pulang" (mis. "07:01\n16:18").
   Data tersimpan di tabel absen_finger.
   Jam kerja tiap guru bisa BERBEDA TIAP BULAN: pengaturan bulanan
   tersimpan di tabel absen_finger_pengaturan (satu baris per guru per
   bulan, format bulan "YYYY-MM"); bila suatu bulan belum diatur, yang
   dipakai adalah jam standar guru itu di tabel gtk (kolom finger_*). */

const STATUS = ["Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa"] as const;
type Status = (typeof STATUS)[number];

type GuruFinger = {
  id: string;
  nama_lengkap: string;
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
  mata_pelajaran?: string | null;
  jabatan?: string | null;
  finger_jam_masuk?: string | null;
  finger_jam_pulang?: string | null;
  finger_wajib_pagi?: boolean | null;
  finger_aktif?: boolean | null;
};

type Catatan = {
  id?: string;
  guru_id: string;
  tanggal: string;
  jam_hadir: string | null;
  jam_pulang: string | null;
  status: Status | null;
  keterangan: string | null;
};

type Draft = { jam_hadir: string; jam_pulang: string; status: string; keterangan: string };

/* Pengaturan jam kerja satu guru untuk satu bulan. */
type PengaturanBulanan = {
  id?: string;
  guru_id: string;
  bulan: string;
  jam_masuk: string | null;
  jam_pulang: string | null;
  wajib_pagi: boolean | null;
  aktif: boolean | null;
};

type PengEfektif = { jamMasuk: string; jamPulang: string; wajibPagi: boolean; aktif: boolean };

const NAMA_BULAN: Record<string, number> = {
  JANUARI: 1, FEBRUARI: 2, MARET: 3, APRIL: 4, MEI: 5, JUNI: 6,
  JULI: 7, AGUSTUS: 8, SEPTEMBER: 9, OKTOBER: 10, NOVEMBER: 11, DESEMBER: 12,
};

/* Jam standar guru (dari tabel gtk, kolom finger_*). */
const jamMasuk = (g: GuruFinger) => hm(g.finger_jam_masuk) || "07:00";
const jamPulang = (g: GuruFinger) => hm(g.finger_jam_pulang) || "14:00";
const wajibPagi = (g: GuruFinger) => g.finger_wajib_pagi !== false;
const aktifFinger = (g: GuruFinger) => g.finger_aktif !== false;

const keMenit = (jam: string) => {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(jam.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const menitKeJam = (m: number) => `${pad(Math.floor(m / 60))}:${pad(Math.round(m % 60))}`;
const rapikanJam = (v: any): string => {
  if (v == null || v === "") return "";
  if (v instanceof Date) return menitKeJam(v.getHours() * 60 + v.getMinutes());
  const s = String(v).trim().replace(".", ":");
  const m = keMenit(s);
  return m == null ? "" : menitKeJam(m);
};

/* Status otomatis dari jam hadir: terlambat hanya jika wajib pagi dan
   jam hadir melewati jam masuk bulan itu. Guru yang tidak mengajar pagi
   (wajib pagi dimatikan) tidak pernah dihitung terlambat. */
function statusOtomatis(jamMasukStd: string, wajib: boolean, jamHadir: string, jamPulang: string): Status | "" {
  if (!jamHadir && !jamPulang) return "";
  if (jamHadir && wajib && keMenit(jamHadir)! > keMenit(jamMasukStd)!) return "Terlambat";
  return "Hadir";
}

const drafAwal = (c?: Catatan): Draft => ({
  jam_hadir: hm(c?.jam_hadir) || "",
  jam_pulang: hm(c?.jam_pulang) || "",
  status: c?.status || "",
  keterangan: c?.keterangan || "",
});

/* Hari libur: hari Minggu otomatis libur; tanggal libur lain diatur di tab Hari libur. */
const adaHariMinggu = (tgl: string) => new Date(`${tgl}T00:00:00`).getDay() === 0;
const hariDalamBulan = (bln: string) => {
  const [y, m] = bln.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};
const acak = (min: number, maks: number) => min + Math.floor(Math.random() * (maks - min + 1));

const namaBulanDari = (bln: string) => `${BULAN[Number(bln.slice(5, 7)) - 1]} ${bln.slice(0, 4)}`;

export default function AbsenFinger() {
  const [tab, setTab] = useState("harian");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [guru, setGuru] = useState<GuruFinger[]>([]);
  const [tanggal, setTanggal] = useState(iso(new Date()));
  const [catatan, setCatatan] = useState<Record<string, Catatan>>({});
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [simpanId, setSimpanId] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [bulan, setBulan] = useState(() => iso(new Date()).slice(0, 7));
  const [rekap, setRekap] = useState<Catatan[]>([]);
  const [rekapLoading, setRekapLoading] = useState(false);
  const [impor, setImpor] = useState(false);

  /* Hari libur tambahan (tanggal -> keterangan). Hari Minggu tidak disimpan di sini. */
  const [liburMap, setLiburMap] = useState<Record<string, string>>({});
  const [bulanLibur, setBulanLibur] = useState(() => iso(new Date()).slice(0, 7));
  const [tglLiburBaru, setTglLiburBaru] = useState("");
  const [ketLiburBaru, setKetLiburBaru] = useState("");
  const [isiBusy, setIsiBusy] = useState(false);
  const adaLibur = (tgl: string) => adaHariMinggu(tgl) || !!liburMap[tgl];

  /* Pengaturan bulanan, di-cache per bulan ("YYYY-MM" -> guru_id -> baris). */
  const [pengCache, setPengCache] = useState<Record<string, Record<string, PengaturanBulanan>>>({});
  const pengCacheRef = useRef<Record<string, Record<string, PengaturanBulanan>>>({});
  const [bulanPengaturan, setBulanPengaturan] = useState(() => iso(new Date()).slice(0, 7));
  const [pengDraft, setPengDraft] = useState<Record<string, { jam_masuk: string; jam_pulang: string; wajib_pagi: boolean; aktif: boolean }>>({});

  const muatPengBulanan = useCallback(async (bln: string) => {
    /* Pesan error lama harus hilang begitu ada percobaan muat baru yang
       berhasil — sebelumnya banner merah tidak pernah hilang sendiri
       walau tabelnya sudah ada dan datanya sudah termuat. */
    setMsg("");
    if (pengCacheRef.current[bln]) return;
    try {
      /* order() membuat URL permintaan berbeda dari sebelumnya, supaya
         jawaban error lama yang tersimpan di cache jaringan/browser
         (untuk URL lama) tidak dipakai lagi — permintaan baru langsung
         dijawab oleh server Supabase. */
      const data = await ambilSemua(() => db.from("absen_finger_pengaturan").select("*").eq("bulan", bln).order("guru_id"));
      const map: Record<string, PengaturanBulanan> = {};
      (data as PengaturanBulanan[]).forEach((r) => (map[r.guru_id] = r));
      pengCacheRef.current[bln] = map;
      setPengCache((c) => ({ ...c, [bln]: map }));
    } catch (e: any) {
      const detail = e?.message || "tidak ada detail";
      setMsg(/absen_finger_pengaturan|does not exist|relation/i.test(e.message || "") ? `Tabel absen_finger_pengaturan belum ada. Jalankan dulu supabase/absen_finger.sql terbaru di Supabase SQL Editor. (Detail: ${detail})` : detail);
    }
  }, []);

  /* Jam kerja yang berlaku untuk satu guru di satu bulan: pengaturan
     bulan itu bila ada, kalau tidak ada memakai jam standar guru. */
  const pengUntuk = (g: GuruFinger, bln: string): PengEfektif => {
    const p = pengCacheRef.current[bln]?.[g.id];
    return {
      jamMasuk: hm(p?.jam_masuk) || jamMasuk(g),
      jamPulang: hm(p?.jam_pulang) || jamPulang(g),
      wajibPagi: p?.wajib_pagi ?? wajibPagi(g),
      aktif: p?.aktif ?? aktifFinger(g),
    };
  };

  const muatGuru = useCallback(async () => {
    try {
      const g = await ambilSemua(() => db.from("gtk").select("*").order("nama_lengkap"));
      setGuru(g as GuruFinger[]);
    } catch (e: any) {
      setMsg(/finger|does not exist|column/i.test(e.message || "") ? "Kolom pengaturan finger belum ada. Jalankan dulu supabase/absen_finger.sql di Supabase SQL Editor." : e.message || "Gagal memuat data guru.");
    }
  }, []);

  const muatLibur = useCallback(async () => {
    try {
      const data = await ambilSemua(() => db.from("absen_libur").select("*").order("tanggal"));
      const map: Record<string, string> = {};
      for (const r of data as { tanggal: string; keterangan: string | null }[]) map[r.tanggal] = r.keterangan || "Libur";
      setLiburMap(map);
    } catch (e: any) {
      setMsg(/absen_libur|does not exist|relation/i.test(e.message || "") ? "Tabel absen_libur belum ada. Jalankan dulu supabase/absen_libur.sql di Supabase SQL Editor." : e.message || "Gagal memuat hari libur.");
    }
  }, []);

  const muatHarian = useCallback(async (tgl: string) => {
    setLoading(true);
    try {
      const data = await ambilSemua(() => db.from("absen_finger").select("*").eq("tanggal", tgl));
      const map: Record<string, Catatan> = {};
      const dr: Record<string, Draft> = {};
      for (const c of data as Catatan[]) {
        map[c.guru_id] = c;
        dr[c.guru_id] = drafAwal(c);
      }
      setCatatan(map);
      setDraft(dr);
    } catch (e: any) {
      setMsg(/absen_finger|does not exist|relation/i.test(e.message || "") ? "Tabel absen_finger belum ada. Jalankan dulu supabase/absen_finger.sql di Supabase SQL Editor." : e.message || "Gagal memuat absen.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    muatGuru();
  }, [muatGuru]);

  useEffect(() => {
    muatLibur();
  }, [muatLibur]);

  useEffect(() => {
    muatHarian(tanggal);
  }, [tanggal, muatHarian]);

  useEffect(() => {
    muatPengBulanan(tanggal.slice(0, 7));
  }, [tanggal, muatPengBulanan]);

  useEffect(() => {
    if (tab === "pengaturan") muatPengBulanan(bulanPengaturan);
  }, [tab, bulanPengaturan, muatPengBulanan]);

  useEffect(() => {
    if (tab === "rekap") muatPengBulanan(bulan);
  }, [tab, bulan, muatPengBulanan]);

  const blnHarian = tanggal.slice(0, 7);
  const guruAktifHarian = useMemo(() => guru.filter((g) => pengUntuk(g, blnHarian).aktif), [guru, blnHarian, pengCache]);
  const guruAktifRekap = useMemo(() => guru.filter((g) => pengUntuk(g, bulan).aktif), [guru, bulan, pengCache]);
  const guruTampil = useMemo(() => {
    const q = norm(cari);
    return guruAktifHarian.filter((g) => !q || norm(namaGuru(g)).includes(q) || norm(g.mata_pelajaran).includes(q));
  }, [guruAktifHarian, cari]);

  const ringkas = useMemo(() => {
    const r: Record<string, number> = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Dinas: 0, Alpa: 0, Belum: 0 };
    for (const g of guruAktifHarian) {
      const c = catatan[g.id];
      const p = pengUntuk(g, blnHarian);
      const s = c?.status || statusOtomatis(p.jamMasuk, p.wajibPagi, hm(c?.jam_hadir) || "", hm(c?.jam_pulang) || "");
      if (s) r[s]++;
      else r.Belum++;
    }
    return r;
  }, [guruAktifHarian, catatan, blnHarian, pengCache]);

  const ubahDraft = (id: string, k: keyof Draft, v: string) =>
    setDraft((d) => ({ ...d, [id]: { ...(d[id] || drafAwal()), [k]: v } }));

  const simpanBaris = async (g: GuruFinger) => {
    const d = draft[g.id] || drafAwal();
    const hadir = rapikanJam(d.jam_hadir);
    const pulang = rapikanJam(d.jam_pulang);
    const manual = STATUS.includes(d.status as Status) ? (d.status as Status) : null;
    const p = pengUntuk(g, tanggal.slice(0, 7));
    const status = manual || statusOtomatis(p.jamMasuk, p.wajibPagi, hadir, pulang) || null;
    setSimpanId(g.id);
    try {
      if (!hadir && !pulang && !manual) {
        const c = catatan[g.id];
        if (c?.id) await db.from("absen_finger").delete().eq("id", c.id);
        setCatatan((m) => {
          const n = { ...m };
          delete n[g.id];
          return n;
        });
        setMsg(`Catatan ${namaGuru(g)} tanggal ${tglPanjang(tanggal)} dihapus.`);
      } else {
        const payload = { guru_id: g.id, tanggal, jam_hadir: hadir || null, jam_pulang: pulang || null, status, keterangan: d.keterangan.trim() || null };
        const { data, error } = await db.from("absen_finger").upsert(payload, { onConflict: "guru_id,tanggal" }).select().single();
        if (error) throw error;
        setCatatan((m) => ({ ...m, [g.id]: data as Catatan }));
        setMsg(`Absen ${namaGuru(g)} tersimpan (${status || "-"}).`);
      }
    } catch (e: any) {
      setMsg(e.message || "Gagal menyimpan.");
    }
    setSimpanId(null);
  };

  const simpanSemua = async () => {
    for (const g of guruTampil) {
      const d = draft[g.id] || drafAwal();
      if (!d.jam_hadir && !d.jam_pulang && !d.status) continue;
      await simpanBaris(g);
    }
    setMsg("Semua perubahan yang diisi sudah disimpan.");
  };

  /* Isi jam standar satu guru untuk bulan yang sedang dibuka: jam hadir
     & jam pulang sesuai pengaturan bulan itu, tanpa menyimpan. */
  const isiStandar = (g: GuruFinger) => {
    const p = pengUntuk(g, tanggal.slice(0, 7));
    setDraft((d) => ({ ...d, [g.id]: { ...(d[g.id] || drafAwal()), jam_hadir: p.jamMasuk, jam_pulang: p.jamPulang } }));
  };

  /* Hadir semua: tiap guru yang belum tercatat hari ini diisi jam hadir
     dan jam pulangnya dengan jam bulan itu (dari Pengaturan Guru —
     jadi jamnya berbeda-beda per guru dan bisa berbeda tiap bulan)
     lalu langsung disimpan. Baris yang sudah tercatat atau sudah diisi
     dilewati. */
  const hadirSemua = async () => {
    if (adaLibur(tanggal)) {
      setMsg("Hari ini libur, absen tidak perlu diisi.");
      return;
    }
    let diisi = 0;
    let dilewati = 0;
    for (const g of guruTampil) {
      const d = draft[g.id] || drafAwal();
      if (catatan[g.id] || d.jam_hadir || d.jam_pulang || d.status) {
        dilewati++;
        continue;
      }
      const p = pengUntuk(g, tanggal.slice(0, 7));
      const payload = { guru_id: g.id, tanggal, jam_hadir: p.jamMasuk, jam_pulang: p.jamPulang, status: "Hadir" as Status, keterangan: null };
      const { data, error } = await db.from("absen_finger").upsert(payload, { onConflict: "guru_id,tanggal" }).select().single();
      if (error) {
        setMsg(error.message || "Gagal menyimpan hadir semua.");
        return;
      }
      setCatatan((m) => ({ ...m, [g.id]: data as Catatan }));
      setDraft((dr) => ({ ...dr, [g.id]: drafAwal(data as Catatan) }));
      diisi++;
    }
    setMsg(diisi ? `${diisi} guru ditandai hadir dengan jam bulan ini masing-masing${dilewati ? ` (${dilewati} sudah tercatat, dilewati)` : ""}.` : "Semua guru sudah tercatat hari ini.");
  };

  /* ---------- Rekap bulanan ---------- */
  const muatRekap = useCallback(async (bln: string) => {
    setRekapLoading(true);
    try {
      const [y, m] = bln.split("-").map(Number);
      const awal = `${bln}-01`;
      const akhir = `${bln}-${pad(new Date(y, m, 0).getDate())}`;
      const data = await ambilSemua(() => db.from("absen_finger").select("*").gte("tanggal", awal).lte("tanggal", akhir).order("tanggal"));
      setRekap(data as Catatan[]);
    } catch (e: any) {
      setMsg(/absen_finger|does not exist|relation/i.test(e.message || "") ? "Tabel absen_finger belum ada. Jalankan dulu supabase/absen_finger.sql di Supabase SQL Editor." : e.message || "Gagal memuat rekap.");
    }
    setRekapLoading(false);
  }, []);

  useEffect(() => {
    if (tab === "rekap") muatRekap(bulan);
  }, [tab, bulan, muatRekap]);

  const rekapGuru = useMemo(() => {
    const [y, m] = bulan.split("-").map(Number);
    const hariBulan = new Date(y, m, 0).getDate();
    const hariIni = iso(new Date());
    const batas = bulan === hariIni.slice(0, 7) ? Number(hariIni.slice(8, 10)) : hariBulan;
    const hariKerja = Array.from({ length: batas }, (_, i) => `${bulan}-${pad(i + 1)}`).filter((t) => !adaLibur(t)).length;
    return guruAktifRekap.map((g) => {
      const rows = rekap.filter((c) => c.guru_id === g.id);
      const hitung = (s: string) => rows.filter((c) => c.status === s).length;
      const hadir = hitung("Hadir");
      const terlambat = hitung("Terlambat");
      const tercatat = rows.length;
      let totalMenit = 0;
      let menitHadir = 0;
      let nHadir = 0;
      let menitPulang = 0;
      let nPulang = 0;
      for (const c of rows) {
        const h = keMenit(hm(c.jam_hadir) || "");
        const p = keMenit(hm(c.jam_pulang) || "");
        if (h != null) {
          menitHadir += h;
          nHadir++;
        }
        if (p != null) {
          menitPulang += p;
          nPulang++;
        }
        if (h != null && p != null && p > h) totalMenit += p - h;
      }
      return {
        guru: g,
        hadir,
        terlambat,
        izin: hitung("Izin"),
        sakit: hitung("Sakit"),
        dinas: hitung("Dinas"),
        alpa: hitung("Alpa"),
        belum: Math.max(0, hariKerja - tercatat),
        totalJam: (totalMenit / 60).toFixed(1),
        rataHadir: nHadir ? menitKeJam(Math.round(menitHadir / nHadir)) : "-",
        rataPulang: nPulang ? menitKeJam(Math.round(menitPulang / nPulang)) : "-",
        persen: tercatat ? Math.round(((hadir + terlambat) / tercatat) * 100) : 0,
      };
    });
  }, [guruAktifRekap, rekap, bulan, liburMap]);

  const unduhRekapExcel = async () => {
    const XLSX = await import("xlsx");
    const [y, m] = bulan.split("-").map(Number);
    const hariBulan = new Date(y, m, 0).getDate();
    const kepala = ["No", "Nama", ...Array.from({ length: hariBulan }, (_, i) => i + 1)];
    const isi = guruAktifRekap.map((g, i) => {
      const sel: (string | number)[] = [i + 1, namaGuru(g)];
      for (let d = 1; d <= hariBulan; d++) {
        const c = rekap.find((r) => r.guru_id === g.id && r.tanggal === `${bulan}-${pad(d)}`);
        if (!c) sel.push(adaLibur(`${bulan}-${pad(d)}`) ? "L" : "");
        else if (c.jam_hadir || c.jam_pulang) sel.push([hm(c.jam_hadir), hm(c.jam_pulang)].filter(Boolean).join("\n"));
        else sel.push(c.status || "");
      }
      return sel;
    });
    const ws = XLSX.utils.aoa_to_sheet([kepala, ...isi]);
    const ringkasSheet = XLSX.utils.aoa_to_sheet([
      ["No", "Nama", "Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa", "Belum dicatat", "Total jam kerja", "Rata-rata hadir", "Rata-rata pulang", "% Hadir"],
      ...rekapGuru.map((r, i) => [i + 1, namaGuru(r.guru), r.hadir, r.terlambat, r.izin, r.sakit, r.dinas, r.alpa, r.belum, r.totalJam, r.rataHadir, r.rataPulang, r.persen]),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, BULAN[m - 1].toUpperCase().slice(0, 10));
    XLSX.utils.book_append_sheet(wb, ringkasSheet, "Rekap");
    XLSX.writeFile(wb, `absen_finger_${bulan}.xlsx`);
    setMsg("Rekap Excel sudah diunduh.");
  };

  const cetakRekap = () => {
    const [y, m] = bulan.split("-").map(Number);
    const baris = rekapGuru
      .map(
        (r, i) =>
          `<tr><td>${i + 1}</td><td>${namaGuru(r.guru)}</td><td>${r.hadir}</td><td>${r.terlambat}</td><td>${r.izin}</td><td>${r.sakit}</td><td>${r.dinas}</td><td>${r.alpa}</td><td>${r.belum}</td><td>${r.totalJam}</td><td>${r.rataHadir}</td><td>${r.rataPulang}</td><td>${r.persen}%</td></tr>`,
      )
      .join("");
    const w = window.open("", "_blank", "width=1100,height=700");
    if (!w) return;
    w.document.write(
      `<!doctype html><html><head><title>Rekap Absen Finger ${BULAN[m - 1]} ${y}</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#000}h1{font-size:18px;margin:0 0 4px}p{font-size:13px;color:#444;margin:0 0 16px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #999;padding:5px 6px;text-align:center}td:nth-child(2){text-align:left}th{background:#eee}</style></head><body><h1>Rekap Absen Finger — ${BULAN[m - 1]} ${y}</h1><p>MTs Al Qodiri 1 Jember &middot; Jam hadir &amp; jam pulang per guru</p><table><thead><tr><th>No</th><th>Nama</th><th>Hadir</th><th>Terlambat</th><th>Izin</th><th>Sakit</th><th>Dinas</th><th>Alpa</th><th>Belum</th><th>Total jam</th><th>Rata-rata hadir</th><th>Rata-rata pulang</th><th>% Hadir</th></tr></thead><tbody>${baris}</tbody></table><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`,
    );
    w.document.close();
  };

  /* ---------- Isi absen satu bulan sekaligus ---------- */
  const isiSebulan = async () => {
    const bln = bulan;
    setIsiBusy(true);
    try {
      await muatPengBulanan(bln);
      const awal = `${bln}-01`;
      const akhir = `${bln}-${pad(hariDalamBulan(bln))}`;
      const sudah = await ambilSemua(() => db.from("absen_finger").select("guru_id,tanggal").gte("tanggal", awal).lte("tanggal", akhir));
      const tercatat = new Set((sudah as { guru_id: string; tanggal: string }[]).map((r) => `${r.guru_id}|${r.tanggal}`));
      const hariIni = iso(new Date());
      const rows: Record<string, unknown>[] = [];
      let hariKerja = 0;
      for (let d = 1; d <= hariDalamBulan(bln); d++) {
        const tgl = `${bln}-${pad(d)}`;
        if (tgl > hariIni || adaLibur(tgl)) continue;
        hariKerja++;
        for (const g of guru) {
          const p = pengUntuk(g, bln);
          if (!p.aktif || tercatat.has(`${g.id}|${tgl}`)) continue;
          // jam hadir sedikit lebih awal dari jam masuk, jam pulang sedikit lebih lama: tidak ada yang terlambat
          const hadir = menitKeJam(keMenit(p.jamMasuk)! - acak(0, 10));
          const pulang = menitKeJam(keMenit(p.jamPulang)! + acak(0, 20));
          rows.push({
            guru_id: g.id,
            tanggal: tgl,
            jam_hadir: hadir,
            jam_pulang: pulang,
            status: statusOtomatis(p.jamMasuk, p.wajibPagi, hadir, pulang) || "Hadir",
            keterangan: null,
          });
        }
      }
      if (!rows.length) {
        setMsg(`Tidak ada catatan baru yang perlu diisi untuk ${namaBulanDari(bln)}. Hari yang sudah tercatat, Minggu, dan libur dilewati.`);
        return;
      }
      if (!window.confirm(`Isi absen ${namaBulanDari(bln)} otomatis?\n\n${rows.length} catatan baru untuk ${hariKerja} hari kerja (sampai hari ini). Hari Minggu, hari libur, dan hari yang sudah tercatat tidak diubah.`)) return;
      let masuk = 0;
      for (let i = 0; i < rows.length; i += 200) {
        const potong = rows.slice(i, i + 200);
        const { error } = await db.from("absen_finger").upsert(potong, { onConflict: "guru_id,tanggal" });
        if (error) throw error;
        masuk += potong.length;
      }
      setMsg(`${masuk} catatan absen ${namaBulanDari(bln)} sudah diisi. Hari Minggu dan libur dilewati.`);
      await muatRekap(bln);
      if (tanggal.slice(0, 7) === bln) muatHarian(tanggal);
    } catch (e: any) {
      setMsg(e.message || "Gagal mengisi absen sebulan.");
    }
    setIsiBusy(false);
  };

  /* ---------- Reset absen satu bulan ---------- */
  const resetAbsenSebulan = async () => {
    const bln = bulan;
    const jumlah = rekap.length;
    if (!jumlah) {
      setMsg(`Belum ada catatan absen di ${namaBulanDari(bln)}.`);
      return;
    }
    if (!window.confirm(`Hapus ${jumlah} catatan absen ${namaBulanDari(bln)}?\n\nSemua jam hadir dan jam pulang di bulan ini akan dihapus, termasuk hasil isi otomatis, impor, dan input manual. Hari libur dan pengaturan guru tidak ikut terhapus.`)) return;
    setIsiBusy(true);
    try {
      const awal = `${bln}-01`;
      const akhir = `${bln}-${pad(hariDalamBulan(bln))}`;
      const { error } = await db.from("absen_finger").delete().gte("tanggal", awal).lte("tanggal", akhir);
      if (error) throw error;
      setMsg(`Absen ${namaBulanDari(bln)} sudah direset. Bisa diisi ulang dengan tombol Isi absen 1 bulan.`);
      await muatRekap(bln);
      if (tanggal.slice(0, 7) === bln) muatHarian(tanggal);
    } catch (e: any) {
      setMsg(e.message || "Gagal mereset absen.");
    }
    setIsiBusy(false);
  };

  /* ---------- Impor Excel format fingerprint lama ---------- */
  const imporExcel = async (file: File) => {
    setImpor(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      let masuk = 0;
      let dilewati = 0;
      const takCocok = new Set<string>();
      for (const namaSheet of wb.SheetNames) {
        const bulanNo = NAMA_BULAN[namaSheet.trim().toUpperCase()];
        if (!bulanNo) continue;
        const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[namaSheet], { header: 1, defval: "", raw: true });
        const periode = String(aoa[2]?.[2] || "");
        const tahun = (/(\d{4})\//.exec(periode)?.[1] as string) || String(new Date().getFullYear());
        const blnImpor = `${tahun}-${pad(bulanNo)}`;
        await muatPengBulanan(blnImpor);
        const rows: any[] = [];
        for (let r = 4; r + 1 < aoa.length; r += 3) {
          const nama = String(aoa[r]?.[10] || "").trim();
          if (!nama) continue;
          const n = norm(nama);
          const g = guru.find((x) => norm(x.nama_lengkap) === n) || guru.find((x) => norm(x.nama_lengkap).startsWith(n) || n.startsWith(norm(x.nama_lengkap))) || guru.find((x) => norm(x.nama_lengkap).includes(n) || n.includes(norm(x.nama_lengkap)));
          if (!g) {
            takCocok.add(nama);
            continue;
          }
          const p = pengUntuk(g, blnImpor);
          const barisData = aoa[r + 1] || [];
          for (let c = 0; c < 31; c++) {
            const sel = String(barisData[c] ?? "").trim();
            if (!sel) continue;
            const [h, pp] = sel.split(/\n|\s+/).filter(Boolean);
            const hadir = rapikanJam(h);
            const pulang = rapikanJam(pp);
            if (!hadir && !pulang) {
              dilewati++;
              continue;
            }
            rows.push({
              guru_id: g.id,
              tanggal: `${blnImpor}-${pad(c + 1)}`,
              jam_hadir: hadir || null,
              jam_pulang: pulang || null,
              status: statusOtomatis(p.jamMasuk, p.wajibPagi, hadir, pulang) || "Hadir",
              keterangan: null,
            });
          }
        }
        for (let i = 0; i < rows.length; i += 200) {
          const { error } = await db.from("absen_finger").upsert(rows.slice(i, i + 200), { onConflict: "guru_id,tanggal" });
          if (error) throw error;
          masuk += rows.slice(i, i + 200).length;
        }
      }
      setMsg(`Impor selesai: ${masuk} catatan masuk${dilewati ? `, ${dilewati} sel dilewati` : ""}${takCocok.size ? `. Nama tidak cocok dengan Data Guru: ${[...takCocok].join(", ")}` : "."}`);
      muatHarian(tanggal);
      if (tab === "rekap") muatRekap(bulan);
    } catch (e: any) {
      setMsg(e.message || "Gagal mengimpor file.");
    }
    setImpor(false);
  };

  /* ---------- Hari libur ---------- */
  const tambahLibur = async () => {
    if (!tglLiburBaru) {
      setMsg("Pilih tanggalnya dulu.");
      return;
    }
    const ket = ketLiburBaru.trim() || "Libur";
    try {
      const { error } = await db.from("absen_libur").upsert({ tanggal: tglLiburBaru, keterangan: ket }, { onConflict: "tanggal" });
      if (error) throw error;
      setLiburMap((m) => ({ ...m, [tglLiburBaru]: ket }));
      setMsg(`Libur ${tglPanjang(tglLiburBaru)} disimpan.`);
      setTglLiburBaru("");
      setKetLiburBaru("");
    } catch (e: any) {
      setMsg(e.message || "Gagal menyimpan hari libur.");
    }
  };

  const hapusLibur = async (tgl: string) => {
    try {
      const { error } = await db.from("absen_libur").delete().eq("tanggal", tgl);
      if (error) throw error;
      setLiburMap((m) => {
        const n = { ...m };
        delete n[tgl];
        return n;
      });
    } catch (e: any) {
      setMsg(e.message || "Gagal menghapus hari libur.");
    }
  };

  /* ---------- Pengaturan guru per bulan ---------- */
  const ubahPengDraft = (id: string, k: "jam_masuk" | "jam_pulang" | "wajib_pagi" | "aktif", v: string | boolean) => {
    setPengDraft((d) => {
      const g = guru.find((x) => x.id === id);
      const p = g ? pengUntuk(g, bulanPengaturan) : { jamMasuk: "07:00", jamPulang: "14:00", wajibPagi: true, aktif: true };
      const cur = d[id] ?? { jam_masuk: p.jamMasuk, jam_pulang: p.jamPulang, wajib_pagi: p.wajibPagi, aktif: p.aktif };
      return { ...d, [id]: { ...cur, [k]: v } };
    });
  };

  const simpanPengaturanBulanan = async (g: GuruFinger) => {
    const p = pengUntuk(g, bulanPengaturan);
    const d = pengDraft[g.id] ?? { jam_masuk: p.jamMasuk, jam_pulang: p.jamPulang, wajib_pagi: p.wajibPagi, aktif: p.aktif };
    setSimpanId(g.id);
    try {
      const payload = { guru_id: g.id, bulan: bulanPengaturan, jam_masuk: d.jam_masuk || null, jam_pulang: d.jam_pulang || null, wajib_pagi: d.wajib_pagi, aktif: d.aktif };
      const { data, error } = await db.from("absen_finger_pengaturan").upsert(payload, { onConflict: "guru_id,bulan" }).select().single();
      if (error) throw error;
      const map = { ...(pengCacheRef.current[bulanPengaturan] ?? {}), [g.id]: data as PengaturanBulanan };
      pengCacheRef.current[bulanPengaturan] = map;
      setPengCache((c) => ({ ...c, [bulanPengaturan]: map }));
      setPengDraft((dr) => {
        const n = { ...dr };
        delete n[g.id];
        return n;
      });
      setMsg(`Pengaturan ${namaGuru(g)} untuk ${namaBulanDari(bulanPengaturan)} tersimpan.`);
    } catch (e: any) {
      setMsg(/absen_finger_pengaturan|does not exist|relation/i.test(e.message || "") ? "Tabel absen_finger_pengaturan belum ada. Jalankan dulu supabase/absen_finger.sql terbaru di Supabase SQL Editor. (Detail: " + e.message + ")" : e.message || "Gagal menyimpan pengaturan.");
    }
    setSimpanId(null);
  };

  const resetPengaturanBulanan = async (g: GuruFinger) => {
    setSimpanId(g.id);
    try {
      const { error } = await db.from("absen_finger_pengaturan").delete().eq("guru_id", g.id).eq("bulan", bulanPengaturan);
      if (error) throw error;
      const map = { ...(pengCacheRef.current[bulanPengaturan] ?? {}) };
      delete map[g.id];
      pengCacheRef.current[bulanPengaturan] = map;
      setPengCache((c) => ({ ...c, [bulanPengaturan]: map }));
      setPengDraft((dr) => {
        const n = { ...dr };
        delete n[g.id];
        return n;
      });
      setMsg(`Pengaturan ${namaGuru(g)} untuk ${namaBulanDari(bulanPengaturan)} dihapus — kembali memakai jam standar.`);
    } catch (e: any) {
      setMsg(e.message || "Gagal mereset pengaturan.");
    }
    setSimpanId(null);
  };

  /* Acak jam bulan ini: tiap guru mendapat jam masuk acak 06:00–07:00
     dan jam pulang acak 13:00–14:00, langsung disimpan untuk bulan ini.
     Wajib pagi & aktif tidak diubah. */
  const acakJamBulanIni = async () => {
    if (!guru.length) return;
    if (!window.confirm(`Acak jam masuk (06:00–07:00) dan jam pulang (13:00–14:00) semua guru untuk ${namaBulanDari(bulanPengaturan)}? Pengaturan bulan ini akan diganti.`)) return;
    const acakMenit = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
    const rows = guru.map((g) => {
      const p = pengUntuk(g, bulanPengaturan);
      return {
        guru_id: g.id,
        bulan: bulanPengaturan,
        jam_masuk: menitKeJam(acakMenit(360, 420)),
        jam_pulang: menitKeJam(acakMenit(780, 840)),
        wajib_pagi: p.wajibPagi,
        aktif: p.aktif,
      };
    });
    try {
      const { error } = await db.from("absen_finger_pengaturan").upsert(rows, { onConflict: "guru_id,bulan" });
      if (error) throw error;
      const map = { ...(pengCacheRef.current[bulanPengaturan] ?? {}) };
      rows.forEach((r) => (map[r.guru_id] = r as PengaturanBulanan));
      pengCacheRef.current[bulanPengaturan] = map;
      setPengCache((c) => ({ ...c, [bulanPengaturan]: map }));
      setPengDraft({});
      setMsg(`Jam ${rows.length} guru untuk ${namaBulanDari(bulanPengaturan)} sudah diacak otomatis (masuk 06:00–07:00, pulang 13:00–14:00) dan tersimpan.`);
    } catch (e: any) {
      setMsg(/absen_finger_pengaturan|does not exist|relation/i.test(e.message || "") ? "Tabel absen_finger_pengaturan belum ada. Jalankan dulu supabase/absen_finger.sql terbaru di Supabase SQL Editor. (Detail: " + e.message + ")" : e.message || "Gagal mengacak jam.");
    }
  };

  const salinBulanLalu = async () => {
    const [y, m] = bulanPengaturan.split("-").map(Number);
    const lalu = new Date(y, m - 2, 1);
    const blnLalu = `${lalu.getFullYear()}-${pad(lalu.getMonth() + 1)}`;
    await muatPengBulanan(blnLalu);
    const sumber = pengCacheRef.current[blnLalu] ?? {};
    const sudah = pengCacheRef.current[bulanPengaturan] ?? {};
    const baru = Object.values(sumber)
      .filter((r) => !sudah[r.guru_id])
      .map((r) => ({ guru_id: r.guru_id, bulan: bulanPengaturan, jam_masuk: r.jam_masuk, jam_pulang: r.jam_pulang, wajib_pagi: r.wajib_pagi ?? true, aktif: r.aktif ?? true }));
    if (!baru.length) {
      setMsg(`Tidak ada yang bisa disalin dari ${namaBulanDari(blnLalu)} (bulan itu belum ada pengaturan, atau bulan ini sudah diatur semua).`);
      return;
    }
    try {
      const { error } = await db.from("absen_finger_pengaturan").upsert(baru, { onConflict: "guru_id,bulan" });
      if (error) throw error;
      const map = { ...sudah };
      baru.forEach((r) => (map[r.guru_id] = r as PengaturanBulanan));
      pengCacheRef.current[bulanPengaturan] = map;
      setPengCache((c) => ({ ...c, [bulanPengaturan]: map }));
      setMsg(`${baru.length} pengaturan disalin dari ${namaBulanDari(blnLalu)} ke ${namaBulanDari(bulanPengaturan)}. Silakan ubah yang berbeda.`);
    } catch (e: any) {
      setMsg(/absen_finger_pengaturan|does not exist|relation/i.test(e.message || "") ? "Tabel absen_finger_pengaturan belum ada. Jalankan dulu supabase/absen_finger.sql terbaru di Supabase SQL Editor. (Detail: " + e.message + ")" : e.message || "Gagal menyalin pengaturan.");
    }
  };

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>Absen Finger</h2>
          <p className="muted">Jam hadir dan jam pulang guru dari mesin fingerprint — semua guru masuk, atur jam kerja tiap guru per bulan di tab Pengaturan Guru.</p>
        </div>
        <label className="secondary" style={{ display: "inline-flex", gap: 8, alignItems: "center", cursor: impor ? "wait" : "pointer" }}>
          {impor ? "Mengimpor..." : "Impor Excel Finger"}
          <input type="file" accept=".xlsx,.xls,.csv" hidden disabled={impor} onChange={(e) => e.target.files?.[0] && imporExcel(e.target.files[0])} />
        </label>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <NavTabs
        tabs={[
          { key: "harian", label: "Absen harian" },
          { key: "rekap", label: "Rekap bulanan" },
          { key: "libur", label: "Hari libur" },
          { key: "pengaturan", label: "Pengaturan guru" },
        ]}
        value={tab}
        onChange={setTab}
        label="Bagian absen finger"
      />

      <div className="view" key={tab}>
        {tab === "harian" && (
          <div className="studentPanel">
            <div className="toolbar piketBar">
              <div className="dayNav">
                <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, -1))} aria-label="Hari sebelumnya">‹</button>
                <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Pilih tanggal" />
                <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, 1))} aria-label="Hari berikutnya">›</button>
              </div>
              <input type="search" placeholder="Cari nama guru..." value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari guru" style={{ maxWidth: 220 }} />
              <button className="secondary" onClick={hadirSemua} disabled={adaLibur(tanggal)}>Hadir semua</button>
              <button className="primary" onClick={simpanSemua}>Simpan semua</button>
            </div>
            <p className="pkTitle">{tglPanjang(tanggal)}</p>
            {adaLibur(tanggal) && (
              <p className="statusPill" style={{ marginBottom: 12 }}>Hari libur: {adaHariMinggu(tanggal) ? "Minggu" : liburMap[tanggal]}. Absen tidak perlu diisi.</p>
            )}
            <div className="pkSummary" aria-label="Ringkasan hari ini">
              {Object.entries(ringkas).map(([s, n]) => (
                <span className="sum" key={s}><b>{n}</b> {s === "Belum" ? "belum dicatat" : s.toLowerCase()}</span>
              ))}
            </div>
            {loading ? (
              <p className="muted">Memuat...</p>
            ) : guruTampil.length === 0 ? (
              <div className="emptyRow">Tidak ada guru yang cocok.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="studentTable">
                  <thead>
                    <tr><th>Nama guru</th><th>Jam hadir</th><th>Jam pulang</th><th>Status</th><th>Keterangan</th><th></th></tr>
                  </thead>
                  <tbody>
                    {guruTampil.map((g) => {
                      const d = draft[g.id] || drafAwal();
                      const p = pengUntuk(g, blnHarian);
                      const oto = statusOtomatis(p.jamMasuk, p.wajibPagi, d.jam_hadir, d.jam_pulang);
                      const status = d.status || oto;
                      return (
                        <tr key={g.id}>
                          <td>
                            <b>{namaGuru(g)}</b>
                            <div className="muted">{[g.mata_pelajaran, g.jabatan].filter(Boolean).join(" · ")}</div>
                            {!p.wajibPagi && <span className="statusPill">Tidak wajib pagi</span>}
                          </td>
                          <td><input type="time" value={d.jam_hadir} onChange={(e) => ubahDraft(g.id, "jam_hadir", e.target.value)} aria-label={`Jam hadir ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                          <td><input type="time" value={d.jam_pulang} onChange={(e) => ubahDraft(g.id, "jam_pulang", e.target.value)} aria-label={`Jam pulang ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                          <td>
                            <select value={d.status} onChange={(e) => ubahDraft(g.id, "status", e.target.value)} aria-label={`Status ${namaGuru(g)}`}>
                              <option value="">{oto ? `Otomatis: ${oto}` : "—"}</option>
                              {STATUS.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                            {status && <div><span className="statusPill">{status}</span></div>}
                          </td>
                          <td><input type="text" value={d.keterangan} onChange={(e) => ubahDraft(g.id, "keterangan", e.target.value)} placeholder="Catatan (opsional)" aria-label={`Keterangan ${namaGuru(g)}`} style={{ minWidth: 140 }} /></td>
                          <td>
                            <div className="rowActions">
                              <button className="secondary" onClick={() => isiStandar(g)} title="Isi jam hadir & pulang bulan ini untuk guru ini">Standar</button>
                              <button className="primary" disabled={simpanId === g.id} onClick={() => simpanBaris(g)}>{simpanId === g.id ? "..." : "Simpan"}</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted" style={{ marginTop: 12 }}>Tombol <b>Hadir semua</b> menandai semua guru yang belum tercatat hari ini sebagai Hadir, dengan jam hadir dan jam pulang bulan ini masing-masing guru (diatur di Pengaturan Guru — jadi jamnya berbeda-beda per guru dan bisa berbeda tiap bulan). Guru yang sudah tercatat atau sudah diisi dilewati. Tombol <b>Standar</b> di tiap baris mengisi jam bulan ini guru itu saja, tanpa menyimpan. Guru yang jam hadirnya melewati jam masuk bulan itu otomatis dihitung Terlambat — kecuali guru yang dimatikan “Wajib pagi”-nya. Kosongkan jam hadir &amp; jam pulang lalu Simpan untuk menghapus catatan hari itu.</p>
          </div>
        )}

        {tab === "rekap" && (
          <div className="studentPanel">
            <div className="toolbar piketBar">
              <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Pilih bulan" />
              <button className="primary" onClick={unduhRekapExcel}>Unduh Excel</button>
              <button className="secondary" onClick={cetakRekap}>Cetak rekap</button>
              <button className="primary" onClick={isiSebulan} disabled={isiBusy}>{isiBusy ? "Mengisi..." : "Isi absen 1 bulan"}</button>
              <button className="secondary" onClick={resetAbsenSebulan} disabled={isiBusy}>Reset absen bulan ini</button>
            </div>
            <p className="pkTitle">Rekap {BULAN[Number(bulan.slice(5, 7)) - 1]} {bulan.slice(0, 4)}</p>
            {rekapLoading ? (
              <p className="muted">Memuat...</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="studentTable rekapTable">
                  <thead>
                    <tr><th>Nama guru</th><th>Hadir</th><th>Terlambat</th><th>Izin</th><th>Sakit</th><th>Dinas</th><th>Alpa</th><th>Belum dicatat</th><th>Total jam kerja</th><th>Rata-rata hadir</th><th>Rata-rata pulang</th><th>% Hadir</th></tr>
                  </thead>
                  <tbody>
                    {rekapGuru.map((r) => (
                      <tr key={r.guru.id}>
                        <td><b>{namaGuru(r.guru)}</b><div className="muted">{r.guru.mata_pelajaran || ""}</div></td>
                        <td>{r.hadir}</td>
                        <td>{r.terlambat}</td>
                        <td>{r.izin}</td>
                        <td>{r.sakit}</td>
                        <td>{r.dinas}</td>
                        <td>{r.alpa}</td>
                        <td>{r.belum}</td>
                        <td>{r.totalJam} jam</td>
                        <td>{r.rataHadir}</td>
                        <td>{r.rataPulang}</td>
                        <td>{r.persen}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted" style={{ marginTop: 12 }}>Unduh Excel menghasilkan 2 lembar: lembar tanggal 1–31 dengan format yang sama seperti file fingerprint lama (sel berisi “jam hadir / jam pulang”), dan lembar Rekap berisi ringkasan di atas. Cetak rekap membuka halaman siap cetak.</p>
          </div>
        )}

        {tab === "libur" && (
          <div className="studentPanel">
            <div className="toolbar piketBar">
              <input type="month" value={bulanLibur} onChange={(e) => e.target.value && setBulanLibur(e.target.value)} aria-label="Pilih bulan libur" />
            </div>
            <p className="muted">Hari <b>Minggu</b> otomatis libur dan tidak perlu diisi. Tambahkan tanggal libur lain di sini (libur nasional atau libur madrasah). Hari libur tidak dihitung sebagai belum dicatat dan dilewati saat mengisi absen satu bulan.</p>
            <div className="toolbar piketBar" style={{ marginTop: 12 }}>
              <input type="date" value={tglLiburBaru} onChange={(e) => setTglLiburBaru(e.target.value)} aria-label="Tanggal libur" />
              <input type="text" value={ketLiburBaru} onChange={(e) => setKetLiburBaru(e.target.value)} placeholder="Keterangan, mis. Libur Maulid" aria-label="Keterangan libur" style={{ minWidth: 220 }} />
              <button className="primary" onClick={tambahLibur}>Tambah libur</button>
            </div>
            <p className="pkTitle">Libur {namaBulanDari(bulanLibur)}</p>
            {(() => {
              const daftar = Object.entries(liburMap).filter(([t]) => t.startsWith(bulanLibur)).sort(([a], [b]) => a.localeCompare(b));
              const jumlahMinggu = Array.from({ length: hariDalamBulan(bulanLibur) }, (_, i) => `${bulanLibur}-${pad(i + 1)}`).filter((t) => adaHariMinggu(t)).length;
              return (
                <>
                  <p className="muted">{jumlahMinggu} hari Minggu di bulan ini (otomatis libur).</p>
                  {daftar.length === 0 ? (
                    <div className="emptyRow">Belum ada tanggal libur tambahan untuk bulan ini.</div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table className="studentTable">
                        <thead>
                          <tr><th>Tanggal</th><th>Keterangan</th><th></th></tr>
                        </thead>
                        <tbody>
                          {daftar.map(([t, k]) => (
                            <tr key={t}>
                              <td>{tglPanjang(t)}</td>
                              <td>{k}</td>
                              <td><button className="secondary" onClick={() => hapusLibur(t)}>Hapus</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {tab === "pengaturan" && (
          <div className="studentPanel">
            <div className="toolbar piketBar">
              <input type="month" value={bulanPengaturan} onChange={(e) => { if (e.target.value) { setBulanPengaturan(e.target.value); setPengDraft({}); } }} aria-label="Pilih bulan pengaturan" />
              <button className="secondary" onClick={salinBulanLalu}>Salin dari bulan lalu</button>
              <button className="secondary" onClick={acakJamBulanIni}>Acak jam bulan ini</button>
            </div>
            <p className="muted">Pengaturan jam <b>per bulan</b> — pilih dulu bulannya di atas, lalu atur tiap guru. Semua guru otomatis masuk absen finger. Atur di sini: <b>Jam masuk</b> &amp; <b>Jam pulang</b> bulan itu, matikan <b>Wajib pagi</b> untuk guru yang memang tidak mengajar pagi (tidak dihitung terlambat), dan matikan <b>Aktif</b> untuk guru yang tidak perlu dicatat bulan itu. Guru yang bulan ini belum diatur memakai <b>jam standar</b> (07:00 / 14:00, atau jam standar yang sudah disetel). Tombol <b>Salin dari bulan lalu</b> menyalin pengaturan bulan sebelumnya ke bulan ini — tinggal ubah yang berbeda saja. Tombol <b>Acak jam bulan ini</b> mengisi otomatis jam masuk acak 06:00–07:00 dan jam pulang acak 13:00–14:00 untuk semua guru bulan ini dan langsung menyimpan. Tombol <b>Reset</b> menghapus pengaturan bulan ini dan mengembalikan guru ke jam standar.</p>
            <input type="search" placeholder="Cari nama guru..." value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari guru" style={{ maxWidth: 260, marginBottom: 12 }} />
            {loading ? (
              <p className="muted">Memuat...</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="studentTable">
                  <thead>
                    <tr><th>Nama guru</th><th>Jam masuk</th><th>Jam pulang</th><th>Wajib pagi</th><th>Aktif bulan ini</th><th></th></tr>
                  </thead>
                  <tbody>
                    {guru.filter((g) => !norm(cari) || norm(namaGuru(g)).includes(norm(cari))).map((g) => {
                      const p = pengUntuk(g, bulanPengaturan);
                      const d = pengDraft[g.id] ?? { jam_masuk: p.jamMasuk, jam_pulang: p.jamPulang, wajib_pagi: p.wajibPagi, aktif: p.aktif };
                      const adaBulanan = !!pengCacheRef.current[bulanPengaturan]?.[g.id];
                      return (
                        <tr key={g.id}>
                          <td>
                            <b>{namaGuru(g)}</b>
                            <div className="muted">{[g.mata_pelajaran, g.jabatan].filter(Boolean).join(" · ")}</div>
                            {adaBulanan ? <span className="statusPill">Pengaturan {namaBulanDari(bulanPengaturan)}</span> : <span className="muted">Memakai jam standar</span>}
                          </td>
                          <td><input type="time" value={d.jam_masuk} onChange={(e) => ubahPengDraft(g.id, "jam_masuk", e.target.value)} aria-label={`Jam masuk ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                          <td><input type="time" value={d.jam_pulang} onChange={(e) => ubahPengDraft(g.id, "jam_pulang", e.target.value)} aria-label={`Jam pulang ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                          <td><input type="checkbox" checked={d.wajib_pagi} onChange={(e) => ubahPengDraft(g.id, "wajib_pagi", e.target.checked)} aria-label={`Wajib pagi ${namaGuru(g)}`} /></td>
                          <td><input type="checkbox" checked={d.aktif} onChange={(e) => ubahPengDraft(g.id, "aktif", e.target.checked)} aria-label={`Aktif ${namaGuru(g)}`} /></td>
                          <td>
                            <div className="rowActions">
                              <button className="primary" disabled={simpanId === g.id} onClick={() => simpanPengaturanBulanan(g)}>{simpanId === g.id ? "..." : "Simpan"}</button>
                              {adaBulanan && <button className="secondary" disabled={simpanId === g.id} onClick={() => resetPengaturanBulanan(g)}>Reset</button>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
