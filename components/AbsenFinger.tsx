"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import NavTabs from "./NavTabs";
import Notice from "./Notice";
import { ambilSemua, BULAN, geser, hariDari, hm, iso, namaGuru, norm, pad, parse, tglPanjang } from "./piket/shared";

const db = supabase();

/* Absen Finger (mesin fingerprint) guru.
   Format mengikuti file rekap fingerprint lama: per guru, per tanggal,
   satu sel berisi "jam hadir" dan "jam pulang" (mis. "07:01\n16:18").
   Data tersimpan di tabel absen_finger; pengaturan per guru (jam masuk,
   jam pulang, wajib pagi, aktif) tersimpan di kolom finger_* tabel gtk. */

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

const NAMA_BULAN: Record<string, number> = {
  JANUARI: 1, FEBRUARI: 2, MARET: 3, APRIL: 4, MEI: 5, JUNI: 6,
  JULI: 7, AGUSTUS: 8, SEPTEMBER: 9, OKTOBER: 10, NOVEMBER: 11, DESEMBER: 12,
};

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
   jam hadir melewati jam masuk. Guru yang tidak mengajar pagi
   (wajib pagi dimatikan) tidak pernah dihitung terlambat. */
function statusOtomatis(g: GuruFinger, jamHadir: string, jamPulang: string): Status | "" {
  if (!jamHadir && !jamPulang) return "";
  if (jamHadir && wajibPagi(g) && keMenit(jamHadir)! > keMenit(jamMasuk(g))!) return "Terlambat";
  return "Hadir";
}

