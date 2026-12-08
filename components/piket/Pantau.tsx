"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCheck, X } from "lucide-react";
import { Button } from "../arc/button/button";
import { catat } from "../../lib/log";
import { Guru, HARI, Hadir, Jadwal, Kelas, STATUS, Status, db, geser, hariDari, hm, iso, namaGuru, sekarang, tglPanjang, tone } from "./shared";

// Jam ke digabung per dua: 1-2, 3-4, 5-6, 7-8, dst. Jam 0 berdiri sendiri.
export const blokJam = (jamKe: number | null | undefined) => (!jamKe ? 0 : jamKe % 2 === 1 ? jamKe : jamKe - 1);
export const teksBlok = (b: number) => (b === 0 ? "0" : `${b}-${b + 1}`);
export const labelBlok = (b: number) => `Jam ${teksBlok(b)}`;

/* ====================== PANTAU HARIAN ====================== */
export 

function Pantau({ guru, jadwal, kelas, loading, setMsg }: { guru: Guru[]; jadwal: Jadwal[]; kelas: Kelas[]; loading: boolean; setMsg: (m: string) => void }) {
  const hariIni = iso(new Date());
  const [tanggal, setTanggal] = useState(hariIni);
  const [rec, setRec] = useState<Record<string, Hadir>>({});
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<"semua" | "berlangsung" | "belum">("semua");
  const [blok, setBlok] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = useRef<string | null>(null);

  useEffect(() => {
    db.auth.getUser().then(({ data }) => (uid.current = data.user?.id ?? null));
  }, []);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  useEffect(() => {
    let batal = false;
    setBusy(true);
    db.from("kehadiran_guru")
      .select("*")
      .eq("tanggal", tanggal)
      .then(({ data, error }) => {
        if (batal) return;
        setBusy(false);
        if (error) return setMsg(error.message);
        const m: Record<string, Hadir> = {};
        (data ?? []).forEach((r: any) => r.jadwal_id && (m[r.jadwal_id] = r));
        setRec(m);
      });
    return () => {
      batal = true;
    };
  }, [tanggal, setMsg]);

  const baris = useMemo(
    () =>
      jadwal
        .filter((j) => j.aktif && j.hari === hariDari(tanggal))
        .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai) || (guruMap.get(a.guru_id)?.nama_lengkap ?? "").localeCompare(guruMap.get(b.guru_id)?.nama_lengkap ?? "")),
    [jadwal, tanggal, guruMap],
  );

  const berlangsung = (j: Jadwal) => tanggal === hariIni && hm(j.jam_mulai) <= sekarang() && sekarang() < hm(j.jam_selesai);

  const tampil = baris.filter((j) => {
    const g = guruMap.get(j.guru_id);
    const cocok = (namaGuru(g) + " " + j.mata_pelajaran + " " + (kelasMap.get(j.kelas_id ?? "") ?? "")).toLowerCase().includes(q.toLowerCase());
    if (!cocok) return false;
    if (blok !== null && blokJam(j.jam_ke) !== blok) return false;
    if (saring === "berlangsung") return berlangsung(j);
    if (saring === "belum") return !rec[j.id];
    return true;
  });

  const blokList = useMemo(() => Array.from(new Set(baris.map((j) => blokJam(j.jam_ke)))).sort((a, b) => a - b), [baris]);

  const hitung = (s: Status) => baris.filter((j) => rec[j.id]?.status === s).length;
  const belum = baris.filter((j) => !rec[j.id]).length;

  async function simpan(items: { j: Jadwal; status: Status; keterangan?: string | null; jam_datang?: string | null }[]) {
    if (!items.length) return;
    const payload = items.map(({ j, status, keterangan, jam_datang }) => {
      const lama = rec[j.id];
      return {
        tanggal,
        jadwal_id: j.id,
        guru_id: j.guru_id,
        status,
        jam_datang: status === "Terlambat" ? (jam_datang ?? lama?.jam_datang ?? sekarang()) : null,
        keterangan: keterangan !== undefined ? keterangan : (lama?.keterangan ?? null),
        dicatat_oleh: uid.current,
        updated_at: new Date().toISOString(),
      };
    });
    const { data, error } = await db.from("kehadiran_guru").upsert(payload, { onConflict: "tanggal,jadwal_id" }).select();
    if (error) return setMsg("Gagal menyimpan: " + error.message);
    catat(
      "Piket",
      "Catat kehadiran guru",
      `${tglPanjang(tanggal)}: ` + items.slice(0, 5).map((x) => `${namaGuru(guruMap.get(x.j.guru_id))} (${x.status})`).join("; ") + (items.length > 5 ? ` dan ${items.length - 5} lainnya` : ""),
    );
    setRec((r) => {
      const n = { ...r };
      (data ?? []).forEach((x: any) => x.jadwal_id && (n[x.jadwal_id] = x));
      return n;
    });
  }

  async function kosongkan(j: Jadwal) {
    const r = rec[j.id];
    if (!r) return;
    const { error } = await db.from("kehadiran_guru").delete().eq("id", r.id);
    if (error) return setMsg("Gagal mengosongkan: " + error.message);
    setRec((x) => {
      const n = { ...x };
      delete n[j.id];
      return n;
    });
  }

  const semuaHadir = () => simpan(baris.filter((j) => !rec[j.id]).map((j) => ({ j, status: "Hadir" as Status })));

  const keSemuaJamGuru = (j: Jadwal) => {
    const r = rec[j.id];
    if (!r) return;
    simpan(baris.filter((x) => x.guru_id === j.guru_id && x.id !== j.id).map((x) => ({ j: x, status: r.status, keterangan: r.keterangan })));
  };

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <div className="dayNav">
          <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, -1))} aria-label="Hari sebelumnya">
            <ChevronLeft size={18} />
          </button>
          <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
          <button className="iconBtn" onClick={() => setTanggal(geser(tanggal, 1))} aria-label="Hari berikutnya">
            <ChevronRight size={18} />
          </button>
          {tanggal !== hariIni && (
            <Button variant="secondary" size="sm" onClick={() => setTanggal(hariIni)}>
              Hari ini
            </Button>
          )}
        </div>
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru, mapel, atau kelas" aria-label="Cari" />
        </div>
        <Button variant="primary" onClick={semuaHadir} disabled={!belum}>
          <CheckCheck size={16} aria-hidden="true" />
          Tandai semua hadir
        </Button>
      </div>

      <p className="pkTitle">{tglPanjang(tanggal)}</p>

      <div className="pkSummary" aria-label="Ringkasan hari ini">
        <span className="sum"><b>{baris.length}</b> jam mengajar</span>
        {STATUS.map((s) => (
          <span className={"sum t-" + tone(s)} key={s}>
            <b>{hitung(s)}</b> {s.toLowerCase()}
          </span>
        ))}
        <span className="sum"><b>{belum}</b> belum dicatat</span>
      </div>

      <div className="rombelFilter" role="group" aria-label="Saring jam mengajar">
        {([["semua", "Semua jam"], ["berlangsung", "Sedang berlangsung"], ["belum", "Belum dicatat"]] as const).map(([k, l]) => (
          <button key={k} type="button" className={saring === k ? "rombel on" : "rombel"} aria-pressed={saring === k} onClick={() => setSaring(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="rombelFilter" role="group" aria-label="Saring blok jam">
        <button type="button" className={blok === null ? "rombel on" : "rombel"} aria-pressed={blok === null} onClick={() => setBlok(null)}>
          Semua blok
        </button>
        {blokList.map((b) => (
          <button key={b} type="button" className={blok === b ? "rombel on" : "rombel"} aria-pressed={blok === b} onClick={() => setBlok(b)}>
            {labelBlok(b)}
          </button>
        ))}
      </div>

      {loading || busy ? (
        <p className="muted">Memuat...</p>
      ) : baris.length === 0 ? (
        <div className="emptyRow">
          Tidak ada jadwal mengajar pada hari {HARI[hariDari(tanggal)]}. Atur di tab Jadwal pelajaran.
        </div>
      ) : tampil.length === 0 ? (
        <div className="emptyRow">Tidak ada jam yang cocok dengan saringan.</div>
      ) : (
        <div className="pkList">
          {tampil.map((j) => {
            const r = rec[j.id];
            const live = berlangsung(j);
            return (
              <div className={"pkRow" + (live ? " live" : "")} key={j.id}>
                <div className="pkTime">
                  <b>{j.jam_ke ? `Jam ${j.jam_ke}` : "Jam"}</b>
                  <span>
                    {hm(j.jam_mulai)} - {hm(j.jam_selesai)}
                  </span>
                  {live && <em>Berlangsung</em>}
                </div>
                <div className="pkInfo">
                  <b>{namaGuru(guruMap.get(j.guru_id))}</b>
                  <span>
                    {j.mata_pelajaran}
                    {j.kelas_id ? ` | Kelas ${kelasMap.get(j.kelas_id) ?? "-"}` : ""}
                  </span>
                </div>
                <div className="pkStatus" role="group" aria-label="Status kehadiran">
                  {STATUS.map((s) => (
                    <button key={s} type="button" className={`pk t-${tone(s)}` + (r?.status === s ? " on" : "")} aria-pressed={r?.status === s} onClick={() => simpan([{ j, status: s }])}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="pkNote">
                  {r?.status === "Terlambat" && (
                    <input type="time" aria-label="Jam datang" value={hm(r.jam_datang)} onChange={(e) => simpan([{ j, status: "Terlambat", jam_datang: e.target.value || null }])} />
                  )}
                  <input
                    key={r?.id + ":" + (r?.keterangan ?? "")}
                    disabled={!r}
                    defaultValue={r?.keterangan ?? ""}
                    placeholder={r ? "Keterangan (opsional)" : "Pilih status dulu"}
                    aria-label="Keterangan"
                    onBlur={(e) => r && e.target.value !== (r.keterangan ?? "") && simpan([{ j, status: r.status, keterangan: e.target.value || null }])}
                  />
                  {r && ["Izin", "Sakit", "Dinas", "Alpa"].includes(r.status) && baris.filter((x) => x.guru_id === j.guru_id).length > 1 && (
                    <button type="button" className="linkBtn" onClick={() => keSemuaJamGuru(j)}>
                      Terapkan ke semua jam guru ini
                    </button>
                  )}
                  {r && (
                    <button type="button" className="iconBtn" onClick={() => kosongkan(j)} aria-label="Kosongkan status" title="Kosongkan">
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
