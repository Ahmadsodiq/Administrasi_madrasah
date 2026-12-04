"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { Button } from "../arc/button/button";
import { Dialog, DialogContent } from "../arc/dialog/dialog";
import { bukaCetak, esc } from "../../lib/cetak";
import { kepalaAktif } from "../../lib/kepala";
import { catat } from "../../lib/log";
import { antrianBaca, antrianHapus, antrianTambah, apakahGangguanJaringan, cacheBaca, cacheTulis, kirimAntrian } from "../../lib/offline";
import { BULAN, Guru, Hadir, Status, ambilSemua, db, hariDari, iso, namaGuru, pad } from "./shared";

/* ====================== DAFTAR HADIR PETUGAS PIKET ====================== */

const HARI_SEKOLAH = [1, 2, 3, 4, 5, 6];

export const HARI_PENDEK = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

// Tahun ajaran dari bulan: Juli ke atas = tahun ini / tahun depan.

export const tahunAjaran = (th: number, bl: number) => (bl >= 7 ? `${th}/${th + 1}` : `${th - 1}/${th}`);

// Perubahan yang belum terkirim ditampilkan di atas data server, supaya tetap terlihat walau halaman dibuka ulang.
function gabungAntrian(dasar: Record<string, any>, bulanIni: string): Record<string, any> {
  const out = { ...dasar };
  for (const q of antrianBaca()) if (q.tanggal.slice(0, 7) === bulanIni) out[q.tanggal] = { ...q.data, belumTerkirim: true };
  return out;
}

