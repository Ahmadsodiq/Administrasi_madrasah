"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Pengingat, ambilDataPengingat, hitungPengingat, sudahDiberitahu, tandaiDiberitahu } from "../lib/pengingat";
import { apakahGangguanJaringan } from "../lib/offline";

// Aplikasi memeriksa ulang setiap 10 menit, saat kembali ke tab, dan saat internet tersambung lagi.
// Pengingat hanya muncul selama aplikasi terbuka; lihat catatan di balasan.
const SELANG_CEK = 10 * 60 * 1000;

export default function PengingatPiket() {
  const [daftar, setDaftar] = useState<Pengingat[]>([]);
  const [izin, setIzin] = useState<string>("tidak-didukung");

  const cek = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      const hasil = hitungPengingat(await ambilDataPengingat(supabase()));
      setDaftar(hasil);
      if ("Notification" in window && Notification.permission === "granted") {
        for (const p of hasil) {
          if (p.tingkat !== "penting" || sudahDiberitahu(p.id)) continue;
          try {
            new Notification(p.judul, { body: p.isi, tag: p.id });
          } catch {
            /* sebagian browser HP tidak mengizinkan notifikasi dari halaman; banner tetap tampil */
          }
          tandaiDiberitahu(p.id);
        }
      }
    } catch (e) {
      // gagal memeriksa tidak boleh mengganggu pemakaian aplikasi; coba lagi pada pemeriksaan berikutnya
      if (!apakahGangguanJaringan((e as Error)?.message)) console.warn("Pengingat piket:", e);
    }
  }, []);

  useEffect(() => {
    if ("Notification" in window) setIzin(Notification.permission);
    cek();
    const selang = window.setInterval(cek, SELANG_CEK);
    const saatTampil = () => {
      if (document.visibilityState === "visible") cek();
    };
    document.addEventListener("visibilitychange", saatTampil);
    window.addEventListener("online", cek);
    return () => {
      window.clearInterval(selang);
      document.removeEventListener("visibilitychange", saatTampil);
      window.removeEventListener("online", cek);
    };
  }, [cek]);

  async function mintaIzin() {
    if (!("Notification" in window)) return;
    const hasil = await Notification.requestPermission();
    setIzin(hasil);
    cek();
  }

  const adaIzinBelumDiminta = izin === "default";
  if (!daftar.length && !adaIzinBelumDiminta) return null;

  return (
    <section className="studentPanel" aria-label="Pengingat piket" style={{ marginBottom: 12 }}>
      {daftar.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {daftar.map((p) => (
            <div key={p.id} className="pkRow" role="status">
              <div className="pkTime">
                <b className={p.tingkat === "penting" ? "t-bad" : undefined}>{p.judul}</b>
                <span>{p.isi}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {adaIzinBelumDiminta && (
        <div className="actions" style={{ marginTop: daftar.length ? 8 : 0 }}>
          <Button variant="secondary" size="sm" onClick={mintaIzin}>
            <BellRing size={16} aria-hidden="true" />
            Aktifkan notifikasi browser
          </Button>
        </div>
      )}
    </section>
  );
}
