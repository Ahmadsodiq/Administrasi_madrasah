"use client";

// Halaman peminjaman mandiri e-Sarpras — tanpa login.
// Peminjam scan QR label barang (atau buka tautan /pinjam?kode=SRP-0001),
// mengisi form sendiri, dan scan lagi untuk mengembalikan.
// Bila barang belum kembali, yang scan berikutnya melihat nama peminjam terakhir.

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Camera, CheckCircle2, Package, ScanLine, TriangleAlert, Warehouse } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { fotoSrc } from "../../lib/foto";

const db = supabase();
const hariIni = () => new Date().toISOString().slice(0, 10);
const tglId = (s?: string | null) => {
  if (!s) return "-";
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(s);
  const bln = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  return `${Number(m[3])} ${bln[Number(m[2]) - 1]} ${m[1]}`;
};

export default function PinjamMandiri() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const [aktif, setAktif] = useState<boolean | null>(null);
  const [memindai, setMemindai] = useState(false);
  const [status, setStatus] = useState("");
  const [kodeManual, setKodeManual] = useState("");
  const [barang, setBarang] = useState<any>(null);
  const [ruangan, setRuangan] = useState("-");
  const [belumKembali, setBelumKembali] = useState<any[]>([]);
  const [form, setForm] = useState({ nama_peminjam: "", jumlah: "1", keperluan: "", rencana_kembali: "" });
  const [selesai, setSelesai] = useState("");
  const [galat, setGalat] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await db.from("sarpras_pengaturan").select("bagian_aktif").eq("id", 1).maybeSingle();
      setAktif(data?.bagian_aktif?.pinjamMandiri !== false);
      const kode = new URLSearchParams(window.location.search).get("kode");
      if (kode) cari(kode);
    })();
    return berhenti;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function berhenti() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    streamRef.current?.getTracks?.().forEach((t: any) => t.stop());
    streamRef.current = null;
    setMemindai(false);
  }

  async function cari(teks: string) {
    const bersih = String(teks || "").trim();
    const m = bersih.match(/SRP-\d+/i);
    const kode = m ? m[0] : bersih;
    if (!kode) return;
    setGalat(""); setSelesai("");
    const { data: b } = await db.from("sarpras_barang").select("*").ilike("kode_barang", kode).maybeSingle();
    if (!b) {
      setBarang(null);
      setGalat(`Kode "${kode}" tidak ditemukan. Periksa label barangnya, atau hubungi petugas sarpras.`);
      return;
    }
    berhenti();
    setBarang(b);
    if (b.ruangan_id) {
      const { data: r } = await db.from("sarpras_ruangan").select("nama").eq("id", b.ruangan_id).maybeSingle();
      setRuangan(r?.nama ?? "-");
    } else setRuangan("-");
    const { data: pinjam } = await db.from("sarpras_peminjaman").select("*")
      .eq("barang_id", b.id).is("tanggal_kembali", null).order("tanggal_pinjam", { ascending: false });
    setBelumKembali(pinjam ?? []);
  }

  async function mulaiScan() {
    setGalat(""); setSelesai(""); setBarang(null);
    const BD = (window as any).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia || !BD) {
      setStatus("Kamera scan tidak tersedia di browser ini. Ketik kode barang pada label di bawah.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setMemindai(true);
      setStatus("Arahkan kamera ke QR pada label barang...");
      requestAnimationFrame(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      });
      const detektor = new BD({ formats: ["qr_code"] });
      timerRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detektor.detect(videoRef.current);
          if (codes?.length) cari(codes[0].rawValue);
        } catch { /* frame belum siap */ }
      }, 350);
    } catch {
      setStatus("Kamera tidak bisa dibuka. Izinkan akses kamera, atau ketik kode barang pada label di bawah.");
    }
  }

  async function simpanPinjam(e: any) {
    e.preventDefault();
    if (!form.nama_peminjam.trim() || !barang) return;
    const minta = Math.max(1, parseInt(form.jumlah) || 1);
    const terpinjam = belumKembali.reduce((tot, x) => tot + (Number(x.jumlah) || 0), 0);
    const tersedia = Math.max(0, (Number(barang.jumlah) || 0) - terpinjam);
    if (minta > tersedia) {
      setGalat(tersedia > 0
        ? `Stok ${barang.nama} yang tersedia hanya ${tersedia} ${barang.satuan}, tidak bisa meminjam ${minta}.`
        : `${barang.nama} sedang habis dipinjam, tidak ada stok tersedia.`);
      return;
    }
    setMenyimpan(true);
    const { error } = await db.from("sarpras_peminjaman").insert({
      nama_peminjam: form.nama_peminjam.trim(), barang_id: barang.id, nama_barang: barang.nama,
      jumlah: minta,
      keperluan: form.keperluan.trim() || null, tanggal_pinjam: hariIni(),
      rencana_kembali: form.rencana_kembali || null,
    });
    setMenyimpan(false);
    if (error) { setGalat(`Gagal menyimpan: ${error.message}`); return; }
    setSelesai(`Terima kasih, ${form.nama_peminjam.trim()}. Peminjaman ${barang.nama} tercatat hari ini. Untuk mengembalikan, scan lagi QR label barang ini.`);
    setBarang(null);
    setForm({ nama_peminjam: "", jumlah: "1", keperluan: "", rencana_kembali: "" });
  }

  async function kembalikan(x: any) {
    if (!confirm(`Kembalikan ${barang.nama} yang dipinjam ${x.nama_peminjam}?`)) return;
    setMenyimpan(true);
    const { error } = await db.from("sarpras_peminjaman")
      .update({ tanggal_kembali: hariIni() }).eq("id", x.id);
    setMenyimpan(false);
    if (error) { setGalat(`Gagal menyimpan pengembalian: ${error.message}`); return; }
    setSelesai(`Terima kasih. ${barang.nama} dari ${x.nama_peminjam} tercatat kembali hari ini.`);
    setBarang(null);
    setBelumKembali([]);
  }

  const terakhir = belumKembali[0];

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", padding: "18px 14px 40px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <header style={{ textAlign: "center", marginBottom: 16 }}>
          <Warehouse size={34} aria-hidden />
          <h1 style={{ margin: "6px 0 2px", fontSize: 21 }}>Peminjaman Barang e-Sarpras</h1>
          <p className="muted" style={{ margin: 0 }}>MTs Al-Qodiri I Jember — scan QR label barang untuk meminjam atau mengembalikan</p>
        </header>

        {aktif === false && (
          <section className="panel" style={{ textAlign: "center" }}>
            <p>Peminjaman mandiri sedang dinonaktifkan. Silakan hubungi petugas sarpras.</p>
          </section>
        )}

        {aktif && selesai && (
          <section className="panel" style={{ textAlign: "center" }}>
            <CheckCircle2 size={36} aria-hidden />
            <p style={{ fontSize: 16 }}>{selesai}</p>
            <button className="primary" onClick={mulaiScan}><ScanLine size={16} /> Scan Barang Lain</button>
          </section>
        )}

        {aktif && !selesai && !barang && (
          <section className="panel">
            {memindai ? (
              <>
                <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#111", aspectRatio: "4/3" }}>
                  <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  <div aria-hidden style={{ position: "absolute", inset: "18% 22%", border: "3px solid rgba(255,255,255,.85)", borderRadius: 16 }} />
                </div>
                <p className="muted"><Camera size={14} /> {status}</p>
                <button className="secondary" onClick={berhenti}>Berhenti Scan</button>
              </>
            ) : (
              <button className="primary" style={{ width: "100%", padding: 14, fontSize: 16 }} onClick={mulaiScan}>
                <ScanLine size={18} /> Scan QR Label Barang
              </button>
            )}
            {status && !memindai && <p className="muted">{status}</p>}
            {galat && <p className="notice" role="alert">{galat}</p>}
            <form className="toolbar" style={{ marginTop: 14, gap: 8 }}
              onSubmit={(e) => { e.preventDefault(); cari(kodeManual); }}>
              <label style={{ flex: 1 }}>
                <span className="muted">Atau ketik kode pada label</span>
                <input value={kodeManual} onChange={(e) => setKodeManual(e.target.value)} placeholder="mis. SRP-0001" />
              </label>
              <button className="primary" type="submit" style={{ alignSelf: "flex-end" }}>Cari</button>
            </form>
          </section>
        )}

        {aktif && !selesai && barang && (
          <section className="panel">
            {barang.foto_url && (
              <img src={fotoSrc(barang.foto_url, 640)} alt="" referrerPolicy="no-referrer"
                style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 14 }} />
            )}
            <h2 style={{ margin: "10px 0 4px", fontSize: 19 }}><Package size={18} /> {barang.nama}</h2>
            <p className="muted" style={{ margin: 0 }}>
              {barang.kode_barang ?? "-"} · {barang.kategori}{barang.merk_tipe ? ` · ${barang.merk_tipe}` : ""} · {ruangan} · kondisi {barang.kondisi}
              <br />Stok tersedia: <b>{Math.max(0, (Number(barang.jumlah) || 0) - belumKembali.reduce((tot, x) => tot + (Number(x.jumlah) || 0), 0))} dari {barang.jumlah} {barang.satuan}</b>
            </p>

            {terakhir ? (
              <div className="notice" style={{ marginTop: 14 }}>
                <p style={{ margin: 0 }}>
                  <TriangleAlert size={16} /> <b>Barang ini belum dikembalikan.</b><br />
                  Peminjam terakhir: <b>{terakhir.nama_peminjam}</b> ({terakhir.jumlah} {barang.satuan})
                  sejak {tglId(terakhir.tanggal_pinjam)}
                  {terakhir.rencana_kembali ? `, rencana kembali ${tglId(terakhir.rencana_kembali)}` : ""}
                  {terakhir.keperluan ? <><br />Keperluan: {terakhir.keperluan}</> : null}
                </p>
                {belumKembali.length > 1 && (
                  <p className="muted" style={{ margin: "8px 0 0" }}>
                    Juga belum kembali: {belumKembali.slice(1).map((x) => `${x.nama_peminjam} (${x.jumlah})`).join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <p className="notice" style={{ marginTop: 14 }}>
                <CheckCircle2 size={16} /> Barang ini tersedia, tidak sedang dipinjam.
              </p>
            )}

            {galat && <p className="notice" role="alert">{galat}</p>}

            {belumKembali.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Mengembalikan barang ini?</h3>
                {belumKembali.map((x) => (
                  <button key={x.id} className="primary" disabled={menyimpan}
                    style={{ width: "100%", padding: 12, marginBottom: 8 }}
                    onClick={() => kembalikan(x)}>
                    <ArrowLeftRight size={16} /> Kembalikan atas nama {x.nama_peminjam}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={simpanPinjam} style={{ marginTop: 16 }}>
              <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>
                {belumKembali.length ? "Atau pinjam lagi (isi sendiri):" : "Isi form peminjaman:"}
              </h3>
              <div className="formGrid">
                <label className="field fullSpan"><span className="muted">Nama peminjam *</span>
                  <input required value={form.nama_peminjam} placeholder="Nama lengkap Anda"
                    onChange={(e) => setForm({ ...form, nama_peminjam: e.target.value })} /></label>
                <label className="field"><span className="muted">Jumlah</span>
                  <input type="number" min="1" max={Math.max(1, (Number(barang.jumlah) || 0) - belumKembali.reduce((tot, x) => tot + (Number(x.jumlah) || 0), 0))} value={form.jumlah}
                    onChange={(e) => setForm({ ...form, jumlah: e.target.value })} /></label>
                <label className="field"><span className="muted">Rencana kembali</span>
                  <input type="date" value={form.rencana_kembali}
                    onChange={(e) => setForm({ ...form, rencana_kembali: e.target.value })} /></label>
                <label className="field fullSpan"><span className="muted">Keperluan</span>
                  <input value={form.keperluan} placeholder="mis. Pembelajaran IPA kelas 8A"
                    onChange={(e) => setForm({ ...form, keperluan: e.target.value })} /></label>
              </div>
              <button className="primary" type="submit" disabled={menyimpan}
                style={{ width: "100%", padding: 13, fontSize: 15, marginTop: 12 }}>
                <ArrowLeftRight size={16} /> {menyimpan ? "Menyimpan..." : "Pinjam Barang Ini"}
              </button>
            </form>
            <button className="ghost" style={{ marginTop: 10 }} onClick={() => { setBarang(null); mulaiScan(); }}>
              <ScanLine size={15} /> Scan barang lain
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
