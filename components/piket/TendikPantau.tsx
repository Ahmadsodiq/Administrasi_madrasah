"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "../arc/button/button";
import { catat } from "../../lib/log";
import { STATUS, Status, db, iso, namaGuru, tglPanjang } from "./shared";

/* ====================== KEHADIRAN TENDIK (HARIAN) ====================== */

export type Tendik = {
  id: string;
  nama_lengkap: string;
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
  jabatan?: string | null;
};

export type HadirTendik = {
  tanggal: string;
  gtk_id: string;
  status: Status;
  jam_datang: string | null;
  keterangan: string | null;
};

// Tendik = staf non-guru: jabatan terisi dan tidak diawali "Guru".
export const adalahTendik = (jabatan?: string | null) => {
  const t = (jabatan ?? "").trim().toLowerCase();
  return t !== "" && !t.startsWith("guru");
};

export async function muatTendik(tanggal: string): Promise<{ tendik: Tendik[]; rec: Record<string, HadirTendik>; error?: string }> {
  const [g, h] = await Promise.all([
    db.from("gtk").select("id,nama_lengkap,gelar_depan,gelar_belakang,jabatan").order("nama_lengkap"),
    db.from("kehadiran_tendik").select("*").eq("tanggal", tanggal),
  ]);
  const error = g.error?.message ?? h.error?.message;
  const tendik = ((g.data ?? []) as Tendik[]).filter((t) => adalahTendik(t.jabatan));
  const rec: Record<string, HadirTendik> = {};
  ((h.data ?? []) as HadirTendik[]).forEach((r) => {
    rec[r.gtk_id] = r;
  });
  return { tendik, rec, error };
}

type Draf = { status: Status | ""; jam: string; ket: string };

export function TendikPantau({ setMsg }: { setMsg: (m: string) => void }) {
  const [tanggal, setTanggal] = useState(iso(new Date()));
  const [tendik, setTendik] = useState<Tendik[]>([]);
  const [draf, setDraf] = useState<Record<string, Draf>>({});
  const [sedangSimpan, setSedangSimpan] = useState(false);

  useEffect(() => {
    let batal = false;
    muatTendik(tanggal).then(({ tendik, rec, error }) => {
      if (batal) return;
      if (error) return setMsg(error);
      setTendik(tendik);
      const d: Record<string, Draf> = {};
      tendik.forEach((t) => {
        const r = rec[t.id];
        d[t.id] = { status: r?.status ?? "", jam: r?.jam_datang?.slice(0, 5) ?? "", ket: r?.keterangan ?? "" };
      });
      setDraf(d);
    });
    return () => {
      batal = true;
    };
  }, [tanggal, setMsg]);

  const ubah = (id: string, p: Partial<Draf>) => setDraf((d) => ({ ...d, [id]: { ...d[id], ...p } }));

  async function simpanSemua() {
    const baris = tendik
      .filter((t) => draf[t.id]?.status)
      .map((t) => {
        const d = draf[t.id];
        return {
          tanggal,
          gtk_id: t.id,
          status: d.status,
          jam_datang: d.status === "Terlambat" && d.jam ? d.jam : null,
          keterangan: d.ket.trim() || null,
          updated_at: new Date().toISOString(),
        };
      });
    if (baris.length === 0) return setMsg("Belum ada status kehadiran yang diisi.");
    setSedangSimpan(true);
    const { error } = await db.from("kehadiran_tendik").upsert(baris, { onConflict: "tanggal,gtk_id" });
    setSedangSimpan(false);
    if (error) return setMsg(error.message);
    catat("Piket", "Kehadiran tendik", `${tglPanjang(tanggal)}: ${baris.length} orang`);
    setMsg(`Tersimpan ${baris.length} data kehadiran tendik.`);
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <input type="date" value={tanggal} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal" />
        <p className="pkTitle" style={{ margin: 0 }}>{tglPanjang(tanggal)}</p>
      </div>

      {tendik.length === 0 ? (
        <div className="emptyRow">Belum ada tendik. Tendik adalah data GTK dengan jabatan selain "Guru".</div>
      ) : (
        <>
          <div style={{ display: "grid", gap: 8 }}>
            {tendik.map((t) => {
              const d = draf[t.id] ?? { status: "", jam: "", ket: "" };
              return (
                <div key={t.id} className="recess" style={{ display: "grid", gridTemplateColumns: "minmax(160px,1.4fr) 140px 110px minmax(120px,1fr)", gap: 8, alignItems: "center", padding: 10, borderRadius: 12 }}>
                  <div>
                    <strong>{namaGuru(t)}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>{t.jabatan}</div>
                  </div>
                  <select className="selectInset" value={d.status} onChange={(e) => ubah(t.id, { status: e.target.value as Status | "" })} aria-label={`Status ${t.nama_lengkap}`}>
                    <option value="">Belum diisi</option>
                    {STATUS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input type="time" value={d.jam} disabled={d.status !== "Terlambat"} onChange={(e) => ubah(t.id, { jam: e.target.value })} aria-label={`Jam datang ${t.nama_lengkap}`} />
                  <input className="selectInset" placeholder="Keterangan" value={d.ket} onChange={(e) => ubah(t.id, { ket: e.target.value })} aria-label={`Keterangan ${t.nama_lengkap}`} />
                </div>
              );
            })}
          </div>
          <div className="actions" style={{ marginTop: 12 }}>
            <Button variant="primary" onClick={simpanSemua} disabled={sedangSimpan}>
              <Save size={16} aria-hidden="true" />
              {sedangSimpan ? "Menyimpan..." : "Simpan kehadiran tendik"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
