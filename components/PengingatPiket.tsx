"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, ChevronDown, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { Button } from "./arc/button/button";
import { Pengingat, ambilDataPengingat, hitungPengingat, sudahDiberitahu, tandaiDiberitahu } from "../lib/pengingat";
import { apakahGangguanJaringan } from "../lib/offline";

// Aplikasi memeriksa ulang setiap 10 menit, saat kembali ke tab, dan saat internet tersambung lagi.
// Pengingat hanya muncul selama aplikasi terbuka.
const SELANG_CEK = 10 * 60 * 1000;

export default function PengingatPiket() {
  const [daftar, setDaftar] = useState<Pengingat[]>([]);
  // Tutup pengingat bersifat permanen di perangkat ini (id disimpan),
  // supaya kartu tidak muncul lagi dan menutupi isi di kunjungan berikutnya.
  const [ditutup, setDitutup] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("am-pengingat-ditutup") ?? "[]"); } catch { return []; }
  });
  const [izin, setIzin] = useState<string>("tidak-didukung");
  const [dilipat, setDilipat] = useState(false);
  const [izinDitutup, setIzinDitutup] = useState(() => {
    try { return localStorage.getItem("am-notif-ditutup") === "1"; } catch { return false; }
  });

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

  // Beri ruang bawah pada konten selama pengingat tampil, agar baris
  // terakhir tabel dan tombol aksinya tetap bisa dijangkau.
  const adaKartu = !dilipat && (tampil.length > 0 || (izin === "default" && daftar.length > 0 && !izinDitutup));
  useEffect(() => {
    document.documentElement.classList.toggle("adaPengingat", adaKartu);
    return () => document.documentElement.classList.remove("adaPengingat");
  }, [adaKartu]);

  function tutup(id: string) {
    setDitutup((d) => {
      const baru = [...d, id].slice(-100);
      try { localStorage.setItem("am-pengingat-ditutup", JSON.stringify(baru)); } catch {}
      return baru;
    });
  }
  const perluIzin = izin === "default" && daftar.length > 0 && !izinDitutup;
  if (!tampil.length && !perluIzin) return null;

  if (dilipat) {
    return (
      <button type="button" className="pengingatLipatan" onClick={() => setDilipat(false)} aria-label="Tampilkan pengingat">
        <BellRing size={16} aria-hidden="true" />
        {tampil.length + (perluIzin ? 1 : 0)} pengingat
      </button>
    );
  }

  return (
    <>
    {/* Spacer di urutan terakhir grid .content: memberi ruang scroll nyata
        setinggi tumpukan kartu, jadi baris terakhir tabel beserta status
        dan aksinya terlihat penuh di scroll paling bawah. */}
    <div aria-hidden="true" style={{ order: 999, height: 340 }} />
    <section
      aria-label="Pengingat piket"
      className="pengingatPiket"
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 60,
        width: "min(320px, calc(100vw - 32px))",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <button
        type="button"
        onClick={() => setDilipat(true)}
        aria-label="Lipat pengingat"
        title="Lipat pengingat"
        style={{
          alignSelf: "flex-end",
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          minHeight: 32,
          padding: "0 10px",
          border: "1px solid var(--border)",
          borderRadius: 999,
          background: "var(--surface)",
          color: "inherit",
          fontSize: 12,
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        <ChevronDown size={14} aria-hidden="true" /> Lipat
      </button>
      {tampil.map((p) => (
        <div key={p.id} className="studentPanel" role="status" style={{ margin: 0, padding: "10px 12px", display: "flex", gap: 8, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b className={p.tingkat === "penting" ? "t-bad" : undefined} style={{ display: "block", fontSize: 14 }}>
              {p.judul}
            </b>
            <span className="muted" style={{ fontSize: 13 }}>
              {p.isi}
            </span>
          </div>
          <button type="button" onClick={() => tutup(p.id)} aria-label="Tutup pengingat" title="Tutup" style={{ background: "none", border: 0, padding: 4, cursor: "pointer", color: "inherit" }}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      {perluIzin && (
        <div className="studentPanel" style={{ margin: 0, padding: "10px 14px", display: "flex", gap: 8, alignItems: "center" }}>
          <Button variant="secondary" size="sm" onClick={mintaIzin}>
            <BellRing size={16} aria-hidden="true" />
            Aktifkan notifikasi browser
          </Button>
          <button type="button" aria-label="Tutup tawaran notifikasi" title="Tutup"
            onClick={() => { setIzinDitutup(true); try { localStorage.setItem("am-notif-ditutup", "1"); } catch {} }}
            style={{ background: "none", border: 0, padding: 4, cursor: "pointer", color: "inherit", marginLeft: "auto" }}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <style>{`
@media (max-width:760px){
.pengingatPiket{bottom:calc(104px + env(safe-area-inset-bottom)) !important;right:12px !important;left:12px;width:auto !important}
}
`}</style>
    </section>
    </>
  );
}