export function DaftarPetugas({ guru, setMsg }: { guru: Guru[]; setMsg: (m: string) => void }) {
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7));
  const [rec, setRec] = useState<Record<string, any>>({});
  const [def, setDef] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [buka, setBuka] = useState(false);
  const [ttdTgl, setTtdTgl] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [antrian, setAntrian] = useState(0);
  const [infoOffline, setInfoOffline] = useState("");
  const uid = useRef<string | null>(null);
  const sedangKirim = useRef(false);
  const reqBulan = useRef(0);

  const [th, bl] = bulan.split("-").map(Number);
  const judul = `${BULAN[bl - 1]} ${th}`;

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  const muatDefault = useCallback(() => {
    db.from("piket_default")
      .select("hari,guru_id")
      .then(({ data, error }) => {
        if (error) {
          if (apakahGangguanJaringan(error.message)) return setDef(cacheBaca<Record<number, string>>("piket-default", {}));
          return setMsg(/piket_default|does not exist/i.test(error.message) ? "Tabel piket belum ada. Jalankan supabase/piket_daftar.sql di Supabase SQL Editor." : error.message);
        }
        const m: Record<number, string> = {};
        (data ?? []).forEach((x: any) => x.guru_id && (m[x.hari] = x.guru_id));
        cacheTulis("piket-default", m);
        setDef(m);
      });
  }, [setMsg]);

  const muatBulan = useCallback(async () => {
    const id = ++reqBulan.current;
    setBusy(true);
    const awal = `${bulan}-01`;
    const akhir = iso(new Date(th, bl, 1));
    try {
      const d = await ambilSemua(() => db.from("piket_harian").select("*").gte("tanggal", awal).lt("tanggal", akhir).order("tanggal"));
      if (id !== reqBulan.current) return;
      const m: Record<string, any> = {};
      d.forEach((x: any) => (m[x.tanggal] = x));
      cacheTulis(`piket-harian-${bulan}`, m);
      setInfoOffline("");
      setRec(gabungAntrian(m, bulan));
    } catch (e: any) {
      if (id !== reqBulan.current) return;
      if (apakahGangguanJaringan(e?.message)) {
        setRec(gabungAntrian(cacheBaca<Record<string, any>>(`piket-harian-${bulan}`, {}), bulan));
        setInfoOffline("Internet tidak tersambung. Menampilkan data yang tersimpan di perangkat ini.");
      } else {
        setMsg(e?.message || "Gagal memuat daftar hadir.");
      }
    } finally {
      if (id === reqBulan.current) setBusy(false);
    }
  }, [bulan, th, bl, setMsg]);

  // Kirim antrian offline ke server. Dipanggil saat tersambung lagi, saat dibuka, dan lewat tombol.
  const kirim = useCallback(async () => {
    if (sedangKirim.current || !antrianBaca().length) return;
    sedangKirim.current = true;
    const hasil = await kirimAntrian(db);
    sedangKirim.current = false;
    setAntrian(hasil.sisa);
    if (hasil.pesanGagal) setMsg("Sebagian perubahan offline belum terkirim: " + hasil.pesanGagal);
    if (hasil.terkirim) muatBulan();
  }, [muatBulan, setMsg]);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => (uid.current = data.session?.user?.id ?? null));
  }, []);

  useEffect(() => {
    muatDefault();
  }, [muatDefault]);

  useEffect(() => {
    muatBulan();
  }, [muatBulan]);

  useEffect(() => {
    const aktif = () => {
      setOnline(true);
      kirim();
    };
    const mati = () => setOnline(false);
    setOnline(navigator.onLine);
    setAntrian(antrianBaca().length);
    window.addEventListener("online", aktif);
    window.addEventListener("offline", mati);
    if (navigator.onLine) kirim();
    return () => {
      window.removeEventListener("online", aktif);
      window.removeEventListener("offline", mati);
    };
  }, [kirim]);

  // semua hari sekolah (Senin-Sabtu) dalam bulan
  const hari = useMemo(() => {
    const out: string[] = [];
    const n = new Date(th, bl, 0).getDate();
    for (let d = 1; d <= n; d++) {
      const t = `${bulan}-${pad(d)}`;
      if (HARI_SEKOLAH.includes(hariDari(t))) out.push(t);
    }
    return out;
  }, [bulan, th, bl]);

  // petugas hari itu: yang tersimpan, atau default hari tersebut
  const petugasDari = (t: string) => rec[t]?.guru_id ?? def[hariDari(t)] ?? null;

  async function simpan(t: string, patch: Record<string, any>) {
    const lama = rec[t] ?? {};
    const payload = {
      tanggal: t,
      guru_id: lama.guru_id ?? petugasDari(t),
      status: lama.status ?? null,
      pengganti_id: lama.pengganti_id ?? null,
      keterangan: lama.keterangan ?? null,
      ttd_at: lama.ttd_at ?? null,
      ttd_oleh: lama.ttd_oleh ?? null,
      ttd_img: lama.ttd_img ?? null,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) return simpanOffline(t, payload);
    const { data, error } = await db.from("piket_harian").upsert(payload, { onConflict: "tanggal" }).select().single();
    if (error) {
      if (apakahGangguanJaringan(error.message)) return simpanOffline(t, payload);
      return setMsg("Gagal menyimpan: " + error.message);
    }
    // data ini sudah di server, jadi versi lama yang masih menunggu di antrian dibuang
    antrianHapus(t);
    setAntrian(antrianBaca().length);
    catat(
      "Piket",
      "Daftar hadir petugas",
      `${tglTampil(t)}: ${data.status ?? "belum diisi"}${data.pengganti_id ? `, pengganti ${namaOf(data.pengganti_id)}` : ""}${data.ttd_at ? ", TTD" : ""}`,
    );
    setRec((r) => ({ ...r, [t]: data }));
  }

  function simpanOffline(t: string, payload: Record<string, any>) {
    if (!antrianTambah(t, payload)) return setMsg("Penyimpanan di perangkat ini penuh. Hubungkan internet lalu coba lagi.");
    setRec((r) => ({ ...r, [t]: { ...payload, belumTerkirim: true } }));
    setAntrian(antrianBaca().length);
    setInfoOffline("Perubahan disimpan di perangkat ini dan akan dikirim otomatis saat internet tersambung.");
  }

  async function simpanDef(h: number, id: string) {
    const { error } = await db.from("piket_default").upsert({ hari: h, guru_id: id || null }, { onConflict: "hari" });
    if (error) return setMsg("Gagal menyimpan petugas default: " + error.message);
    setDef((d) => {
      const n = { ...d };
      if (id) n[h] = id;
      else delete n[h];
      return n;
    });
  }

  const namaOf = (id?: string | null) => (id ? namaGuru(guruMap.get(id)) : "-");
  // yang menandatangani: pengganti bila tidak hadir dan ada penggantinya, selain itu petugas asli
  const penandaOf = (t: string) => {
    const r = rec[t] ?? {};
    return r.status === "Tidak Hadir" && r.pengganti_id ? r.pengganti_id : petugasDari(t);
  };
  const jamTtd = (v?: string | null) => (v ? new Date(v).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "");
  const tglTampil = (t: string) => `${HARI_PENDEK[hariDari(t)]}, ${t.split("-")[2]} ${BULAN[bl - 1]} ${th}`;

  const hadir = hari.filter((t) => rec[t]?.status === "Hadir").length;
  const tidakHadir = hari.filter((t) => rec[t]?.status === "Tidak Hadir").length;
  const belum = hari.filter((t) => !rec[t]?.status).length;

  function cetak() {
    const k = kepalaAktif();
    const origin = typeof location !== "undefined" ? location.origin : "";
    const css = `@page{size:A4;margin:14mm}
.hdr{display:flex;align-items:center;justify-content:flex-start;gap:16px;margin-bottom:8px}
.hdr img{width:78px;height:auto;flex:none}
.hdr .t{text-align:left;font-weight:700;line-height:1.35;font-size:12pt;font-family:Arial,Helvetica,sans-serif}
table.dh{border-collapse:collapse;width:100%;font-size:9.5pt;margin-top:8px}
table.dh th,table.dh td{border:1px solid #000;padding:3px 5px;vertical-align:middle}
table.dh th{background:#fff;font-weight:700;text-align:center}
table.dh td.c{text-align:center}
table.dh td.sm{font-size:8pt}
table.dh tr{height:24px}
.ft{display:flex;justify-content:space-between;margin-top:26px;font-size:10pt;text-align:center;page-break-inside:avoid}
.ft div{width:32%}
.ft .gr{height:56px}
.ft b{text-decoration:underline}`;
    const baris = hari
      .map((t, i) => {
        const r = rec[t] ?? {};
        const asli = petugasDari(t);
        // kolom nama = petugas yang terjadwal; pengganti dicatat di keterangan
        const adaPengganti = r.status === "Tidak Hadir" && r.pengganti_id && r.pengganti_id !== asli;
        const ket = [adaPengganti ? `Diganti ${namaOf(r.pengganti_id)}` : "", r.keterangan ?? ""].filter(Boolean).join(" | ");
        const nama = namaOf(asli);
        return `<tr><td class="c">${i + 1}</td><td>${esc(tglTampil(t))}</td><td>${esc(nama)}</td><td class="c">${r.status === "Hadir" ? "✓" : ""}</td><td class="c">${r.status === "Tidak Hadir" ? "✓" : ""}</td><td class="sm">${esc(ket)}</td><td class="c sm">${r.ttd_img ? `<img src="${r.ttd_img}" style="height:30px;display:block;margin:0 auto"/>` : ""}${r.ttd_at ? esc(jamTtd(r.ttd_at)) : ""}</td></tr>`;
      })
      .join("");
    const body = `<div class="hdr"><img src="${origin}/logo.png" alt=""><div class="t">DAFTAR HADIR GURU PIKET<br/>BULAN ${esc(BULAN[bl - 1].toUpperCase())}<br/>TAHUN ${esc(tahunAjaran(th, bl))}</div></div>
<table class="dh"><thead><tr><th>No</th><th>Hari, Tanggal</th><th>Nama Guru Piket</th><th>Hadir</th><th>Tidak Hadir</th><th>Keterangan</th><th>TTD</th></tr></thead><tbody>${baris}</tbody></table>
<div class="ft">
<div>Kepala<br/>MTs. "Unggulan" Al-Qodiri I Jember<div class="gr"></div><b>${esc(k.nama)}</b><br/>NIP. ${esc(k.nip)}</div>
<div>Sek. Pimpinan<div class="gr"></div><b>(...................................)</b></div>
<div>Koordinator Piket<div class="gr"></div><b>(...................................)</b></div>
</div>`;
    // Pada jendela cetak pilih "Simpan sebagai PDF" untuk mendapatkan file PDF.
    bukaCetak(`Daftar Hadir Guru Piket ${judul}`, body, css, false);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} aria-label="Bulan" />
        <div className="recess" />
        <Button variant="secondary" onClick={() => setBuka((b) => !b)} aria-expanded={buka}>
          Petugas default
        </Button>
        <Button variant="primary" onClick={cetak} disabled={!hari.length}>
          <Printer size={16} aria-hidden="true" />
          Cetak / PDF
        </Button>
      </div>

      {buka && (
        <div className="studentPanel" style={{ marginBottom: 12 }}>
          <p className="muted" style={{ margin: "0 0 8px" }}>Petugas default tiap hari. Berlaku untuk tanggal yang belum diisi.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {HARI_SEKOLAH.map((h) => (
              <label key={h} style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 200 }}>
                <span className="muted">{HARI_PENDEK[h]}</span>
                <select className="selectInset" value={def[h] ?? ""} onChange={(e) => simpanDef(h, e.target.value)}>
                  <option value="">(belum diatur)</option>
                  {guru.map((g) => (
                    <option key={g.id} value={g.id}>
                      {namaGuru(g)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}

      <p className="pkTitle">Daftar hadir guru piket, {judul}</p>
      <div className="pkSummary">
        <span className="sum t-ok"><b>{hadir}</b> hadir</span>
        <span className="sum t-bad"><b>{tidakHadir}</b> tidak hadir</span>
        <span className="sum"><b>{belum}</b> belum dicatat</span>
      </div>

      {(!online || antrian > 0) && (
        <div className="pkSummary" role="status">
          {!online && <span className="sum t-bad"><b>Offline</b>, perubahan disimpan di perangkat</span>}
          {antrian > 0 && <span className="sum"><b>{antrian}</b> perubahan belum terkirim</span>}
          {antrian > 0 && online && (
            <Button variant="secondary" size="sm" onClick={() => kirim()}>
              Kirim sekarang
            </Button>
          )}
        </div>
      )}
      {infoOffline && <p className="muted">{infoOffline}</p>}

      {busy ? (
        <p className="muted">Memuat...</p>
      ) : (
        <div className="pkList">
          {hari.map((t) => {
            const r = rec[t] ?? {};
            const asli = petugasDari(t);
            const sudahTtd = !!r.ttd_at;
            return (
              <div className="pkRow" key={t}>
                <div className="pkTime">
                  <b>{tglTampil(t)}</b>
                  <span>Petugas: {namaOf(asli)}</span>
                  {r.belumTerkirim && <span className="t-bad">Belum terkirim</span>}
                </div>
                <div className="pkStatus" role="group" aria-label="Status petugas">
                  {(["Hadir", "Tidak Hadir"] as const).map((s) => (
                    <button key={s} type="button" className={`pk ${s === "Hadir" ? "t-ok" : "t-bad"}` + (r.status === s ? " on" : "")} aria-pressed={r.status === s} onClick={() => simpan(t, { status: r.status === s ? null : s, ...(s === "Hadir" ? { pengganti_id: null } : {}) })}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="pkNote">
                  {r.status === "Tidak Hadir" && (
                    <select className="selectInset" aria-label="Pengganti" value={r.pengganti_id ?? ""} onChange={(e) => simpan(t, { pengganti_id: e.target.value || null })}>
                      <option value="">Pilih pengganti</option>
                      {guru
                        .filter((g) => g.id !== asli)
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {namaGuru(g)}
                          </option>
                        ))}
                    </select>
                  )}
                  <input key={t + ":" + (r.keterangan ?? "")} defaultValue={r.keterangan ?? ""} placeholder="Keterangan (opsional)" aria-label="Keterangan" onBlur={(e) => e.target.value !== (r.keterangan ?? "") && simpan(t, { keterangan: e.target.value || null })} />
                  {sudahTtd && r.ttd_img && <img src={r.ttd_img} alt={`Tanda tangan ${namaOf(penandaOf(t))}`} style={{ height: 36, background: "#fff", borderRadius: 4 }} />}
                  <Button variant={sudahTtd ? "secondary" : "primary"} size="sm" onClick={() => (sudahTtd ? simpan(t, { ttd_at: null, ttd_oleh: null, ttd_img: null }) : setTtdTgl(t))}>
                    {sudahTtd ? `Hapus TTD (${jamTtd(r.ttd_at)})` : "Tanda tangan"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Dialog open={!!ttdTgl} onOpenChange={(o) => !o && setTtdTgl(null)}>
        <DialogContent title="Tanda tangan petugas piket" description={ttdTgl ? `${tglTampil(ttdTgl)} | ${namaOf(penandaOf(ttdTgl))}` : ""} style={{ width: "min(calc(100vw - 32px), 560px)" }}>
          {ttdTgl && (
            <PadTtd
              onBatal={() => setTtdTgl(null)}
              onSimpan={(img) => {
                const t = ttdTgl;
                setTtdTgl(null);
                simpan(t, { ttd_at: new Date().toISOString(), ttd_oleh: uid.current, ttd_img: img });
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <p className="muted" style={{ marginTop: 8 }}>
        Jika petugas tidak hadir, pilih "Tidak Hadir" lalu pilih pengganti. Tombol TTD dipakai petugas (atau penggantinya) untuk menandai sudah hadir dan menandatangani. Untuk PDF, pilih "Simpan sebagai PDF" di jendela cetak.
      </p>
    </div>
  );
}

// Kanvas tanda tangan: digambar dengan jari (layar sentuh) atau mouse.

export function PadTtd({ onSimpan, onBatal }: { onSimpan: (img: string) => void; onBatal: () => void }) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const menggambar = useRef(false);
  const [ada, setAda] = useState(false);

  const posisi = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = kanvas.current!;
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };

  function mulai(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = kanvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.setPointerCapture(e.pointerId);
    menggambar.current = true;
    const { x, y } = posisi(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    setAda(true);
  }

  function gambar(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!menggambar.current) return;
    const ctx = kanvas.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = posisi(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function selesai() {
    menggambar.current = false;
  }

  function hapus() {
    const c = kanvas.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setAda(false);
  }

  return (
    <div className="formStack">
      <canvas
        ref={kanvas}
        width={800}
        height={320}
        aria-label="Area tanda tangan"
        onPointerDown={mulai}
        onPointerMove={gambar}
        onPointerUp={selesai}
        onPointerLeave={selesai}
        onPointerCancel={selesai}
        style={{ width: "100%", height: "auto", aspectRatio: "800 / 320", background: "#fff", border: "1px dashed var(--border, #999)", borderRadius: 8, touchAction: "none", cursor: "crosshair" }}
      />
      <p className="muted" style={{ margin: 0 }}>Tanda tangan dengan jari atau mouse di dalam kotak.</p>
      <div className="actions">
        <Button variant="secondary" onClick={hapus} disabled={!ada}>
          Ulangi
        </Button>
        <Button variant="secondary" onClick={onBatal}>
          Batal
        </Button>
        <Button variant="primary" disabled={!ada} onClick={() => onSimpan(kanvas.current!.toDataURL("image/png"))}>
          Simpan tanda tangan
        </Button>
      </div>
    </div>
  );
}
