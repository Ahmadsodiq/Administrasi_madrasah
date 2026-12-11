"use client";

// Halaman buku tamu untuk pengunjung — tanpa login.
// Dibuka lewat tautan /tamu atau kode QR di meja piket.
// Kolom yang tampil mengikuti Pengaturan di menu Buku Tamu.

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Eraser, Send, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ALAMAT, LOGO_URL, NAMA_MADRASAH } from "../../lib/identitas";
import {
  ATUR_BUKU_TAMU_BAWAAN,
  type PengaturanBukuTamu,
} from "../../lib/bukuTamu";

const db = supabase();

const HARI_PANJANG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BLN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function PadTandaTangan({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const menggambar = useRef(false);
  const terakhir = useRef<{ x: number; y: number } | null>(null);
  const [ada, setAda] = useState(false);

  function posisi(e: React.PointerEvent) {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  }

  function mulai(e: React.PointerEvent) {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    menggambar.current = true;
    terakhir.current = posisi(e);
  }

  function gerak(e: React.PointerEvent) {
    if (!menggambar.current || !terakhir.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = posisi(e);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(terakhir.current.x, terakhir.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    terakhir.current = p;
    if (!ada) setAda(true);
  }

  function selesai() {
    if (!menggambar.current) return;
    menggambar.current = false;
    onChange(ref.current!.toDataURL("image/png"));
  }

  function bersihkan() {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setAda(false);
    onChange(null);
  }

  return (
    <div>
      <div style={{ position: "relative" }}>
        <canvas
          ref={ref}
          width={640}
          height={240}
          onPointerDown={mulai}
          onPointerMove={gerak}
          onPointerUp={selesai}
          onPointerCancel={selesai}
          style={{
            width: "100%",
            height: 160,
            display: "block",
            background: "#fff",
            border: "1px solid var(--border-strong, var(--border))",
            borderRadius: 16,
            touchAction: "none",
            cursor: "crosshair",
          }}
          aria-label="Area tanda tangan"
        />
        {!ada && (
          <span
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              color: "#9ca3af",
              pointerEvents: "none",
              fontSize: 15,
            }}
          >
            Tanda tangan di sini
          </span>
        )}
      </div>
      <button
        type="button"
        className="ghost"
        onClick={bersihkan}
        style={{ marginTop: 6, padding: "6px 10px" }}
      >
        <Eraser size={15} /> Hapus tanda tangan
      </button>
    </div>
  );
}

export default function HalamanTamu() {
  const [atur, setAtur] = useState<PengaturanBukuTamu | null>(null);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [tanggal, setTanggal] = useState("");
  const [terkirim, setTerkirim] = useState<{ nama: string; jam: string } | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [galat, setGalat] = useState("");

  const [nama, setNama] = useState("");
  const [instansi, setInstansi] = useState("");
  const [alamat, setAlamat] = useState("");
  const [telepon, setTelepon] = useState("");
  const [keperluan, setKeperluan] = useState("");
  const [keperluanLain, setKeperluanLain] = useState("");
  const [bertemu, setBertemu] = useState("");
  const [rombongan, setRombongan] = useState("1");
  const [catatan, setCatatan] = useState("");
  const [tandaTangan, setTandaTangan] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const fotoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const d = new Date();
    setTanggal(
      `${HARI_PANJANG[d.getDay()]}, ${d.getDate()} ${BLN_PANJANG[d.getMonth()]} ${d.getFullYear()}`
    );
    (async () => {
      const { data, error } = await db
        .from("buku_tamu_pengaturan")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) {
        setGagalMuat(true);
        return;
      }
      const hasil = { ...ATUR_BUKU_TAMU_BAWAAN, ...((data as PengaturanBukuTamu) ?? {}) };
      setAtur(hasil);
      const pilihan = hasil.daftar_keperluan
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (pilihan.length > 0) setKeperluan(pilihan[0]);
    })();
  }, []);

  async function pilihFoto(file: File) {
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("foto"));
        img.src = url;
      });
      const maks = 720;
      const skala = Math.min(1, maks / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * skala));
      c.height = Math.max(1, Math.round(img.height * skala));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      setFoto(c.toDataURL("image/jpeg", 0.72));
    } catch {
      setGalat("Foto tidak bisa dibaca. Coba foto lain, atau lewati saja.");
    }
  }

  function resetForm() {
    setNama("");
    setInstansi("");
    setAlamat("");
    setTelepon("");
    setKeperluanLain("");
    setBertemu("");
    setRombongan("1");
    setCatatan("");
    setTandaTangan(null);
    setFoto(null);
    setGalat("");
    setTerkirim(null);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (!atur) return;
    setGalat("");
    if (!nama.trim()) {
      setGalat("Nama wajib diisi.");
      return;
    }
    if (atur.kolom_telepon && telepon.trim() && !/^[0-9+\-\s]{8,20}$/.test(telepon.trim())) {
      setGalat("Nomor HP sepertinya belum benar. Periksa lagi, atau kosongkan saja.");
      return;
    }
    if (atur.kolom_tanda_tangan && !tandaTangan) {
      setGalat("Silakan tanda tangan dulu di kotak tanda tangan.");
      return;
    }
    const keperluanAkhir = /lainnya/i.test(keperluan)
      ? keperluanLain.trim()
        ? `Lainnya: ${keperluanLain.trim()}`
        : "Lainnya"
      : keperluan;

    setMengirim(true);
    const { error } = await db.from("buku_tamu").insert({
      nama: nama.trim(),
      instansi: atur.kolom_instansi ? instansi.trim() || null : null,
      alamat: atur.kolom_alamat ? alamat.trim() || null : null,
      telepon: atur.kolom_telepon ? telepon.trim() || null : null,
      keperluan: atur.kolom_keperluan ? keperluanAkhir || null : null,
      bertemu: atur.kolom_bertemu ? bertemu.trim() || null : null,
      rombongan: atur.kolom_rombongan
        ? Math.max(1, parseInt(rombongan, 10) || 1)
        : 1,
      catatan: atur.kolom_catatan ? catatan.trim() || null : null,
      tanda_tangan: atur.kolom_tanda_tangan ? tandaTangan : null,
      foto: atur.kolom_foto ? foto : null,
      sumber: "tamu",
    });
    setMengirim(false);
    if (error) {
      setGalat(
        "Data belum terkirim. Periksa koneksi internet Anda, lalu coba lagi. " +
          "Bila tetap gagal, silakan sampaikan ke petugas piket."
      );
      return;
    }
    const d = new Date();
    setTerkirim({
      nama: nama.trim(),
      jam: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
    });
    window.scrollTo({ top: 0 });
  }

  const pilihanKeperluan = (atur?.daftar_keperluan ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const gambarLatar = atur?.gambar_latar || null;
  const pola =
    "repeating-linear-gradient(45deg, rgba(255,255,255,.05) 0 1px, transparent 1px 26px)," +
    "repeating-linear-gradient(-45deg, rgba(255,255,255,.05) 0 1px, transparent 1px 26px)";
  const cahaya =
    "radial-gradient(440px 440px at 88% -6%, rgba(251,191,36,.38), transparent 62%)," +
    "radial-gradient(540px 540px at -12% 32%, rgba(45,212,191,.30), transparent 62%)," +
    "radial-gradient(400px 400px at 112% 88%, rgba(251,191,36,.24), transparent 62%)";

  return (
    <main style={{ position: "relative", minHeight: "100dvh", overflow: "hidden" }}>
      {/* Latar: foto madrasah bila diatur admin, selain itu gradasi hijau-emas */}
      <div aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
        {gambarLatar ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={gambarLatar}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(5,38,22,.58) 0%, rgba(5,38,22,.72) 55%, rgba(4,30,18,.86) 100%)",
              }}
            />
          </>
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(165deg, #052e1b 0%, #14532d 42%, #166534 68%, #0f766e 100%)",
            }}
          />
        )}
        <div style={{ position: "absolute", inset: 0, background: cahaya }} />
        <div style={{ position: "absolute", inset: 0, background: pola }} />
      </div>

      <div
        style={{
          position: "relative",
          maxWidth: 580,
          margin: "0 auto",
          padding: "38px 16px 36px",
        }}
      >
        <header style={{ textAlign: "center", color: "#fff" }}>
          <span
            style={{
              display: "inline-grid",
              placeItems: "center",
              width: 96,
              height: 96,
              borderRadius: 28,
              background: "rgba(255,255,255,.96)",
              boxShadow: "0 16px 40px rgba(0,0,0,.35)",
              padding: 10,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LOGO_URL}
              alt="Logo madrasah"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </span>
          <p
            style={{
              margin: "18px 0 6px",
              letterSpacing: ".22em",
              fontSize: 12,
              fontWeight: 800,
              color: "#fbbf24",
            }}
          >
            BUKU TAMU DIGITAL
          </p>
          <h1
            style={{
              margin: "0 0 8px",
              fontSize: 34,
              lineHeight: 1.15,
              textShadow: "0 2px 18px rgba(0,0,0,.35)",
            }}
          >
            {atur?.judul_sambutan ?? "Selamat Datang"}
          </h1>
          <p style={{ margin: 0, fontWeight: 700, letterSpacing: ".02em" }}>
            {NAMA_MADRASAH}
          </p>
          <p style={{ margin: "5px 0 0", fontSize: 14, color: "rgba(255,255,255,.78)" }}>
            {ALAMAT}
          </p>
          {tanggal && (
            <p style={{ margin: "6px 0 0", fontSize: 14, color: "rgba(255,255,255,.78)" }}>
              {tanggal}
            </p>
          )}
        </header>

        <section
          style={{
            marginTop: 28,
            background: "color-mix(in oklab, var(--surface) 97%, transparent)",
            border: "1px solid rgba(255,255,255,.4)",
            borderRadius: 28,
            padding: "26px 24px",
            boxShadow: "0 24px 60px rgba(0,0,0,.38)",
          }}
        >
          {!atur && !gagalMuat && (
            <p className="muted" style={{ textAlign: "center", margin: 0 }}>
              Memuat...
            </p>
          )}

          {(gagalMuat || (atur && !atur.aktif)) && (
            <div style={{ textAlign: "center", padding: "8px 0 2px" }}>
              <p style={{ fontWeight: 600, margin: "0 0 6px" }}>
                Buku tamu sedang tidak aktif
              </p>
              <p className="muted" style={{ margin: 0 }}>
                Silakan sampaikan keperluan Anda langsung kepada petugas piket.
                Terima kasih atas kunjungan Anda.
              </p>
            </div>
          )}

          {atur && atur.aktif && terkirim && (
            <div style={{ textAlign: "center", padding: "6px 0 2px" }}>
              <span
                style={{
                  display: "inline-grid",
                  placeItems: "center",
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  background: "color-mix(in oklab, var(--success) 16%, var(--surface))",
                  border: "1px solid color-mix(in oklab, var(--success) 45%, var(--border))",
                  color: "var(--success)",
                  marginBottom: 16,
                }}
              >
                <Check size={36} strokeWidth={2.4} />
              </span>
              <h2 style={{ margin: "0 0 8px", fontSize: 22 }}>
                Terima kasih, {terkirim.nama}
              </h2>
              <p className="muted" style={{ margin: "0 0 22px" }}>
                Kunjungan Anda sudah tercatat pukul {terkirim.jam}. Silakan menuju
                ruang tujuan — petugas kami akan membantu Anda.
              </p>
              <button
                className="secondary"
                onClick={resetForm}
                style={{ minHeight: 48, padding: "0 20px" }}
              >
                Isi untuk tamu berikutnya
              </button>
            </div>
          )}

          {atur && atur.aktif && !terkirim && (
            <form onSubmit={kirim}>
              <p className="muted" style={{ textAlign: "center", margin: "0 0 20px" }}>
                {atur.subjudul}
              </p>
              <div style={{ display: "grid", gap: 16 }}>
                <label className="field">
                  Nama lengkap *
                  <input
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama Anda"
                    autoComplete="name"
                  />
                </label>

                {atur.kolom_instansi && (
                  <label className="field">
                    Asal instansi
                    <input
                      value={instansi}
                      onChange={(e) => setInstansi(e.target.value)}
                      placeholder="Sekolah / lembaga / umum"
                      autoComplete="organization"
                    />
                  </label>
                )}

                {atur.kolom_alamat && (
                  <label className="field">
                    Alamat
                    <input
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Alamat Anda"
                      autoComplete="street-address"
                    />
                  </label>
                )}

                {atur.kolom_telepon && (
                  <label className="field">
                    Nomor HP / WhatsApp
                    <input
                      inputMode="tel"
                      value={telepon}
                      onChange={(e) => setTelepon(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      autoComplete="tel"
                    />
                  </label>
                )}

                {atur.kolom_keperluan && (
                  <label className="field">
                    Keperluan
                    <select value={keperluan} onChange={(e) => setKeperluan(e.target.value)}>
                      {pilihanKeperluan.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {atur.kolom_keperluan && /lainnya/i.test(keperluan) && (
                  <label className="field">
                    Sebutkan keperluan Anda
                    <input
                      value={keperluanLain}
                      onChange={(e) => setKeperluanLain(e.target.value)}
                      placeholder="Tulis keperluan Anda"
                    />
                  </label>
                )}

                {atur.kolom_bertemu && (
                  <label className="field">
                    Bertemu siapa
                    <input
                      value={bertemu}
                      onChange={(e) => setBertemu(e.target.value)}
                      placeholder="Nama guru / bagian yang dituju"
                    />
                  </label>
                )}

                {atur.kolom_rombongan && (
                  <label className="field">
                    Jumlah rombongan (orang)
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={rombongan}
                      onChange={(e) => setRombongan(e.target.value)}
                    />
                  </label>
                )}

                {atur.kolom_catatan && (
                  <label className="field">
                    Catatan tambahan
                    <textarea
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      rows={3}
                      placeholder="Catatan bila ada"
                    />
                  </label>
                )}

                {atur.kolom_foto && (
                  <div>
                    <span style={{ display: "block", marginBottom: 6, fontWeight: 500 }}>
                      Foto tamu
                    </span>
                    <input
                      ref={fotoInput}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) pilihFoto(f);
                        e.target.value = "";
                      }}
                    />
                    {foto ? (
                      <div
                        style={{
                          display: "flex",
                          gap: 12,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={foto}
                          alt="Foto tamu"
                          style={{
                            width: 120,
                            height: 120,
                            objectFit: "cover",
                            borderRadius: 16,
                            border: "1px solid var(--border)",
                          }}
                        />
                        <div style={{ display: "grid", gap: 8 }}>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => fotoInput.current?.click()}
                          >
                            <Camera size={16} /> Foto ulang
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            onClick={() => setFoto(null)}
                          >
                            <Trash2 size={15} /> Hapus foto
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => fotoInput.current?.click()}
                        style={{ minHeight: 48, padding: "0 18px" }}
                      >
                        <Camera size={17} /> Ambil foto
                      </button>
                    )}
                    <small className="muted" style={{ display: "block", marginTop: 6 }}>
                      Boleh dilewati bila tidak berkenan.
                    </small>
                  </div>
                )}

                {atur.kolom_tanda_tangan && (
                  <div>
                    <span style={{ display: "block", marginBottom: 6, fontWeight: 500 }}>
                      Tanda tangan *
                    </span>
                    <PadTandaTangan onChange={setTandaTangan} />
                  </div>
                )}

                {galat && (
                  <p
                    role="alert"
                    style={{
                      margin: 0,
                      padding: "12px 14px",
                      borderRadius: 12,
                      background:
                        "color-mix(in oklab, var(--danger, #dc2626) 12%, var(--surface))",
                      border:
                        "1px solid color-mix(in oklab, var(--danger, #dc2626) 40%, var(--border))",
                    }}
                  >
                    {galat}
                  </p>
                )}

                <button
                  type="submit"
                  className="primary"
                  disabled={mengirim}
                  style={{ minHeight: 54, fontSize: 16, borderRadius: 16 }}
                >
                  <Send size={17} /> {mengirim ? "Mengirim..." : "Kirim Buku Tamu"}
                </button>
              </div>
            </form>
          )}
        </section>

        <p
          style={{
            textAlign: "center",
            color: "rgba(255,255,255,.72)",
            fontSize: 13,
            margin: "20px 0 0",
          }}
        >
          {NAMA_MADRASAH}
        </p>
      </div>
    </main>
  );
}
