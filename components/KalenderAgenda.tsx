"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Input } from "./arc/input/input";
import Notice from "./Notice";
import { profilSaya } from "../lib/log";

type Kegiatan = { id: string; created_at: string; nama_pelaku: string | null; role: string | null; modul: string; aksi: string; ringkasan: string | null };

const jamWib = (v: string) => new Date(v).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const ROLE_LABEL: Record<string, string> = { admin: "Admin", kepala_madrasah: "Kepala madrasah", tu: "TU", piket: "Piket", bk: "Guru BK", wali_kelas: "Wali kelas", guru: "Guru" };

const db = supabase();

type Agenda = { id: string; tanggal: string; jam: string | null; judul: string; keterangan: string | null };

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const HARI_PANJANG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (t?: string | null) => (t ? t.slice(0, 5) : "");
const tglPanjang = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return `${HARI_PANJANG[new Date(y, m - 1, d).getDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
};
const kosong = { id: "", jam: "", judul: "", keterangan: "" };

// Kalender agenda kegiatan madrasah. Klik tanggal untuk melihat, menambah, mengubah, atau menghapus agenda.
export default function KalenderAgenda() {
  const hariIni = iso(new Date());
  const [bulan, setBulan] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [pilih, setPilih] = useState(hariIni);
  const [data, setData] = useState<Agenda[]>([]);
  const [form, setForm] = useState(kosong);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [msg, setMsg] = useState("");
  const [bisaLihatLog, setBisaLihatLog] = useState(false);
  const [kegiatan, setKegiatan] = useState<Kegiatan[]>([]);
  const [logBusy, setLogBusy] = useState(false);

  useEffect(() => {
    profilSaya().then((p) => setBisaLihatLog(p?.role === "admin" || p?.role === "kepala_madrasah"));
  }, []);

  // log kegiatan pada tanggal yang dipilih (hanya admin dan kepala madrasah)
  useEffect(() => {
    if (!bisaLihatLog) return;
    let batal = false;
    setLogBusy(true);
    db
      .from("log_kegiatan")
      .select("id,created_at,nama_pelaku,role,modul,aksi,ringkasan")
      .eq("tanggal", pilih)
      .order("created_at")
      .then(({ data: d, error }) => {
        if (batal) return;
        setLogBusy(false);
        if (!error) setKegiatan((d ?? []) as Kegiatan[]);
        else setKegiatan([]);
      });
    return () => {
      batal = true;
    };
  }, [pilih, bisaLihatLog, reload]);

  const th = bulan.getFullYear();
  const bl = bulan.getMonth();
  const awal = iso(new Date(th, bl, 1));
  const akhir = iso(new Date(th, bl + 1, 1));

  useEffect(() => {
    let batal = false;
    db.from("agenda_madrasah")
      .select("id,tanggal,jam,judul,keterangan")
      .gte("tanggal", awal)
      .lt("tanggal", akhir)
      .order("tanggal")
      .order("jam")
      .then(({ data: d, error }) => {
        if (batal) return;
        if (error) {
          return setMsg(/agenda_madrasah|does not exist/i.test(error.message) ? "Tabel agenda belum ada. Jalankan supabase/agenda.sql di Supabase SQL Editor." : error.message);
        }
        setData((d ?? []) as Agenda[]);
      });
    return () => {
      batal = true;
    };
  }, [awal, akhir, reload]);

  const perTgl = useMemo(() => {
    const m: Record<string, Agenda[]> = {};
    data.forEach((a) => (m[a.tanggal] = [...(m[a.tanggal] ?? []), a]));
    return m;
  }, [data]);

  // sel kalender: kosong di awal minggu, lalu tiap tanggal
  const sel = useMemo(() => {
    const out: (string | null)[] = [];
    const lead = (new Date(th, bl, 1).getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) out.push(null);
    const n = new Date(th, bl + 1, 0).getDate();
    for (let d = 1; d <= n; d++) out.push(`${th}-${pad(bl + 1)}-${pad(d)}`);
    return out;
  }, [th, bl]);

  const agendaHari = perTgl[pilih] ?? [];

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!form.judul.trim()) return;
    setBusy(true);
    const payload = { tanggal: pilih, jam: form.jam || null, judul: form.judul.trim(), keterangan: form.keterangan.trim() || null };
    let error: any = null;
    if (form.id) {
      ({ error } = await db.from("agenda_madrasah").update(payload).eq("id", form.id));
    } else {
      const { data: u } = await db.auth.getUser();
      ({ error } = await db.from("agenda_madrasah").insert({ ...payload, dibuat_oleh: u.user?.id ?? null }));
    }
    setBusy(false);
    if (error) return setMsg("Gagal menyimpan: " + error.message);
    setForm(kosong);
    setReload((r) => r + 1);
  }

  async function hapus(id: string) {
    const { error } = await db.from("agenda_madrasah").delete().eq("id", id);
    if (error) return setMsg("Gagal menghapus: " + error.message);
    if (form.id === id) setForm(kosong);
    setReload((r) => r + 1);
  }

  function ubah(a: Agenda) {
    setForm({ id: a.id, jam: hm(a.jam), judul: a.judul, keterangan: a.keterangan ?? "" });
  }

  const geser = (n: number) => setBulan(new Date(th, bl + n, 1));

  return (
    <section className="panel" aria-label="Kalender agenda" style={{ marginBottom: 16 }}>
      <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <button className="iconBtn" onClick={() => geser(-1)} aria-label="Bulan sebelumnya">
          <ChevronLeft size={18} />
        </button>
        <b style={{ minWidth: 150, textAlign: "center" }}>
          {BULAN[bl]} {th}
        </b>
        <button className="iconBtn" onClick={() => geser(1)} aria-label="Bulan berikutnya">
          <ChevronRight size={18} />
        </button>
        <Button variant="secondary" size="sm" onClick={() => { setBulan(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setPilih(hariIni); }}>
          Hari ini
        </Button>
      </div>

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div role="grid" aria-label={`Kalender ${BULAN[bl]} ${th}`} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 5, marginTop: 8 }}>
        {HARI.map((h) => (
          <div key={h} className="muted" style={{ textAlign: "center", fontSize: 11, fontWeight: 600, minWidth: 0, overflow: "hidden", textOverflow: "clip", whiteSpace: "nowrap", letterSpacing: 0 }}>
            {h}
          </div>
        ))}
        {sel.map((t, i) =>
          t ? (
            <button
              key={t}
              type="button"
              onClick={() => { setPilih(t); setForm(kosong); }}
              aria-pressed={pilih === t}
              aria-label={`${tglPanjang(t)}${perTgl[t]?.length ? `, ${perTgl[t].length} agenda` : ""}`}
              style={{
                minHeight: 36,
                padding: "3px 5px",
                borderRadius: 6,
                textAlign: "left",
                cursor: "pointer",
                border: t === hariIni ? "2px solid var(--brand, #d4a017)" : "1px solid var(--border, #ccc)",
                background: pilih === t ? "var(--brand-glow, rgba(212,160,23,.18))" : "transparent",
                color: "inherit",
                overflow: "hidden",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: t === hariIni ? 700 : 500 }}>{Number(t.slice(8))}</span>
              {(perTgl[t]?.length ?? 0) > 0 && (
                <span style={{ display: "flex", gap: 2, marginTop: 2 }} aria-hidden="true">
                  {perTgl[t].slice(0, 3).map((a) => (
                    <i key={a.id} style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--brand, #d4a017)" }} />
                  ))}
                </span>
              )}
            </button>
          ) : (
            <div key={"k" + i} />
          ),
        )}
      </div>

      <div style={{ marginTop: 16, borderTop: "1px solid var(--border, #ddd)", paddingTop: 12 }}>
        <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>{tglPanjang(pilih)}</h3>

        {agendaHari.length === 0 ? (
          <p className="muted" style={{ margin: "0 0 10px" }}>Belum ada agenda pada tanggal ini.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", display: "grid", gap: 6 }}>
            {agendaHari.map((a) => (
              <li key={a.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border, #ddd)" }}>
                <div>
                  <b>{a.jam ? hm(a.jam) + "  " : ""}{a.judul}</b>
                  {a.keterangan && <div className="muted" style={{ fontSize: 13 }}>{a.keterangan}</div>}
                </div>
                <div style={{ display: "flex", gap: 4, flex: "none" }}>
                  <button className="editBtn" onClick={() => ubah(a)} aria-label={`Ubah agenda ${a.judul}`}>
                    <Pencil size={15} />
                  </button>
                  <button className="editBtn dangerBtn" onClick={() => hapus(a.id)} aria-label={`Hapus agenda ${a.judul}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {bisaLihatLog && (
          <div style={{ marginBottom: 14 }}>
            <h4 style={{ margin: "0 0 6px", fontSize: 14 }}>Kegiatan pada tanggal ini</h4>
            {logBusy ? (
              <p className="muted" style={{ margin: 0 }}>Memuat...</p>
            ) : kegiatan.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>Belum ada kegiatan tercatat.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
                {kegiatan.map((k) => (
                  <li key={k.id} style={{ fontSize: 13, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border, #ddd)" }}>
                    <span className="muted">{jamWib(k.created_at)}</span> <b>{k.nama_pelaku ?? "-"}</b>
                    {k.role ? <span className="muted"> ({ROLE_LABEL[k.role] ?? k.role})</span> : null}
                    {": "}
                    {k.aksi} <span className="muted">| {k.modul}</span>
                    {k.ringkasan && <div className="muted" style={{ marginTop: 2 }}>{k.ringkasan}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form onSubmit={simpan} className="formStack">
          <p className="muted" style={{ margin: 0 }}>{form.id ? "Ubah agenda" : "Tambah agenda baru"}</p>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 120px", gap: 8 }}>
            <Input label="Judul agenda" required value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })} />
            <Input label="Jam" type="time" value={form.jam} onChange={(e) => setForm({ ...form, jam: e.target.value })} />
          </div>
          <Input label="Keterangan (opsional)" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} />
          <div className="actions" style={{ marginTop: 0 }}>
            {form.id && (
              <Button variant="secondary" onClick={() => setForm(kosong)}>
                Batal
              </Button>
            )}
            <Button type="submit" variant="primary" loading={busy}>
              {form.id ? "Simpan perubahan" : "Tambah agenda"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