const drafAwal = (c?: Catatan): Draft => ({
  jam_hadir: hm(c?.jam_hadir) || "",
  jam_pulang: hm(c?.jam_pulang) || "",
  status: c?.status || "",
  keterangan: c?.keterangan || "",
});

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

  const muatGuru = useCallback(async () => {
    try {
      const g = await ambilSemua(() => db.from("gtk").select("*").order("nama_lengkap"));
      setGuru(g as GuruFinger[]);
    } catch (e: any) {
      setMsg(/finger|does not exist|column/i.test(e.message || "") ? "Kolom pengaturan finger belum ada. Jalankan dulu supabase/absen_finger.sql di Supabase SQL Editor." : e.message || "Gagal memuat data guru.");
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
    muatHarian(tanggal);
  }, [tanggal, muatHarian]);

  const guruAktif = useMemo(() => guru.filter(aktifFinger), [guru]);
  const guruTampil = useMemo(() => {
    const q = norm(cari);
    return guruAktif.filter((g) => !q || norm(namaGuru(g)).includes(q) || norm(g.mata_pelajaran).includes(q));
  }, [guruAktif, cari]);

  const ringkas = useMemo(() => {
    const r: Record<string, number> = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Dinas: 0, Alpa: 0, Belum: 0 };
    for (const g of guruAktif) {
      const c = catatan[g.id];
      const s = c?.status || statusOtomatis(g, hm(c?.jam_hadir) || "", hm(c?.jam_pulang) || "");
      if (s) r[s]++;
      else r.Belum++;
    }
    return r;
  }, [guruAktif, catatan]);

  const ubahDraft = (id: string, k: keyof Draft, v: string) =>
    setDraft((d) => ({ ...d, [id]: { ...(d[id] || drafAwal()), [k]: v } }));

  const simpanBaris = async (g: GuruFinger) => {
    const d = draft[g.id] || drafAwal();
    const hadir = rapikanJam(d.jam_hadir);
    const pulang = rapikanJam(d.jam_pulang);
    const manual = STATUS.includes(d.status as Status) ? (d.status as Status) : null;
    const status = manual || statusOtomatis(g, hadir, pulang) || null;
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

  /* Isi jam standar satu guru: jam hadir & jam pulang sesuai pengaturan
     guru itu (Pengaturan Guru), tanpa menyimpan. */
  const isiStandar = (g: GuruFinger) =>
    setDraft((d) => ({ ...d, [g.id]: { ...(d[g.id] || drafAwal()), jam_hadir: jamMasuk(g), jam_pulang: jamPulang(g) } }));

  /* Hadir semua: tiap guru yang belum tercatat hari ini diisi jam hadir
     dan jam pulangnya dengan jam standar masing-masing (dari Pengaturan
     Guru — jadi jamnya berbeda-beda per guru) lalu langsung disimpan.
     Baris yang sudah tercatat atau sudah diisi dilewati. */
  const hadirSemua = async () => {
    let diisi = 0;
    let dilewati = 0;
    for (const g of guruTampil) {
      const d = draft[g.id] || drafAwal();
      if (catatan[g.id] || d.jam_hadir || d.jam_pulang || d.status) {
        dilewati++;
        continue;
      }
      const payload = { guru_id: g.id, tanggal, jam_hadir: jamMasuk(g), jam_pulang: jamPulang(g), status: "Hadir" as Status, keterangan: null };
      const { data, error } = await db.from("absen_finger").upsert(payload, { onConflict: "guru_id,tanggal" }).select().single();
      if (error) {
        setMsg(error.message || "Gagal menyimpan hadir semua.");
        return;
      }
      setCatatan((m) => ({ ...m, [g.id]: data as Catatan }));
      setDraft((dr) => ({ ...dr, [g.id]: drafAwal(data as Catatan) }));
      diisi++;
    }
    setMsg(diisi ? `${diisi} guru ditandai hadir dengan jam standar masing-masing${dilewati ? ` (${dilewati} sudah tercatat, dilewati)` : ""}.` : "Semua guru sudah tercatat hari ini.");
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
    return guruAktif.map((g) => {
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
        belum: Math.max(0, batas - tercatat),
        totalJam: (totalMenit / 60).toFixed(1),
        rataHadir: nHadir ? menitKeJam(Math.round(menitHadir / nHadir)) : "-",
        rataPulang: nPulang ? menitKeJam(Math.round(menitPulang / nPulang)) : "-",
        persen: tercatat ? Math.round(((hadir + terlambat) / tercatat) * 100) : 0,
      };
    });
  }, [guruAktif, rekap, bulan]);

  const unduhRekapExcel = async () => {
    const XLSX = await import("xlsx");
    const [y, m] = bulan.split("-").map(Number);
    const hariBulan = new Date(y, m, 0).getDate();
    const kepala = ["No", "Nama", ...Array.from({ length: hariBulan }, (_, i) => i + 1)];
    const isi = guruAktif.map((g, i) => {
      const sel: (string | number)[] = [i + 1, namaGuru(g)];
      for (let d = 1; d <= hariBulan; d++) {
        const c = rekap.find((r) => r.guru_id === g.id && r.tanggal === `${bulan}-${pad(d)}`);
        if (!c) sel.push("");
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
          const barisData = aoa[r + 1] || [];
          for (let c = 0; c < 31; c++) {
            const sel = String(barisData[c] ?? "").trim();
            if (!sel) continue;
            const [h, p] = sel.split(/\n|\s+/).filter(Boolean);
            const hadir = rapikanJam(h);
            const pulang = rapikanJam(p);
            if (!hadir && !pulang) {
              dilewati++;
              continue;
            }
            rows.push({
              guru_id: g.id,
              tanggal: `${tahun}-${pad(bulanNo)}-${pad(c + 1)}`,
              jam_hadir: hadir || null,
              jam_pulang: pulang || null,
              status: statusOtomatis(g, hadir, pulang) || "Hadir",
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

  /* ---------- Pengaturan guru ---------- */
  const simpanPengaturan = async (g: GuruFinger, ubah: Partial<GuruFinger>) => {
    setSimpanId(g.id);
    try {
      const { error } = await db
        .from("gtk")
        .update({
          finger_jam_masuk: ubah.finger_jam_masuk ?? jamMasuk(g),
          finger_jam_pulang: ubah.finger_jam_pulang ?? jamPulang(g),
          finger_wajib_pagi: ubah.finger_wajib_pagi ?? wajibPagi(g),
          finger_aktif: ubah.finger_aktif ?? aktifFinger(g),
        })
        .eq("id", g.id);
      if (error) throw error;
      setGuru((gs) => gs.map((x) => (x.id === g.id ? { ...x, ...ubah } : x)));
      setMsg(`Pengaturan ${namaGuru(g)} tersimpan.`);
    } catch (e: any) {
      setMsg(/finger|column|does not exist/i.test(e.message || "") ? "Kolom pengaturan finger belum ada. Jalankan dulu supabase/absen_finger.sql di Supabase SQL Editor." : e.message || "Gagal menyimpan pengaturan.");
    }
    setSimpanId(null);
  };

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <h2>Absen Finger</h2>
          <p className="muted">Jam hadir dan jam pulang guru dari mesin fingerprint — semua guru masuk, atur jam kerja tiap guru di tab Pengaturan Guru.</p>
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
              <button className="secondary" onClick={hadirSemua}>Hadir semua</button>
              <button className="primary" onClick={simpanSemua}>Simpan semua</button>
            </div>
            <p className="pkTitle">{tglPanjang(tanggal)}</p>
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
                      const oto = statusOtomatis(g, d.jam_hadir, d.jam_pulang);
                      const status = d.status || oto;
                      return (
                        <tr key={g.id}>
                          <td>
                            <b>{namaGuru(g)}</b>
                            <div className="muted">{[g.mata_pelajaran, g.jabatan].filter(Boolean).join(" · ")}</div>
                            {!wajibPagi(g) && <span className="statusPill">Tidak wajib pagi</span>}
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
                              <button className="secondary" onClick={() => isiStandar(g)} title="Isi jam hadir & pulang standar guru ini">Standar</button>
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
            <p className="muted" style={{ marginTop: 12 }}>Tombol <b>Hadir semua</b> menandai semua guru yang belum tercatat hari ini sebagai Hadir, dengan jam hadir dan jam pulang standar masing-masing guru (diatur di Pengaturan Guru, standar 07:00 / 14:00 — jadi jamnya berbeda-beda per guru). Guru yang sudah tercatat atau sudah diisi dilewati. Tombol <b>Standar</b> di tiap baris mengisi jam standar guru itu saja, tanpa menyimpan. Guru yang jam hadirnya melewati jam masuk otomatis dihitung Terlambat — kecuali guru yang dimatikan “Wajib pagi”-nya. Kosongkan jam hadir &amp; jam pulang lalu Simpan untuk menghapus catatan hari itu.</p>
          </div>
        )}

        {tab === "rekap" && (
          <div className="studentPanel">
            <div className="toolbar piketBar">
              <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Pilih bulan" />
              <button className="primary" onClick={unduhRekapExcel}>Unduh Excel</button>
              <button className="secondary" onClick={cetakRekap}>Cetak rekap</button>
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

        {tab === "pengaturan" && (
          <div className="studentPanel">
            <p className="muted">Semua guru otomatis masuk absen finger. Atur di sini: <b>Jam masuk</b> &amp; <b>Jam pulang</b> patokan tiap guru, matikan <b>Wajib pagi</b> untuk guru yang memang tidak mengajar pagi (tidak dihitung terlambat), dan matikan <b>Aktif</b> untuk guru yang tidak perlu dicatat di absen finger.</p>
            <input type="search" placeholder="Cari nama guru..." value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari guru" style={{ maxWidth: 260, marginBottom: 12 }} />
            {loading ? (
              <p className="muted">Memuat...</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="studentTable">
                  <thead>
                    <tr><th>Nama guru</th><th>Jam masuk</th><th>Jam pulang</th><th>Wajib pagi</th><th>Aktif di absen finger</th><th></th></tr>
                  </thead>
                  <tbody>
                    {guru.filter((g) => !norm(cari) || norm(namaGuru(g)).includes(norm(cari))).map((g) => (
                      <tr key={g.id}>
                        <td><b>{namaGuru(g)}</b><div className="muted">{[g.mata_pelajaran, g.jabatan].filter(Boolean).join(" · ")}</div></td>
                        <td><input type="time" defaultValue={jamMasuk(g)} onChange={(e) => setGuru((gs) => gs.map((x) => (x.id === g.id ? { ...x, finger_jam_masuk: e.target.value } : x)))} aria-label={`Jam masuk ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                        <td><input type="time" defaultValue={jamPulang(g)} onChange={(e) => setGuru((gs) => gs.map((x) => (x.id === g.id ? { ...x, finger_jam_pulang: e.target.value } : x)))} aria-label={`Jam pulang ${namaGuru(g)}`} style={{ width: 110 }} /></td>
                        <td><input type="checkbox" checked={wajibPagi(g)} onChange={(e) => setGuru((gs) => gs.map((x) => (x.id === g.id ? { ...x, finger_wajib_pagi: e.target.checked } : x)))} aria-label={`Wajib pagi ${namaGuru(g)}`} /></td>
                        <td><input type="checkbox" checked={aktifFinger(g)} onChange={(e) => setGuru((gs) => gs.map((x) => (x.id === g.id ? { ...x, finger_aktif: e.target.checked } : x)))} aria-label={`Aktif ${namaGuru(g)}`} /></td>
                        <td><button className="primary" disabled={simpanId === g.id} onClick={() => simpanPengaturan(g, {})}>{simpanId === g.id ? "..." : "Simpan"}</button></td>
                      </tr>
                    ))}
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
