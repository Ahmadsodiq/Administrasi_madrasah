"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Pengingat, ambilDataPengingat, hitungPengingat, sudahDiberitahu, tandaiDiberitahu } from "../lib/pengingat";
import { apakahGangguanJaringan } from "../lib/offline";

// Aplikasi memeriksa ulang setiap 10 menit, saat kembali ke tab, dan saat internet tersambung lagi.
// Pengingat hanya muncul selama aplikasi terbuka.
const SELANG_CEK = 10 * 60 * 1000;

export default function PengingatPiket() {
  const [daftar, setDaftar] = useState<Pengingat[]>([]);
  const [ditutup, setDitutup] = useState<string[]>([]);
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
            /* sebagian browser HP tidak mengizinkan notifikasi dari halaman; kartu tetap tampil */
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

  const tampil = daftar.filter((p) => !ditutup.includes(p.id));
  const perluIzin = izin === "default" && daftar.length > 0;
  if (!tampil.length && !perluIzin) return null;

  return (
    <section
      aria-label="Pengingat piket"
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 60,
        width: "min(360px, calc(100vw - 32px))",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {tampil.map((p) => (
        <div key={p.id} className="studentPanel" role="status" style={{ margin: 0, padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b className={p.tingkat === "penting" ? "t-bad" : undefined} style={{ display: "block", fontSize: 14 }}>
              {p.judul}
            </b>
            <span className="muted" style={{ fontSize: 13 }}>
              {p.isi}
            </span>
          </div>
          <button type="button" onClick={() => setDitutup((d) => [...d, p.id])} aria-label="Tutup pengingat" title="Tutup" style={{ background: "none", border: 0, padding: 4, cursor: "pointer", color: "inherit" }}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      {perluIzin && (
        <div className="studentPanel" style={{ margin: 0, padding: "10px 14px" }}>
          <Button variant="secondary" size="sm" onClick={mintaIzin}>
            <BellRing size={16} aria-hidden="true" />
            Aktifkan notifikasi browser
          </Button>
        </div>
      )}
    </section>
  );
}
