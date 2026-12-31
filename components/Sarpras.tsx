"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Warehouse, LayoutDashboard, Package, DoorOpen, ArrowLeftRight, Wrench,
  ShoppingCart, Trash2, BarChart3, Settings2, ArrowLeft, LogOut, Search,
  Plus, Pencil, X, Save, RefreshCw, Upload, Download, Printer, QrCode,
  CheckCircle2, TriangleAlert, Menu, ScanLine, Camera, ImagePlus, ClipboardCheck, MessageCircle, LayoutGrid, Wallet, TrendingUp, History,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { bukaCetak, esc } from "../lib/cetak";
import { qrSvg } from "../lib/qr";
import { fotoSrc } from "../lib/foto";
import { KOTA } from "../lib/identitas";

const db = supabase();

const KATEGORI = ["Mebel", "Elektronik", "Alat Laboratorium", "Alat Olahraga", "Buku/Perpustakaan", "Kendaraan", "Alat Kebersihan", "Lainnya"];
const KONDISI = ["Baik", "Rusak Ringan", "Rusak Berat"];
const SUMBER_DANA = ["BOS", "Yayasan", "Hibah", "Lainnya"];
const JENIS_RUANGAN = ["Ruang Kelas", "Kantor", "Perpustakaan", "Laboratorium", "Musholla/Masjid", "UKS", "Gudang", "Lapangan", "Lainnya"];
const STATUS_PERBAIKAN = ["Dilaporkan", "Diperbaiki", "Selesai", "Tidak Bisa Diperbaiki"];
const PRIORITAS = ["Tinggi", "Sedang", "Rendah"];
const STATUS_PENGADAAN = ["Usulan", "Disetujui", "Ditolak", "Terealisasi"];
const ALASAN_HAPUS = ["Rusak Berat", "Hilang", "Usang", "Lainnya"];

const BAGIAN = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "inventaris", label: "Inventaris Barang", icon: Package },
  { key: "ruangan", label: "Ruangan & Gedung", icon: DoorOpen },
  { key: "peminjaman", label: "Peminjaman", icon: ArrowLeftRight },
  { key: "perbaikan", label: "Perbaikan", icon: Wrench },
  { key: "pengadaan", label: "Pengadaan", icon: ShoppingCart },
  { key: "penghapusan", label: "Penghapusan", icon: Trash2 },
  { key: "opname", label: "Stock Opname", icon: ClipboardCheck },
  { key: "laporan", label: "Laporan", icon: BarChart3 },
] as const;
type BagianKey = (typeof BAGIAN)[number]["key"] | "pengaturan" | "lainnya";

const hariIni = () => new Date().toISOString().slice(0, 10);
const rp = (n: any) => (n == null || n === "" ? "-" : "Rp" + Number(n).toLocaleString("id-ID"));
const tglId = (s?: string | null) => {
  if (!s) return "-";
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(s);
  const bln = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  return `${Number(m[3])} ${bln[Number(m[2]) - 1]} ${m[1]}`;
};
const stokTersedia = (barang: any, peminjaman: any[], kecualiId?: string) =>
  Math.max(0, (Number(barang?.jumlah) || 0) -
    peminjaman.filter((x: any) => x.barang_id === barang?.id && !x.tanggal_kembali && x.id !== kecualiId)
      .reduce((t: number, x: any) => t + (Number(x.jumlah) || 0), 0));
const pesanError = (e: any) =>
  (e?.message ?? String(e)) +
  (/sarpras_/i.test(e?.message ?? "") ? " (jalankan supabase/sarpras.sql sekali di Supabase SQL Editor)" : "");

function Saklar({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
      <div style={{ fontWeight: 500 }}>{label}</div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
        style={{ flex: "none", width: 48, height: 28, borderRadius: 999, border: "1px solid var(--border)", background: on ? "var(--accent)" : "var(--surface-muted)", position: "relative", cursor: "pointer", padding: 0 }}>
        <span style={{ position: "absolute", top: 2, left: on ? 22 : 2, width: 22, height: 22, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .2s" }} />
      </button>
    </div>
  );
}

function Modal({ judul, eyebrow, onClose, onSubmit, children, simpanLabel = "Simpan" }: any) {
  return (
    <div className="modalShade" onMouseDown={onClose}>
      <form className="studentModal" onMouseDown={(e: any) => e.stopPropagation()} onSubmit={onSubmit}>
        <div className="modalTitle">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h3>{judul}</h3>
          </div>
          <button type="button" className="iconBtn" onClick={onClose} aria-label="Tutup"><X /></button>
        </div>
        {children}
        <div className="rowActions" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="secondary" onClick={onClose}>Batal</button>
          <button type="submit" className="primary"><Save size={16} /> {simpanLabel}</button>
        </div>
      </form>
    </div>
  );
}

// Pembuat field form sederhana: F(label, name, type?, full?)
function pembuatField(form: any, setForm: any) {
  return (label: string, name: string, type = "text", full = false, required = false) => (
    <label key={name} className={full ? "fullSpan" : undefined}>
      {label}{required ? " *" : ""}
      <input type={type} required={required} value={form[name] ?? ""}
        onChange={(e) => setForm((f: any) => ({ ...f, [name]: e.target.value }))} />
    </label>
  );
}
function Pilihan({ label, name, form, setForm, opsi, kosongLabel }: any) {
  return (
    <label>
      {label}
      <select value={form[name] ?? ""} onChange={(e) => setForm((f: any) => ({ ...f, [name]: e.target.value }))}>
        {kosongLabel !== undefined && <option value="">{kosongLabel}</option>}
        {opsi.map((o: any) => (
          <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>
        ))}
      </select>
    </label>
  );
}

type Data = {
  barang: any[]; ruangan: any[]; peminjaman: any[]; perbaikan: any[];
  pengadaan: any[]; penghapusan: any[];
};
const DATA_KOSONG: Data = { barang: [], ruangan: [], peminjaman: [], perbaikan: [], pengadaan: [], penghapusan: [] };

export default function Sarpras({ bolehAtur, onKembali, onKeluar }: {
  bolehAtur: boolean; onKembali?: () => void; onKeluar?: () => void;
}) {
  const [bagian, setBagian] = useState<BagianKey>(() => {
    try {
      const simpan = localStorage.getItem("sarpras-bagian");
      if (simpan && (BAGIAN.some((b) => b.key === simpan) || simpan === "pengaturan" || simpan === "lainnya")) return simpan as BagianKey;
    } catch {}
    return "dashboard";
  });
  useEffect(() => {
    try { localStorage.setItem("sarpras-bagian", bagian); } catch {}
  }, [bagian]);
  const [data, setData] = useState<Data>(DATA_KOSONG);
  const [bagianAktif, setBagianAktif] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanMode, setScanMode] = useState("detail");
  const [aksiBarang, setAksiBarang] = useState<any>(null);
  const pilihBagian = (k: BagianKey) => { setBagian(k); setMenuOpen(false); };
  const aktif = (key: string) => key === "dashboard" || bagianAktif[key] !== false;

  async function load() {
    setBusy(true);
    const [b, r, p, pb, pg, ph, atur] = await Promise.all([
      db.from("sarpras_barang").select("*").order("nama"),
      db.from("sarpras_ruangan").select("*").order("nama"),
      db.from("sarpras_peminjaman").select("*").order("tanggal_pinjam", { ascending: false }),
      db.from("sarpras_perbaikan").select("*").order("tanggal_lapor", { ascending: false }),
      db.from("sarpras_pengadaan").select("*").order("created_at", { ascending: false }),
      db.from("sarpras_penghapusan").select("*").order("tanggal_hapus", { ascending: false }),
      db.from("sarpras_pengaturan").select("bagian_aktif").eq("id", 1).maybeSingle(),
    ]);
    setBusy(false);
    const err = [b, r, p, pb, pg, ph].find((x) => x.error);
    if (err?.error) setMsg(pesanError(err.error));
    setData({
      barang: b.data ?? [], ruangan: r.data ?? [], peminjaman: p.data ?? [],
      perbaikan: pb.data ?? [], pengadaan: pg.data ?? [], penghapusan: ph.data ?? [],
    });
    if (atur.data?.bagian_aktif) setBagianAktif(atur.data.bagian_aktif as Record<string, boolean>);
  }
  useEffect(() => { load(); }, []);

  async function ubahBagianAktif(key: string, v: boolean) {
    const baru = { ...bagianAktif, [key]: v };
    setBagianAktif(baru);
    if (!v && bagian === key) setBagian("dashboard");
    const { error } = await db.from("sarpras_pengaturan")
      .upsert({ id: 1, bagian_aktif: baru, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) setMsg(pesanError(error));
  }

  const namaRuangan = (id?: string | null) => data.ruangan.find((r) => r.id === id)?.nama ?? "-";
  const namaBarang = (row: any) =>
    data.barang.find((b) => b.id === row.barang_id)?.nama ?? row.nama_barang ?? "-";
  const ctx = { data, load, setMsg, namaRuangan, namaBarang, aksiBarang, setAksiBarang, bukaScan: () => { setScanMode("detail"); setScanOpen(true); }, bukaScanPinjam: () => { setScanMode("pinjam"); setScanOpen(true); } };

  return (
    <div className="sarprasPage" style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)" }}>
      <style>{`
.sarprasPage{display:flex;min-height:100vh}
.sarprasSide{position:fixed;inset:0 auto 0 0;width:248px;z-index:40;display:flex;flex-direction:column;gap:4px;padding:16px 12px;background:var(--surface);border-right:1px solid var(--border);transform:translateX(-105%);transition:transform .25s ease;overflow-y:auto;box-sizing:border-box}
.sarprasSide.open{transform:none;box-shadow:0 0 40px rgba(0,0,0,.25)}
.sarprasScrim{position:fixed;inset:0;z-index:39;background:rgba(0,0,0,.4)}
.sarprasBrand{display:flex;align-items:center;gap:10px;padding:2px 8px 14px}
.sarprasBrand h1{margin:0;font-size:16px;line-height:1.25}
.sarprasBrand p{margin:0;font-size:12px}
.sarprasNav{display:flex;flex-direction:column;gap:4px}
.sarprasNav button{display:flex;align-items:center;justify-content:flex-start;gap:12px;width:100%;padding:11px 14px;font-size:14px;border-radius:12px;text-align:left}
.sarprasNav button svg{flex:none;width:20px}
.sarprasSideFoot{margin-top:auto;display:flex;flex-direction:column;gap:6px;padding-top:14px}
.sarprasSideFoot button{display:flex;align-items:center;justify-content:flex-start;gap:12px;width:100%;padding:11px 14px;font-size:14px;border-radius:12px;text-align:left}
.sarprasSideFoot button svg{flex:none;width:20px}
.sarprasKolom{flex:1;min-width:0;display:flex;flex-direction:column}
.sarprasTop{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border);background:var(--surface);position:sticky;top:0;z-index:30}
.sarprasTop h2{margin:0;font-size:16px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sarprasPage .sarprasMain{padding:12px;max-width:1200px;margin:0 auto;width:100%;box-sizing:border-box}
.sarprasPage .sarprasKartu{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sarprasPage .sarprasCard{padding:12px;margin:0;text-align:left}
.sarprasPage .sarprasCard .lbl{margin:0;font-size:12.5px}
.sarprasPage .sarprasCard .nil{margin:3px 0;font-size:19px;font-weight:700;line-height:1.2}
.sarprasPage .sarprasCard .sub{margin:0;font-size:12px}
".sarprasPage .panel{padding:14px;max-width:100%;box-sizing:border-box;overflow:hidden}
.sarprasPage .panelHead{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.sarprasPage .panelHead h2{flex:1 1 auto;min-width:0;margin:0}
@media (max-width:760px){
.sarprasPage .panelHead{flex-direction:column;align-items:stretch}
.sarprasPage .panelHead h2{flex:none}
.sarprasPage .panelHead .rowActions{justify-content:flex-start}
}
.sarprasPage .rowActions{display:flex;flex-wrap:wrap;gap:6px}
.sarprasPage .rowActions button{padding:8px 11px;font-size:13px}
.sarprasPage .toolbar{display:flex;flex-wrap:wrap}
.sarprasPage .toolbar label{flex:1 1 150px;min-width:0}
.sarprasPage .toolbar input,.sarprasPage .toolbar select{width:100%;box-sizing:border-box}
.sarprasPage .studentTable{overflow-x:auto;max-width:100%}
.sarprasPage .formGrid input,.sarprasPage .formGrid select,.sarprasPage .formGrid textarea{width:100%;box-sizing:border-box}
.sarprasPage .toolbar{gap:8px}
.sarprasPage .toolbar button,.sarprasPage .toolbar label.secondary{padding:8px 12px;font-size:13px}
.sarprasPage table{font-size:13.5px}
@media (max-width:760px){
.sarprasPage{font-size:14px}
.sarprasTop h2{font-size:17px}
.sarprasPage .panel{border-radius:16px;padding:12px;box-shadow:0 1px 4px rgba(20,40,25,.08)}
.sarprasPage .panelHead h2{font-size:16px}
.sarprasPage h3{font-size:15px}
.sarprasSide{width:232px;padding:12px 10px}
.sarprasBrand h1{font-size:15px}
.sarprasNav button{min-height:44px;padding:9px 12px;font-size:13.5px;border-radius:10px;box-shadow:none}
.sarprasNav button.primary{background:#14532d;color:#fff;box-shadow:none}
.sarprasSideFoot button{min-height:44px;padding:9px 12px;font-size:13.5px;border-radius:10px;box-shadow:none}
.sarprasPage .rowActions button{padding:7px 10px;font-size:12.5px;border-radius:10px;box-shadow:none}
.sarprasPage .toolbar{gap:6px}
.sarprasPage .toolbar>button{padding:6px 12px;font-size:12.5px;border-radius:999px;box-shadow:none;min-height:34px}
.sarprasPage .toolbar>button.primary{background:#14532d;color:#fff}
.sarprasPage .sumChip{font-size:12px;padding:5px 10px}
.sarprasPage table{font-size:13px}
.sarprasPage th,.sarprasPage td{padding:8px 8px}
.sarprasPage input,.sarprasPage select,.sarprasPage textarea{font-size:14px}
.sarprasPage .sarprasCard{border-radius:14px;box-shadow:0 1px 4px rgba(20,40,25,.08)}
}
.sarprasBottom{display:none}
.sarprasHero{background:linear-gradient(135deg,#14532d,#1d7a44 60%,#2f9e5f);color:#fff;border-radius:20px;padding:18px;margin-bottom:12px;position:relative;overflow:hidden}
.sarprasHero::after{content:"";position:absolute;right:-46px;top:-46px;width:170px;height:170px;border-radius:50%;background:rgba(250,204,21,.22)}
.sarprasHero .sapa{margin:0;font-size:13px;opacity:.9}
.sarprasHero .nilaiAset{margin:4px 0 2px;font-size:27px;font-weight:800;line-height:1.15}
.sarprasHero .subHero{margin:0;font-size:12.5px;opacity:.9}
.sarprasHero .barBaik{height:9px;border-radius:999px;background:rgba(255,255,255,.28);overflow:hidden;margin:14px 0 6px;position:relative;z-index:1}
.sarprasHero .barBaik i{display:block;height:100%;background:#facc15;border-radius:999px;transition:width .4s}
.sarprasHero .ketBar{display:flex;justify-content:space-between;font-size:12px;opacity:.95;position:relative;z-index:1}
.sarprasCard .ikonKartu{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;margin-bottom:8px}
.sarprasBaris{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);font-size:13.5px}
.sarprasBaris:last-child{border-bottom:0}
.sarprasBatang{height:8px;border-radius:999px;background:var(--surface-muted);overflow:hidden;flex:1}
.sarprasBatang i{display:block;height:100%;background:#1d7a44;border-radius:999px}
.sarprasPage .kartuHp{display:none}
.sarprasMenuGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.sarprasMenuGrid button{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px 6px;font-size:12px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:7px;box-shadow:0 1px 4px rgba(20,40,25,.08);cursor:pointer;color:var(--foreground)}
@media (max-width:760px){
.sarprasTop{background:#14532d;color:#fff;border-bottom:none}
.sarprasTop h2{color:#fff}
.sarprasTop .hambSarpras{display:none}
.sarprasTop .scanAtas{display:none}
.sarprasTop .iconBtn{color:#fff}
.sarprasMain{padding-bottom:104px !important}
.sarprasBottom{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:45;background:var(--surface);border-top:1px solid var(--border);padding:8px 6px calc(10px + env(safe-area-inset-bottom))}
.sarprasBottom .tabBawah{flex:1;background:none;border:0;cursor:pointer;font-size:11px;font-weight:600;color:var(--text-muted);display:flex;flex-direction:column;align-items:center;gap:2px;padding:2px 0;box-shadow:none}
.sarprasBottom .tabBawah.on{color:#14532d}
.sarprasBottom .scanTengah{flex:1;background:none;border:0;cursor:pointer;font-size:11px;font-weight:700;color:#14532d;display:flex;flex-direction:column;align-items:center;gap:2px;padding:0;box-shadow:none}
.sarprasBottom .scanTengah span{display:grid;place-items:center;width:56px;height:56px;margin-top:-32px;border-radius:50%;background:#facc15;color:#111827;border:5px solid var(--background);box-shadow:0 8px 18px rgba(0,0,0,.18)}
.sarprasPage .tabelDesktop{display:none}
.sarprasPage .kartuHp{display:flex;flex-direction:column;gap:9px;margin-top:10px}
.sarprasPage .kartuItem{border:1px solid var(--border);border-radius:14px;padding:11px;background:var(--surface)}
.sarprasPage .kartuItem .kepala{display:flex;gap:11px;align-items:flex-start}
.sarprasPage .kartuItem .jempol{width:48px;height:48px;border-radius:12px;background:#dcfce7;display:grid;place-items:center;flex:none;overflow:hidden}
.sarprasPage .kartuItem .jempol img{width:100%;height:100%;object-fit:cover}
}
@media (min-width:900px){
.sarprasSide{position:sticky;top:0;height:100vh;transform:none;box-shadow:none;flex:none}
.sarprasScrim{display:none}
.sarprasTop .hambSarpras{display:none}
.sarprasPage .sarprasMain{padding:18px}
.sarprasPage .sarprasKartu{grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.sarprasPage .sarprasCard{padding:16px}
.sarprasPage .sarprasCard .nil{font-size:22px}
}
`}</style>
      {menuOpen && <div className="sarprasScrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside className={menuOpen ? "sarprasSide open" : "sarprasSide"} aria-label="Menu e-Sarpras">
        <div className="sarprasBrand">
          <Warehouse size={26} aria-hidden style={{ flex: "none" }} />
          <div style={{ minWidth: 0 }}>
            <h1>e-Sarpras</h1>
            <p className="muted">MTs Al-Qodiri I Jember</p>
          </div>
        </div>
        <nav className="sarprasNav">
          {BAGIAN.filter((b) => aktif(b.key)).map((b) => (
            <button key={b.key} className={bagian === b.key ? "primary" : "secondary"} onClick={() => pilihBagian(b.key)} aria-current={bagian === b.key ? "page" : undefined}>
              <b.icon size={17} /> {b.label}
            </button>
          ))}
          {bolehAtur && (
            <button className={bagian === "pengaturan" ? "primary" : "secondary"} onClick={() => pilihBagian("pengaturan")} aria-current={bagian === "pengaturan" ? "page" : undefined}>
              <Settings2 size={17} /> Pengaturan
            </button>
          )}
        </nav>
        <div className="sarprasSideFoot">
          {onKembali && (
            <button className="secondary" onClick={onKembali}><ArrowLeft size={16} /> Kembali ke Administrasi</button>
          )}
          {onKeluar && (
            <button className="secondary" onClick={onKeluar}><LogOut size={16} /> Keluar</button>
          )}
        </div>
      </aside>

      <div className="sarprasKolom">
        <header className="sarprasTop">
          <button className="iconBtn hambSarpras" onClick={() => setMenuOpen(true)} aria-label="Buka menu e-Sarpras"><Menu size={19} /></button>
          <h2>{bagian === "pengaturan" ? "Pengaturan" : bagian === "lainnya" ? "Menu Lainnya" : BAGIAN.find((b) => b.key === bagian)?.label}</h2>
          <button className="secondary scanAtas" style={{ flex: "none", padding: "8px 12px", fontSize: 13 }} onClick={() => { setScanMode("detail"); setScanOpen(true); }}><ScanLine size={15} /> Scan QR</button>
          <button className="iconBtn" onClick={load} title="Muat ulang" aria-label="Muat ulang"><RefreshCw size={17} /></button>
        </header>

      <main className="sarprasMain">
        {msg && (
          <div className="notice" role="status" style={{ marginBottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ flex: 1 }}>{msg}</span>
            <button className="iconBtn" onClick={() => setMsg("")} aria-label="Tutup pesan"><X size={15} /></button>
          </div>
        )}
        {busy && <p className="muted">Memuat data sarpras...</p>}
        {bagian === "lainnya" && (
          <section>
            <div className="sarprasMenuGrid">
              {BAGIAN.filter((b) => !["dashboard", "inventaris", "peminjaman"].includes(b.key) && aktif(b.key)).map((b) => (
                <button key={b.key} onClick={() => pilihBagian(b.key)}><b.icon size={24} />{b.label}</button>
              ))}
              {bolehAtur && <button onClick={() => pilihBagian("pengaturan")}><Settings2 size={24} />Pengaturan</button>}
              {onKembali && <button onClick={onKembali}><ArrowLeft size={24} />Kembali ke Administrasi</button>}
              {onKeluar && <button onClick={onKeluar}><LogOut size={24} />Keluar</button>}
            </div>
            <p className="muted" style={{ marginTop: 14 }}>Menu yang jarang dipakai dikumpulkan di sini, supaya navigasi bawah tetap ringkas: Dashboard, Inventaris, Scan QR, Peminjaman, Lainnya.</p>
          </section>
        )}
        {bagian === "dashboard" && <Dashboard {...ctx} keBagian={setBagian} aktif={aktif} />}
        {bagian === "inventaris" && aktif("inventaris") && <Inventaris {...ctx} />}
        {bagian === "ruangan" && aktif("ruangan") && <Ruangan {...ctx} />}
        {bagian === "peminjaman" && aktif("peminjaman") && <Peminjaman {...ctx} />}
        {bagian === "perbaikan" && aktif("perbaikan") && <Perbaikan {...ctx} />}
        {bagian === "pengadaan" && aktif("pengadaan") && <Pengadaan {...ctx} />}
        {bagian === "penghapusan" && aktif("penghapusan") && <Penghapusan {...ctx} />}
        {bagian === "opname" && aktif("opname") && <Opname {...ctx} />}
        {bagian === "laporan" && aktif("laporan") && <Laporan {...ctx} />}
        {bagian === "pengaturan" && bolehAtur && (
          <section className="panel">
            <div className="panelHead"><h2>Pengaturan e-Sarpras</h2></div>
            <p className="muted">Bagian yang dipakai di halaman e-Sarpras. Mematikan bagian tidak menghapus datanya. Dashboard selalu tampil.</p>
            {BAGIAN.filter((b) => b.key !== "dashboard").map((b) => (
              <Saklar key={b.key} label={b.label} on={aktif(b.key)} onChange={(v) => ubahBagianAktif(b.key, v)} />
            ))}
            <h3 style={{ margin: "18px 0 4px" }}>Peminjaman Mandiri (tanpa login)</h3>
            <p className="muted" style={{ margin: 0 }}>
              Peminjam scan QR label barang dengan HP-nya sendiri, mengisi form peminjaman,
              dan scan lagi untuk mengembalikan. Bila barang belum kembali, yang scan berikutnya
              melihat nama peminjam terakhir. Label QR yang dicetak dari menu Inventaris sudah
              berisi tautan halaman ini.
            </p>
            <Saklar label="Halaman peminjaman mandiri (/pinjam)"
              on={bagianAktif.pinjamMandiri !== false}
              onChange={(v) => ubahBagianAktif("pinjamMandiri", v)} />
            <div className="rowActions" style={{ flexWrap: "wrap", marginTop: 10, gap: 8 }}>
              <button className="secondary" onClick={() => {
                const url = `${window.location.origin}/pinjam`;
                navigator.clipboard?.writeText(url);
                setMsg(`Tautan peminjaman mandiri disalin: ${url}`);
              }}><QrCode size={15} /> Salin Tautan /pinjam</button>
              <button className="secondary" onClick={() => {
                const url = `${window.location.origin}/pinjam`;
                bukaCetak("QR Peminjaman Mandiri e-Sarpras",
                  `<div style="text-align:center;padding-top:18mm">
                    <h2 style="margin:0">PEMINJAMAN BARANG e-SARPRAS</h2>
                    <p style="margin:4px 0 14px">MTs Al-Qodiri I Jember</p>
                    ${qrSvg(url, "70mm")}
                    <p style="font-size:13pt;margin:14px 0 4px"><b>Scan untuk meminjam / mengembalikan barang</b></p>
                    <p style="color:#444;margin:0">Lalu arahkan kamera ke QR pada label barang.<br/>${esc(url)}</p>
                  </div>`, "", false);
              }}><Printer size={15} /> Cetak Poster QR</button>
            </div>
          </section>
        )}
      </main>
      </div>
      <nav className="sarprasBottom" aria-label="Navigasi bawah e-Sarpras">
        <button className={bagian === "dashboard" ? "tabBawah on navUngu" : "tabBawah navUngu"} onClick={() => pilihBagian("dashboard")}><LayoutDashboard size={21} /><span className="lblNav">Dashboard</span></button>
        <button className={bagian === "inventaris" ? "tabBawah on navPink" : "tabBawah navPink"} onClick={() => pilihBagian("inventaris")}><Package size={21} /><span className="lblNav">Inventaris</span></button>
        <button className="scanTengah" onClick={() => { setScanMode("detail"); setScanOpen(true); }} aria-label="Scan QR barang"><span><ScanLine size={24} /></span><span className="lblNav">Scan QR</span></button>
        <button className={bagian === "peminjaman" ? "tabBawah on navKuning" : "tabBawah navKuning"} onClick={() => pilihBagian("peminjaman")}><ArrowLeftRight size={21} /><span className="lblNav">Peminjaman</span></button>
        <button className={bagian === "lainnya" || !["dashboard", "inventaris", "peminjaman"].includes(bagian) ? "tabBawah on navTeal" : "tabBawah navTeal"} onClick={() => pilihBagian("lainnya")}><LayoutGrid size={21} /><span className="lblNav">Lainnya</span></button>
      </nav>
      {scanOpen && (
        <ScanQr data={data} namaRuangan={namaRuangan} mode={scanMode} load={load} setMsg={setMsg}
          onTutup={() => setScanOpen(false)}
          onAksi={(jenis: string, barang: any) => {
            setScanOpen(false);
            setAksiBarang({ jenis, barang, t: Date.now() });
            setBagian(jenis === "edit" ? "inventaris" : jenis === "pinjam" ? "peminjaman" : "perbaikan");
          }} />
      )}
    </div>
  );
}


/* ================= Scan QR ================= */
function ScanQr({ data, namaRuangan, mode, load, setMsg, onTutup, onAksi }: any) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const [status, setStatus] = useState("Menyiapkan kamera...");
  const [hasil, setHasil] = useState<any>(null);
  const [kodeManual, setKodeManual] = useState("");
  const [tidakKetemu, setTidakKetemu] = useState("");
  const [pinjam, setPinjam] = useState<any>({ nama_peminjam: "", jumlah: "1", keperluan: "", rencana_kembali: "" });
  const [menyimpan, setMenyimpan] = useState(false);
  const sedangDipinjam = hasil
    ? data.peminjaman.filter((x: any) => x.barang_id === hasil.id && !x.tanggal_kembali)
    : [];
  async function simpanPinjam(e: any) {
    e.preventDefault();
    if (!pinjam.nama_peminjam.trim()) return;
    const minta = Math.max(1, parseInt(pinjam.jumlah) || 1);
    const tersedia = stokTersedia(hasil, data.peminjaman);
    if (minta > tersedia) {
      setTidakKetemu(tersedia > 0
        ? `Stok ${hasil.nama} yang tersedia hanya ${tersedia} ${hasil.satuan}, tidak bisa meminjam ${minta}.`
        : `${hasil.nama} sedang habis dipinjam, tidak ada stok tersedia.`);
      return;
    }
    setMenyimpan(true);
    const { error } = await db.from("sarpras_peminjaman").insert({
      nama_peminjam: pinjam.nama_peminjam.trim(), barang_id: hasil.id, nama_barang: hasil.nama,
      jumlah: minta,
      keperluan: pinjam.keperluan.trim() || null, tanggal_pinjam: hariIni(),
      rencana_kembali: pinjam.rencana_kembali || null,
    });
    setMenyimpan(false);
    if (error) { setTidakKetemu(pesanError(error)); return; }
    setMsg(`${hasil.nama} dipinjam ${pinjam.nama_peminjam.trim()} hari ini.`);
    load(); berhenti(); onTutup();
  }
  async function kembalikanScan(x: any) {
    const { error } = await db.from("sarpras_peminjaman").update({ tanggal_kembali: hariIni() }).eq("id", x.id);
    if (error) { setTidakKetemu(pesanError(error)); return; }
    setMsg(`${hasil.nama} dari ${x.nama_peminjam} ditandai kembali hari ini.`);
    load(); berhenti(); onTutup();
  }

  function cariBarang(teks: string) {
    const bersih = String(teks || "").trim();
    const m = bersih.match(/SRP-\d+/i);
    const kode = (m ? m[0] : bersih).toLowerCase();
    return data.barang.find((b: any) => String(b.kode_barang ?? "").toLowerCase() === kode) ?? null;
  }
  function berhenti() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    streamRef.current?.getTracks?.().forEach((t: any) => t.stop());
    streamRef.current = null;
  }
  function ketemu(teks: string) {
    const b = cariBarang(teks);
    if (b) { berhenti(); setHasil(b); setTidakKetemu(""); }
    else setTidakKetemu(`Kode "${String(teks).trim()}" tidak ditemukan di inventaris.`);
  }
  async function mulai() {
    setHasil(null); setTidakKetemu("");
    const BD = (window as any).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Kamera tidak tersedia di browser ini. Ketik kode barang di bawah.");
      return;
    }
    if (!BD) {
      setStatus("Browser ini belum mendukung scan QR. Pakai Chrome di HP, atau ketik kode barang di bawah.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      const detektor = new BD({ formats: ["qr_code"] });
      setStatus("Arahkan kamera ke label QR barang...");
      timerRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detektor.detect(videoRef.current);
          if (codes?.length) ketemu(codes[0].rawValue);
        } catch { /* frame belum siap */ }
      }, 350);
    } catch {
      setStatus("Kamera tidak bisa dibuka. Izinkan akses kamera untuk situs ini, atau ketik kode barang di bawah.");
    }
  }
  useEffect(() => { mulai(); return berhenti; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const baris: [string, any][] = hasil ? [
    ["Kode barang", hasil.kode_barang ?? "-"],
    ["Kategori", hasil.kategori],
    ["Merk/Tipe", hasil.merk_tipe ?? "-"],
    ["Jumlah", `${hasil.jumlah} ${hasil.satuan}`],
    ["Kondisi", hasil.kondisi],
    ["Ruangan", namaRuangan(hasil.ruangan_id)],
    ["Sumber dana", hasil.sumber_dana ?? "-"],
    ["Tahun perolehan", hasil.tahun_perolehan ?? "-"],
    ["Harga per unit", rp(hasil.harga)],
    ["Keterangan", hasil.keterangan ?? "-"],
  ] : [];

  return (
    <div className="modalShade" role="dialog" aria-modal="true" aria-label="Scan QR barang">
      <div className="studentModal" style={{ maxWidth: 480, width: "100%" }}>
        <div className="titleRow">
          <h2><ScanLine size={19} /> {mode === "pinjam" ? "Pinjam Barang via Scan QR" : "Scan QR Barang"}</h2>
          <button className="iconBtn" onClick={() => { berhenti(); onTutup(); }} aria-label="Tutup"><X size={17} /></button>
        </div>
        {!hasil ? (
          <>
            <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#111", aspectRatio: "4/3" }}>
              <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              <div aria-hidden style={{ position: "absolute", inset: "18% 22%", border: "3px solid rgba(255,255,255,.85)", borderRadius: 16 }} />
            </div>
            <p className="muted" style={{ margin: "10px 0 0" }}><Camera size={14} /> {status}</p>
            {tidakKetemu && <p className="notice" role="alert" style={{ marginTop: 10 }}>{tidakKetemu}</p>}
            <form className="toolbar" style={{ marginTop: 12, gap: 8 }}
              onSubmit={(e) => { e.preventDefault(); if (kodeManual.trim()) ketemu(kodeManual); }}>
              <label style={{ flex: 1 }}>
                <span className="muted">Atau ketik kode barang</span>
                <input value={kodeManual} onChange={(e) => setKodeManual(e.target.value)} placeholder="mis. SRP-0001" />
              </label>
              <button className="primary" type="submit" style={{ alignSelf: "flex-end" }}>Cari</button>
            </form>
          </>
        ) : (
          <>
            {hasil.foto_url && (
              <img src={fotoSrc(hasil.foto_url, 640)} alt="" referrerPolicy="no-referrer"
                style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 14 }} />
            )}
            <h3 style={{ margin: "10px 0 6px", fontSize: 18 }}>{hasil.nama}</h3>
            <div>
              {baris.map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  <span className="muted">{k}</span><b style={{ textAlign: "right" }}>{v}</b>
                </div>
              ))}
            </div>
            {mode === "pinjam" && sedangDipinjam.length > 0 && (
              <div className="notice" style={{ marginTop: 12 }}>
                <b>Sedang dipinjam:</b>
                {sedangDipinjam.map((x: any) => (
                  <div key={x.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 8 }}>
                    <span>{x.nama_peminjam} ({x.jumlah}) sejak {tglId(x.tanggal_pinjam)}
                      {x.rencana_kembali ? `, rencana kembali ${tglId(x.rencana_kembali)}` : ""}</span>
                    <button className="primary" style={{ flex: "none", padding: "7px 12px", fontSize: 13 }}
                      onClick={() => kembalikanScan(x)}>Kembalikan</button>
                  </div>
                ))}
              </div>
            )}
            {mode === "pinjam" && (
              <form onSubmit={simpanPinjam} style={{ marginTop: 14 }}>
                <div className="formGrid">
                  <label className="field fullSpan"><span className="muted">Nama peminjam *</span>
                    <input required value={pinjam.nama_peminjam} placeholder="Nama guru/siswa yang meminjam"
                      onChange={(e) => setPinjam({ ...pinjam, nama_peminjam: e.target.value })} /></label>
                  <label className="field"><span className="muted">Jumlah</span>
                    <input type="number" min="1" value={pinjam.jumlah}
                      onChange={(e) => setPinjam({ ...pinjam, jumlah: e.target.value })} /></label>
                  <label className="field"><span className="muted">Rencana kembali</span>
                    <input type="date" value={pinjam.rencana_kembali}
                      onChange={(e) => setPinjam({ ...pinjam, rencana_kembali: e.target.value })} /></label>
                  <label className="field fullSpan"><span className="muted">Keperluan</span>
                    <input value={pinjam.keperluan} placeholder="mis. Pembelajaran IPA kelas 8A"
                      onChange={(e) => setPinjam({ ...pinjam, keperluan: e.target.value })} /></label>
                </div>
                {tidakKetemu && <p className="notice" role="alert" style={{ marginTop: 10 }}>{tidakKetemu}</p>}
                <div className="rowActions" style={{ flexWrap: "wrap", marginTop: 12, gap: 8 }}>
                  <button className="secondary" type="button" onClick={mulai}><ScanLine size={15} /> Scan Barang Lain</button>
                  <button className="primary" type="submit" disabled={menyimpan}>
                    <ArrowLeftRight size={15} /> {menyimpan ? "Menyimpan..." : "Simpan Peminjaman"}</button>
                </div>
              </form>
            )}
            {mode !== "pinjam" && (
            <div className="rowActions" style={{ flexWrap: "wrap", marginTop: 14, gap: 8 }}>
              <button className="secondary" onClick={() => onAksi("pinjam", hasil)}><ArrowLeftRight size={15} /> Pinjamkan</button>
              <button className="secondary" onClick={() => onAksi("perbaikan", hasil)}><Wrench size={15} /> Laporkan Perbaikan</button>
              <button className="secondary" onClick={() => onAksi("edit", hasil)}><Pencil size={15} /> Edit Barang</button>
              <button className="primary" onClick={mulai}><ScanLine size={15} /> Scan Lagi</button>
            </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}


/* Foto: upload langsung (kompres otomatis) atau tempel link Google Drive */
function FotoField({ label, folder, form, setForm, setMsg }: any) {
  const [mengunggah, setMengunggah] = useState(false);
  async function unggah(file: File) {
    setMengunggah(true);
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("gambar"));
        img.src = url;
      });
      const maks = 1280;
      const skala = Math.min(1, maks / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * skala));
      c.height = Math.max(1, Math.round(img.height * skala));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.8));
      if (!blob) throw new Error("gambar");
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await db.storage.from("sarpras").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = db.storage.from("sarpras").getPublicUrl(path);
      setForm((f: any) => ({ ...f, foto_url: data.publicUrl }));
      setMsg(`Foto terunggah (terkompres jadi ${Math.max(1, Math.round(blob.size / 1024))} KB). Jangan lupa klik Simpan.`);
    } catch (e: any) {
      setMsg(`Gagal mengunggah foto: ${e?.message ?? e}. Pastikan SQL bucket sarpras sudah dijalankan sekali di Supabase.`);
    } finally {
      setMengunggah(false);
    }
  }
  return (
    <div className="field fullSpan">
      <span className="muted">{label}</span>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        {form.foto_url ? (
          <img src={fotoSrc(form.foto_url, 160)} alt="" referrerPolicy="no-referrer"
            style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12 }} />
        ) : (
          <span className="avatar" aria-hidden><ImagePlus size={20} /></span>
        )}
        <label className="secondary" style={{ cursor: mengunggah ? "wait" : "pointer", padding: "8px 12px", fontSize: 13 }}>
          <Camera size={15} /> {mengunggah ? "Mengunggah..." : form.foto_url ? "Ganti Foto" : "Foto / Upload"}
          <input type="file" accept="image/*" capture="environment" hidden disabled={mengunggah}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) unggah(f); e.target.value = ""; }} />
        </label>
        {form.foto_url && (
          <button type="button" className="ghost" style={{ padding: "8px 10px", fontSize: 13 }}
            onClick={() => setForm((f: any) => ({ ...f, foto_url: "" }))}>Hapus foto</button>
        )}
      </div>
      <input value={form.foto_url ?? ""} placeholder="atau tempel link Google Drive (siapa saja yang memiliki link)"
        onChange={(e) => setForm((f: any) => ({ ...f, foto_url: e.target.value }))} />
    </div>
  );
}


/* ================= Stock Opname ================= */
function Opname({ data, setMsg, namaRuangan }: any) {
  const [fRuangan, setFRuangan] = useState("");
  const [dicek, setDicek] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem("sarpras-opname") || "{}"); } catch { return {}; }
  });
  const [kode, setKode] = useState("");
  const [memindai, setMemindai] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<any>(null);
  const timerRef = useRef<any>(null);

  const daftar = data.barang.filter((b: any) => !fRuangan || b.ruangan_id === fRuangan);
  const sudah = daftar.filter((b: any) => dicek[b.id]);
  const belum = daftar.filter((b: any) => !dicek[b.id]);

  function simpanDicek(baru: Record<string, string>) {
    setDicek(baru);
    try { localStorage.setItem("sarpras-opname", JSON.stringify(baru)); } catch { /* abaikan */ }
  }
  function tandai(teks: string) {
    const m = String(teks || "").match(/SRP-\d+/i);
    const k = (m ? m[0] : String(teks || "").trim()).toLowerCase();
    const b = data.barang.find((x: any) => String(x.kode_barang ?? "").toLowerCase() === k);
    if (!b) { setMsg(`Kode "${String(teks).trim()}" tidak ditemukan di inventaris.`); return; }
    if (dicek[b.id]) { setMsg(`${b.nama} (${b.kode_barang}) sudah dicek sebelumnya.`); return; }
    simpanDicek({ ...dicek, [b.id]: new Date().toISOString() });
    setMsg(`✓ ${b.nama} (${b.kode_barang}) — ${namaRuangan(b.ruangan_id)} tercatat ada.`);
    setKode("");
  }
  function berhenti() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    streamRef.current?.getTracks?.().forEach((t: any) => t.stop());
    streamRef.current = null; setMemindai(false);
  }
  async function mulaiScan() {
    const BD = (window as any).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia || !BD) {
      setMsg("Kamera scan tidak tersedia di browser ini. Ketik kode barangnya.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream; setMemindai(true);
      requestAnimationFrame(async () => {
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      });
    } catch {
      setMsg("Kamera tidak bisa dibuka. Izinkan akses kamera, atau ketik kode barangnya.");
    }
  }
  useEffect(() => berhenti, []);
  // tandai memakai dicek terbaru saat scan berjalan
  const tandaiRef = useRef(tandai);
  tandaiRef.current = tandai;
  useEffect(() => {
    if (!memindai) return;
    const BD = (window as any).BarcodeDetector;
    if (!BD || !videoRef.current) return;
    const detektor = new BD({ formats: ["qr_code"] });
    let terakhirKode = "";
    const t = setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detektor.detect(videoRef.current);
        if (codes?.length && codes[0].rawValue !== terakhirKode) {
          terakhirKode = codes[0].rawValue;
          tandaiRef.current(codes[0].rawValue);
        }
      } catch { /* frame belum siap */ }
    }, 350);
    return () => clearInterval(t);
  }, [memindai]);

  async function exportHasil() {
    const XLSX = await import("xlsx");
    const rows = daftar.map((b: any, i: number) => ({
      No: i + 1, "Kode Barang": b.kode_barang ?? "", Nama: b.nama, Ruangan: namaRuangan(b.ruangan_id),
      Jumlah: b.jumlah, Satuan: b.satuan, Kondisi: b.kondisi,
      "Hasil Opname": dicek[b.id] ? "Ada" : "Belum ketemu",
      "Waktu Cek": dicek[b.id] ? new Date(dicek[b.id]).toLocaleString("id-ID") : "",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Stock Opname");
    XLSX.writeFile(wb, "stock_opname_sarpras.xlsx");
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Stock Opname</h2>
        <div className="rowActions">
          <button className="secondary" onClick={exportHasil}><Download size={15} /> Export Hasil</button>
          <button className="secondary" onClick={() => {
            if (confirm("Mulai opname baru? Tanda cek yang sekarang akan dihapus.")) simpanDicek({});
          }}><RefreshCw size={15} /> Opname Baru</button>
        </div>
      </div>
      <p className="muted">Keliling ruangan sambil scan label QR tiap barang. Barang yang ter-scan ditandai <b>Ada</b>; sisanya tampil sebagai <b>Belum ketemu</b>. Tanda cek tersimpan di perangkat ini.</p>
      <div className="toolbar" style={{ flexWrap: "wrap", gap: 8 }}>
        <label>Ruangan
          <select value={fRuangan} onChange={(e) => setFRuangan(e.target.value)}>
            <option value="">Semua ruangan</option>
            {data.ruangan.map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}
          </select></label>
        <span className="sumChip">{sudah.length} dari {daftar.length} barang sudah dicek</span>
        <span className="sumChip">{belum.length} belum ketemu</span>
      </div>
      <div style={{ height: 10, borderRadius: 999, background: "var(--surface-muted)", overflow: "hidden", margin: "10px 0" }}>
        <div style={{ height: "100%", width: daftar.length ? `${Math.round((sudah.length / daftar.length) * 100)}%` : "0%", background: "var(--accent)", transition: "width .3s" }} />
      </div>
      {memindai ? (
        <>
          <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#111", aspectRatio: "4/3", maxWidth: 480 }}>
            <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div aria-hidden style={{ position: "absolute", inset: "18% 22%", border: "3px solid rgba(255,255,255,.85)", borderRadius: 16 }} />
          </div>
          <p className="muted">Arahkan kamera ke label QR barang satu per satu, kamera tetap menyala.</p>
          <button className="secondary" onClick={berhenti}>Berhenti Scan</button>
        </>
      ) : (
        <button className="primary" onClick={mulaiScan}><ScanLine size={16} /> Mulai Scan Opname</button>
      )}
      <form className="toolbar" style={{ marginTop: 12, gap: 8 }}
        onSubmit={(e) => { e.preventDefault(); if (kode.trim()) tandai(kode); }}>
        <label style={{ flex: 1 }}>
          <span className="muted">Atau ketik kode barang</span>
          <input value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. SRP-0001" />
        </label>
        <button className="primary" type="submit" style={{ alignSelf: "flex-end" }}>Tandai Ada</button>
      </form>

      <h3 style={{ margin: "18px 0 8px" }}>Belum ketemu ({belum.length})</h3>
      <div className="studentTable"><table>
        <thead><tr><th>Kode</th><th>Barang</th><th>Ruangan</th><th>Jumlah</th><th>Kondisi</th><th>Aksi</th></tr></thead>
        <tbody>
          {belum.map((b: any) => (
            <tr key={b.id}>
              <td>{b.kode_barang ?? "-"}</td><td>{b.nama}</td><td>{namaRuangan(b.ruangan_id)}</td>
              <td>{b.jumlah} {b.satuan}</td><td>{b.kondisi}</td>
              <td><button className="secondary" style={{ padding: "6px 10px", fontSize: 12.5 }}
                onClick={() => tandai(b.kode_barang ?? "")}>Tandai Ada</button></td>
            </tr>
          ))}
          {!belum.length && <tr><td colSpan={6} className="muted" style={{ textAlign: "center" }}>
            {daftar.length ? "Semua barang sudah ketemu. Opname selesai." : "Belum ada barang di pilihan ini."}</td></tr>}
        </tbody>
      </table></div>

      <h3 style={{ margin: "18px 0 8px" }}>Sudah dicek ({sudah.length})</h3>
      <div className="studentTable"><table>
        <thead><tr><th>Kode</th><th>Barang</th><th>Ruangan</th><th>Waktu cek</th><th>Aksi</th></tr></thead>
        <tbody>
          {sudah.map((b: any) => (
            <tr key={b.id}>
              <td>{b.kode_barang ?? "-"}</td><td>{b.nama}</td><td>{namaRuangan(b.ruangan_id)}</td>
              <td>{new Date(dicek[b.id]).toLocaleString("id-ID")}</td>
              <td><button className="ghost" style={{ padding: "6px 10px", fontSize: 12.5 }}
                onClick={() => { const baru = { ...dicek }; delete baru[b.id]; simpanDicek(baru); }}>Batalkan</button></td>
            </tr>
          ))}
          {!sudah.length && <tr><td colSpan={5} className="muted" style={{ textAlign: "center" }}>Belum ada barang yang dicek.</td></tr>}
        </tbody>
      </table></div>
    </section>
  );
}

/* ================= Dashboard ================= */
function Dashboard({ data, namaBarang, keBagian, aktif }: any) {
  const totalUnit = data.barang.reduce((s: number, b: any) => s + (Number(b.jumlah) || 0), 0);
  const perKondisi = (k: string) =>
    data.barang.filter((b: any) => b.kondisi === k).reduce((s: number, b: any) => s + (Number(b.jumlah) || 0), 0);
  const belumKembali = data.peminjaman.filter((p: any) => !p.tanggal_kembali);
  const terlambat = belumKembali.filter((p: any) => p.rencana_kembali && p.rencana_kembali < hariIni());
  const perbaikanJalan = data.perbaikan.filter((p: any) => p.status === "Dilaporkan" || p.status === "Diperbaiki");
  const kartu = [
    { label: "Total barang", nilai: `${data.barang.length} item`, sub: `${totalUnit} unit`, ke: "inventaris", icon: Package, warna: "#dcfce7", teks: "#166534" },
    { label: "Kondisi baik", nilai: `${perKondisi("Baik")} unit`, sub: "siap pakai", ke: "inventaris", icon: CheckCircle2, warna: "#dbeafe", teks: "#1d4ed8" },
    { label: "Rusak ringan", nilai: `${perKondisi("Rusak Ringan")} unit`, sub: "perlu perbaikan", ke: "perbaikan", icon: Wrench, warna: "#fef3c7", teks: "#92400e" },
    { label: "Rusak berat", nilai: `${perKondisi("Rusak Berat")} unit`, sub: "pertimbangkan penghapusan", ke: "penghapusan", icon: Trash2, warna: "#fee2e2", teks: "#991b1b" },
    { label: "Ruangan terdata", nilai: `${data.ruangan.length} ruangan`, sub: "gedung & ruang", ke: "ruangan", icon: DoorOpen, warna: "#ede9fe", teks: "#6d28d9" },
    { label: "Peminjaman belum kembali", nilai: `${belumKembali.length}`, sub: terlambat.length ? `${terlambat.length} terlambat` : "tidak ada yang terlambat", ke: "peminjaman", icon: ArrowLeftRight, warna: "#ffedd5", teks: "#c2410c" },
    { label: "Perbaikan berjalan", nilai: `${perbaikanJalan.length}`, sub: "dilaporkan / diperbaiki", ke: "perbaikan", icon: TriangleAlert, warna: "#fce7f3", teks: "#be185d" },
  ];
  const nilaiAset = data.barang.reduce((t: number, b: any) => t + (Number(b.harga) || 0) * (Number(b.jumlah) || 0), 0);
  const persenBaik = totalUnit ? Math.round((perKondisi("Baik") / totalUnit) * 100) : 0;
  const perKategori = KATEGORI.map((k) => ({
    k, unit: data.barang.filter((b: any) => b.kategori === k).reduce((t: number, b: any) => t + (Number(b.jumlah) || 0), 0),
  })).filter((x) => x.unit > 0).sort((a, b) => b.unit - a.unit);
  const maksKategori = Math.max(1, ...perKategori.map((x) => x.unit));
  const aktivitas = [
    ...data.peminjaman.slice(0, 5).map((p: any) => ({
      tgl: p.tanggal_kembali ?? p.tanggal_pinjam, icon: ArrowLeftRight, warna: "#ffedd5", teks: "#c2410c",
      judul: p.tanggal_kembali ? `${namaBarang(p)} kembali` : `${namaBarang(p)} dipinjam`,
      sub: `${p.nama_peminjam} · ${tglId(p.tanggal_kembali ?? p.tanggal_pinjam)}`,
    })),
    ...data.perbaikan.slice(0, 5).map((p: any) => ({
      tgl: p.tanggal_selesai ?? p.tanggal_lapor, icon: Wrench, warna: "#fef3c7", teks: "#92400e",
      judul: `Perbaikan ${namaBarang(p)} — ${p.status}`,
      sub: `${p.kerusakan} · ${tglId(p.tanggal_selesai ?? p.tanggal_lapor)}`,
    })),
  ].sort((a, b) => String(b.tgl).localeCompare(String(a.tgl))).slice(0, 6);
  return (
    <>
      <section className="sarprasHero">
        <p className="sapa">Assalamu'alaikum, Petugas Sarpras</p>
        <p className="nilaiAset">{nilaiAset ? rp(nilaiAset) : `${data.barang.length} item · ${totalUnit} unit`}</p>
        <p className="subHero">{nilaiAset ? "Total nilai aset terdata" : "Total barang terdata"} · {data.ruangan.length} ruangan · {belumKembali.length} sedang dipinjam{terlambat.length ? ` (${terlambat.length} terlambat)` : ""}</p>
        <div className="barBaik"><i style={{ width: `${persenBaik}%` }} /></div>
        <div className="ketBar"><span>Kondisi baik {persenBaik}%</span><span>{perKondisi("Baik")} dari {totalUnit} unit</span></div>
      </section>
      <div className="sarprasKartu">
        {kartu.map((k) => (
          <button key={k.label} className="panel sarprasCard" style={{ cursor: aktif(k.ke) ? "pointer" : "default" }}
            onClick={() => aktif(k.ke) && keBagian(k.ke)}>
            <span className="ikonKartu" style={{ background: k.warna, color: k.teks }}><k.icon size={19} /></span>
            <p className="muted lbl">{k.label}</p>
            <p className="nil">{k.nilai}</p>
            <p className="muted sub">{k.sub}</p>
          </button>
        ))}
      </div>

      {perKategori.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panelHead"><h2><TrendingUp size={18} /> Barang per Kategori</h2></div>
          {perKategori.map((x) => (
            <div key={x.k} className="sarprasBaris">
              <span style={{ width: 130, flex: "none" }}>{x.k}</span>
              <span className="sarprasBatang"><i style={{ width: `${Math.round((x.unit / maksKategori) * 100)}%` }} /></span>
              <b style={{ width: 64, textAlign: "right", flex: "none" }}>{x.unit} unit</b>
            </div>
          ))}
        </section>
      )}

      {aktivitas.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panelHead"><h2><History size={18} /> Aktivitas Terakhir</h2></div>
          {aktivitas.map((a, i) => (
            <div key={i} className="sarprasBaris">
              <span className="ikonKartu" style={{ background: a.warna, color: a.teks, width: 34, height: 34, borderRadius: 10, display: "grid", placeItems: "center", flex: "none" }}><a.icon size={16} /></span>
              <span style={{ flex: 1, minWidth: 0 }}><b>{a.judul}</b><br /><span className="muted">{a.sub}</span></span>
            </div>
          ))}
        </section>
      )}

      {terlambat.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panelHead"><h2><TriangleAlert size={18} /> Peminjaman terlambat</h2></div>
          <div className="studentTable"><table>
            <thead><tr><th>Peminjam</th><th>Barang</th><th>Pinjam</th><th>Rencana kembali</th></tr></thead>
            <tbody>
              {terlambat.map((p: any) => (
                <tr key={p.id}><td>{p.nama_peminjam}</td><td>{namaBarang(p)} ({p.jumlah})</td>
                  <td>{tglId(p.tanggal_pinjam)}</td><td>{tglId(p.rencana_kembali)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}

      {perbaikanJalan.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panelHead"><h2><Wrench size={18} /> Perbaikan terbaru</h2></div>
          <div className="studentTable"><table>
            <thead><tr><th>Barang</th><th>Kerusakan</th><th>Tanggal lapor</th><th>Status</th></tr></thead>
            <tbody>
              {perbaikanJalan.slice(0, 8).map((p: any) => (
                <tr key={p.id}><td>{namaBarang(p)}</td><td>{p.kerusakan}</td>
                  <td>{tglId(p.tanggal_lapor)}</td><td><span className="statusPill">{p.status}</span></td></tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}
      {!data.barang.length && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="empty"><b>Belum ada data sarpras</b>
            <p>Mulai dari menu Inventaris Barang dan Ruangan, atau import Excel inventaris yang sudah ada.</p></div>
        </section>
      )}
    </>
  );
}

/* ================= Inventaris Barang ================= */
const BARANG_KOSONG = {
  kode_barang: "", nama: "", kategori: "Mebel", merk_tipe: "", jumlah: "1", satuan: "unit",
  kondisi: "Baik", ruangan_id: "", sumber_dana: "", tahun_perolehan: "", harga: "",
  foto_url: "", keterangan: "",
};

function Inventaris({ data, load, setMsg, namaRuangan, aksiBarang, setAksiBarang, bukaScan }: any) {
  const [q, setQ] = useState("");
  const [fKategori, setFKategori] = useState("");
  const [fKondisi, setFKondisi] = useState("");
  const [fRuangan, setFRuangan] = useState("");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>(BARANG_KOSONG);
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const F = pembuatField(form, setForm);

  const shown = useMemo(() => data.barang.filter((b: any) => {
    const cocokQ = !q || `${b.kode_barang ?? ""} ${b.nama} ${b.merk_tipe ?? ""}`.toLowerCase().includes(q.toLowerCase());
    return cocokQ && (!fKategori || b.kategori === fKategori) && (!fKondisi || b.kondisi === fKondisi)
      && (!fRuangan || b.ruangan_id === fRuangan);
  }), [data.barang, q, fKategori, fKondisi, fRuangan]);

  function kodeOtomatis() {
    const dipakai = new Set(data.barang.map((b: any) => b.kode_barang));
    let n = data.barang.length + 1;
    while (dipakai.has(`SRP-${String(n).padStart(4, "0")}`)) n++;
    return `SRP-${String(n).padStart(4, "0")}`;
  }
  function openNew() { setEditId(null); setForm({ ...BARANG_KOSONG, kode_barang: kodeOtomatis() }); setModal(true); }
  useEffect(() => {
    if (aksiBarang?.jenis === "edit") { openEdit(aksiBarang.barang); setAksiBarang(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aksiBarang]);
  function openEdit(b: any) {
    setEditId(b.id);
    const f: any = { ...BARANG_KOSONG };
    Object.keys(f).forEach((k) => { if (b[k] != null) f[k] = String(b[k]); });
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const payload: any = {
      kode_barang: form.kode_barang.trim() || kodeOtomatis(),
      nama: form.nama.trim(), kategori: form.kategori, merk_tipe: form.merk_tipe.trim() || null,
      jumlah: Math.max(0, parseInt(form.jumlah) || 0), satuan: form.satuan.trim() || "unit",
      kondisi: form.kondisi, ruangan_id: form.ruangan_id || null,
      sumber_dana: form.sumber_dana || null,
      tahun_perolehan: form.tahun_perolehan ? parseInt(form.tahun_perolehan) : null,
      harga: form.harga ? Number(String(form.harga).replace(/[^\d.]/g, "")) : null,
      foto_url: form.foto_url.trim() || null, keterangan: form.keterangan.trim() || null,
    };
    const res = editId
      ? await db.from("sarpras_barang").update(payload).eq("id", editId)
      : await db.from("sarpras_barang").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    setModal(false); setMsg(editId ? "Barang diperbarui." : "Barang ditambahkan."); load();
  }
  async function hapus(b: any) {
    if (!confirm(`Hapus barang "${b.nama}" (${b.kode_barang ?? "-"}) dari inventaris?`)) return;
    const { error } = await db.from("sarpras_barang").delete().eq("id", b.id);
    if (error) return setMsg(pesanError(error));
    setMsg("Barang dihapus."); load();
  }

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const rows = shown.map((b: any, i: number) => ({
      No: i + 1, "Kode Barang": b.kode_barang ?? "", Nama: b.nama, Kategori: b.kategori,
      "Merk/Tipe": b.merk_tipe ?? "", Jumlah: b.jumlah, Satuan: b.satuan, Kondisi: b.kondisi,
      Ruangan: namaRuangan(b.ruangan_id), "Sumber Dana": b.sumber_dana ?? "",
      "Tahun Perolehan": b.tahun_perolehan ?? "", Harga: b.harga ?? "",
      "Link Foto": b.foto_url ?? "", Keterangan: b.keterangan ?? "",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Inventaris");
    XLSX.writeFile(wb, "inventaris_sarpras.xlsx");
  }

  function cetakLabel() {
    const daftar = pilih.size ? shown.filter((b: any) => pilih.has(b.id)) : shown;
    if (!daftar.length) return setMsg("Tidak ada barang untuk dicetak labelnya.");
    const body = `<div style="display:flex;flex-wrap:wrap;gap:6mm">` + daftar.map((b: any) => `
      <div style="width:58mm;border:1px solid #999;border-radius:3mm;padding:3mm;text-align:center;page-break-inside:avoid">
        ${qrSvg(b.kode_barang ? `${window.location.origin}/pinjam?kode=${encodeURIComponent(b.kode_barang)}` : b.nama, "30mm")}
        <div style="font-weight:bold;font-size:11pt">${esc(b.kode_barang ?? "-")}</div>
        <div style="font-size:10pt">${esc(b.nama)}</div>
        <div style="font-size:9pt;color:#444">${esc(namaRuangan(b.ruangan_id))} · MTs Al-Qodiri I Jember</div>
        <div style="font-size:8.5pt;color:#444">Scan untuk pinjam / kembalikan</div>
      </div>`).join("") + `</div>`;
    bukaCetak("Label QR Barang Sarpras", body, "", false);
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Inventaris Barang</h2>
        <div className="rowActions">
          <button className="secondary" onClick={bukaScan}><ScanLine size={16} /> Scan QR</button>
          <button className="secondary" onClick={() => setImportOpen(true)}><Upload size={16} /> Import Excel</button>
          <button className="secondary" onClick={exportExcel}><Download size={16} /> Export</button>
          <button className="secondary" onClick={cetakLabel}><QrCode size={16} /> Label QR{pilih.size ? ` (${pilih.size})` : ""}</button>
          <button className="primary" onClick={openNew}><Plus size={16} /> Tambah Barang</button>
        </div>
      </div>

      <div className="toolbar" style={{ flexWrap: "wrap", gap: 8 }}>
        <label style={{ flex: "1 1 200px" }}>
          <span className="muted"><Search size={14} /> Cari kode/nama/merk</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari barang..." />
        </label>
        <label>Kategori
          <select value={fKategori} onChange={(e) => setFKategori(e.target.value)}>
            <option value="">Semua kategori</option>
            {KATEGORI.map((k) => <option key={k} value={k}>{k}</option>)}
          </select></label>
        <label>Kondisi
          <select value={fKondisi} onChange={(e) => setFKondisi(e.target.value)}>
            <option value="">Semua kondisi</option>
            {KONDISI.map((k) => <option key={k} value={k}>{k}</option>)}
          </select></label>
        <label>Ruangan
          <select value={fRuangan} onChange={(e) => setFRuangan(e.target.value)}>
            <option value="">Semua ruangan</option>
            {data.ruangan.map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}
          </select></label>
        <span className="sumChip">{shown.length} item · {shown.reduce((s: number, b: any) => s + (Number(b.jumlah) || 0), 0)} unit</span>
      </div>

      <div className="studentTable tabelDesktop"><table>
        <thead><tr>
          <th style={{ width: 36 }}>
            <input type="checkbox" aria-label="Pilih semua yang tampil"
              checked={shown.length > 0 && shown.every((b: any) => pilih.has(b.id))}
              onChange={(e) => setPilih(e.target.checked ? new Set(shown.map((b: any) => b.id)) : new Set())} />
          </th>
          <th>Barang</th><th>Kategori</th><th>Jumlah</th><th>Kondisi</th><th>Ruangan</th><th>Sumber/Tahun</th><th>Aksi</th>
        </tr></thead>
        <tbody>
          {shown.map((b: any) => (
            <tr key={b.id}>
              <td><input type="checkbox" aria-label={`Pilih ${b.nama}`} checked={pilih.has(b.id)}
                onChange={() => setPilih((s) => { const n = new Set(s); n.has(b.id) ? n.delete(b.id) : n.add(b.id); return n; })} /></td>
              <td>
                <div className="studentName">
                  <span className="avatar" style={{ overflow: "hidden" }}>
                    {b.foto_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={fotoSrc(b.foto_url, 80)} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <Package size={17} />}
                  </span>
                  <div><b>{b.nama}</b><small>{b.kode_barang ?? "-"}{b.merk_tipe ? ` · ${b.merk_tipe}` : ""}</small></div>
                </div>
              </td>
              <td>{b.kategori}</td>
              <td>{b.jumlah} {b.satuan}</td>
              <td><span className="statusPill">{b.kondisi}</span></td>
              <td>{namaRuangan(b.ruangan_id)}</td>
              <td>{b.sumber_dana ?? "-"}{b.tahun_perolehan ? ` / ${b.tahun_perolehan}` : ""}</td>
              <td><div className="rowActions">
                <button className="editBtn" onClick={() => openEdit(b)} title="Edit" aria-label={`Edit ${b.nama}`}><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(b)} title="Hapus" aria-label={`Hapus ${b.nama}`}><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={8} className="emptyRow">Belum ada barang yang cocok.</td></tr>}
        </tbody>
      </table></div>

      <div className="kartuHp">
        {shown.map((b: any) => (
          <div key={b.id} className="kartuItem">
            <div className="kepala">
              <span className="jempol">
                {b.foto_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={fotoSrc(b.foto_url, 120)} alt="" referrerPolicy="no-referrer" />
                  : <Package size={22} />}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{b.nama}</b> <span className="statusPill">{b.kondisi}</span>
                <div className="muted" style={{ marginTop: 3 }}>
                  {b.kode_barang ?? "-"}{b.merk_tipe ? ` · ${b.merk_tipe}` : ""} · {b.kategori}<br />
                  {b.jumlah} {b.satuan} · {namaRuangan(b.ruangan_id)}
                </div>
              </div>
              <input type="checkbox" aria-label={`Pilih ${b.nama}`} checked={pilih.has(b.id)}
                onChange={() => setPilih((s) => { const n = new Set(s); n.has(b.id) ? n.delete(b.id) : n.add(b.id); return n; })} />
            </div>
            <div className="rowActions" style={{ marginTop: 9 }}>
              <button className="secondary" onClick={() => openEdit(b)}><Pencil size={14} /> Edit</button>
              <button className="secondary" onClick={() => hapus(b)}><Trash2 size={14} /> Hapus</button>
            </div>
          </div>
        ))}
        {!shown.length && <p className="muted">Belum ada barang yang cocok.</p>}
      </div>

      {modal && (
        <Modal judul={editId ? "Edit Barang" : "Tambah Barang"} eyebrow="INVENTARIS SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            {F("Kode Barang (kosong = otomatis)", "kode_barang")}
            {F("Nama Barang", "nama", "text", false, true)}
            <Pilihan label="Kategori" name="kategori" form={form} setForm={setForm} opsi={KATEGORI} />
            {F("Merk/Tipe", "merk_tipe")}
            {F("Jumlah", "jumlah", "number")}
            {F("Satuan", "satuan")}
            <Pilihan label="Kondisi" name="kondisi" form={form} setForm={setForm} opsi={KONDISI} />
            <Pilihan label="Ruangan" name="ruangan_id" form={form} setForm={setForm} kosongLabel="— belum ditempatkan —"
              opsi={data.ruangan.map((r: any) => ({ value: r.id, label: r.nama }))} />
            <Pilihan label="Sumber Dana" name="sumber_dana" form={form} setForm={setForm} kosongLabel="—" opsi={SUMBER_DANA} />
            {F("Tahun Perolehan", "tahun_perolehan", "number")}
            {F("Harga per unit (Rp)", "harga", "number")}
            <FotoField label="Foto barang" folder="barang" form={form} setForm={setForm} setMsg={setMsg} />
            {F("Keterangan", "keterangan", "text", true)}
          </div>
        </Modal>
      )}
      {importOpen && <ImportBarang data={data} load={load} setMsg={setMsg} onClose={() => setImportOpen(false)} />}
    </section>
  );
}

function ImportBarang({ data, load, setMsg, onClose }: any) {
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const norm = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const contoh = [{
      "Kode Barang": "SRP-0001", Nama: "Meja Siswa", Kategori: "Mebel", "Merk/Tipe": "Kayu",
      Jumlah: 30, Satuan: "unit", Kondisi: "Baik", Ruangan: "Ruang Kelas 7A",
      "Sumber Dana": "BOS", "Tahun Perolehan": 2024, Harga: 350000, "Link Foto": "", Keterangan: "",
    }];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(contoh), "Inventaris");
    XLSX.writeFile(wb, "template_inventaris_sarpras.xlsx");
  }

  async function baca(file: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    let h = -1;
    for (let i = 0; i < Math.min(aoa.length, 10); i++) {
      if ((aoa[i] ?? []).map(norm).includes("nama")) { h = i; break; }
    }
    if (h < 0) return setMsg("Kolom Nama tidak ditemukan di file Excel.");
    const head = (aoa[h] ?? []).map(norm);
    const idx = (n: string) => head.indexOf(n);
    const out: any[] = [];
    for (const c of aoa.slice(h + 1)) {
      const nama = String(c[idx("nama")] ?? "").trim();
      if (!nama) continue;
      const ruanganNama = String(c[idx("ruangan")] ?? "").trim();
      const ruangan = data.ruangan.find((r: any) => r.nama.toLowerCase() === ruanganNama.toLowerCase());
      const ambil = (n: string) => { const v = c[idx(n)]; return v === "" || v == null ? null : v; };
      out.push({
        kode_barang: ambil("kodebarang") ? String(ambil("kodebarang")).trim() : null,
        nama,
        kategori: KATEGORI.includes(String(ambil("kategori"))) ? String(ambil("kategori")) : "Lainnya",
        merk_tipe: ambil("merktipe") ? String(ambil("merktipe")) : null,
        jumlah: ambil("jumlah") != null ? parseInt(String(ambil("jumlah"))) || 0 : null,
        satuan: ambil("satuan") ? String(ambil("satuan")) : null,
        kondisi: KONDISI.includes(String(ambil("kondisi"))) ? String(ambil("kondisi")) : null,
        ruangan_id: ruangan?.id ?? null,
        sumber_dana: ambil("sumberdana") ? String(ambil("sumberdana")) : null,
        tahun_perolehan: ambil("tahunperolehan") != null ? parseInt(String(ambil("tahunperolehan"))) || null : null,
        harga: ambil("harga") != null ? Number(String(ambil("harga")).replace(/[^\d.]/g, "")) || null : null,
        foto_url: ambil("linkfoto") ? String(ambil("linkfoto")) : null,
        keterangan: ambil("keterangan") ? String(ambil("keterangan")) : null,
        _ruanganNama: ruanganNama,
      });
    }
    setRows(out);
  }

  async function jalankan() {
    setBusy(true);
    const byKode = new Map(data.barang.filter((b: any) => b.kode_barang).map((b: any) => [b.kode_barang, b.id]));
    let baru = 0, ubah = 0, gagal = 0;
    for (const r of rows) {
      const { _ruanganNama, ...payload } = r;
      const bersih = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null && v !== ""));
      const id = r.kode_barang ? byKode.get(r.kode_barang) : null;
      const res = id
        ? await db.from("sarpras_barang").update(bersih).eq("id", id)
        : await db.from("sarpras_barang").insert({ jumlah: 1, satuan: "unit", kondisi: "Baik", ...bersih });
      if (res.error) gagal++; else if (id) ubah++; else baru++;
    }
    setBusy(false); onClose(); load();
    setMsg(`Import selesai: ${baru} barang baru, ${ubah} diperbarui${gagal ? `, ${gagal} gagal` : ""}.`);
  }

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div><p className="eyebrow">IMPORT EXCEL</p><h3>Import Inventaris Barang</h3></div>
          <button type="button" className="iconBtn" onClick={onClose} aria-label="Tutup"><X /></button>
        </div>
        <p className="muted">Kolom: Kode Barang, Nama, Kategori, Merk/Tipe, Jumlah, Satuan, Kondisi, Ruangan (nama ruangan persis seperti di menu Ruangan), Sumber Dana, Tahun Perolehan, Harga, Link Foto, Keterangan. Kode barang yang sudah ada akan diperbarui; sel kosong tidak menimpa data lama.</p>
        <div className="rowActions" style={{ flexWrap: "wrap" }}>
          <button className="secondary" onClick={unduhTemplate}><Download size={16} /> Unduh template</button>
          <label className="secondary" style={{ cursor: "pointer" }}>
            <Upload size={16} /> Pilih file Excel
            <input type="file" accept=".xlsx,.xls" hidden onChange={(e) => e.target.files?.[0] && baca(e.target.files[0])} />
          </label>
        </div>
        {rows.length > 0 && (
          <>
            <p><b>{rows.length} baris</b> siap diimpor. Pratinjau 8 pertama:</p>
            <div className="studentTable"><table>
              <thead><tr><th>Kode</th><th>Nama</th><th>Jumlah</th><th>Ruangan</th></tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => (
                <tr key={i}><td>{r.kode_barang ?? "(baru)"}</td><td>{r.nama}</td><td>{r.jumlah ?? "-"}</td>
                  <td>{r._ruanganNama || "-"}{r._ruanganNama && !r.ruangan_id ? " (tidak ditemukan)" : ""}</td></tr>
              ))}</tbody>
            </table></div>
            <div className="rowActions" style={{ justifyContent: "flex-end", marginTop: 12 }}>
              <button className="secondary" onClick={onClose}>Batal</button>
              <button className="primary" disabled={busy} onClick={jalankan}>{busy ? "Mengimpor..." : `Import ${rows.length} baris`}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


function ImportRuangan({ data, load, setMsg, onClose }: any) {
  const [rows, setRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const norm = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

  async function unduhTemplate() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const contoh = [
      { "Nama Ruangan": "Ruang Kelas 7A", Jenis: "Ruang Kelas", "Gedung/Lantai": "Gedung A / Lantai 1", "Luas (m2)": 56, "Kapasitas (orang)": 32, "Penanggung Jawab": "Nama Wali Kelas", Kondisi: "Baik", "Ada?": "Ya", Keterangan: "" },
      { "Nama Ruangan": "Perpustakaan", Jenis: "Perpustakaan", "Gedung/Lantai": "", "Luas (m2)": "", "Kapasitas (orang)": "", "Penanggung Jawab": "", Kondisi: "Baik", "Ada?": "Ya", Keterangan: "" },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(contoh), "Ruangan");
    XLSX.writeFile(wb, "template_ruangan_sarpras.xlsx");
  }

  async function baca(file: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    // cari sheet yang punya kolom Nama Ruangan (file daftar ruangan: sheet 1_Ruangan)
    for (const namaSheet of wb.SheetNames) {
      const ws = wb.Sheets[namaSheet];
      const aoa: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
      let h = -1;
      for (let i = 0; i < Math.min(aoa.length, 10); i++) {
        const kepala = (aoa[i] ?? []).map(norm);
        if (kepala.includes("namaruangan") || kepala.includes("nama")) { h = i; break; }
      }
      if (h < 0) continue;
      const head = (aoa[h] ?? []).map(norm);
      const idx = (...ns: string[]) => { for (const n of ns) { const k = head.indexOf(n); if (k >= 0) return k; } return -1; };
      const ambil = (c: any[], ...ns: string[]) => {
        const k = idx(...ns); const v = k >= 0 ? c[k] : "";
        return v === "" || v == null ? null : v;
      };
      const out: any[] = [];
      for (const c of aoa.slice(h + 1)) {
        const nama = String(ambil(c, "namaruangan", "nama") ?? "").trim();
        if (!nama) continue;
        const ada = String(ambil(c, "ada") ?? "").trim().toLowerCase();
        if (ada === "tidak" || ada === "no" || ada === "belum") continue;
        const jenis = String(ambil(c, "jenis") ?? "").trim();
        const kondisi = String(ambil(c, "kondisi") ?? "").trim();
        out.push({
          nama,
          jenis: JENIS_RUANGAN.includes(jenis) ? jenis : (jenis || null),
          gedung_lantai: ambil(c, "gedunglantai") ? String(ambil(c, "gedunglantai")).trim() : null,
          luas_m2: ambil(c, "luasm2", "luas") != null ? Number(String(ambil(c, "luasm2", "luas")).replace(",", ".")) || null : null,
          kapasitas: ambil(c, "kapasitasorang", "kapasitas") != null ? parseInt(String(ambil(c, "kapasitasorang", "kapasitas"))) || null : null,
          penanggung_jawab: ambil(c, "penanggungjawab") ? String(ambil(c, "penanggungjawab")).trim() : null,
          kondisi: KONDISI.includes(kondisi) ? kondisi : null,
          keterangan: ambil(c, "keterangan") ? String(ambil(c, "keterangan")).trim() : null,
        });
      }
      if (out.length) { setRows(out); return; }
    }
    setRows([]);
    setMsg("Kolom Nama Ruangan tidak ditemukan di file Excel itu.");
  }

  async function jalankan() {
    setBusy(true);
    let baru = 0, ubah = 0, gagal = 0;
    for (const r of rows) {
      const lama = data.ruangan.find((x: any) => x.nama.toLowerCase() === r.nama.toLowerCase());
      const bersih: any = {};
      Object.entries(r).forEach(([k, v]) => { if (v != null && v !== "") bersih[k] = v; });
      const res = lama
        ? await db.from("sarpras_ruangan").update(bersih).eq("id", lama.id)
        : await db.from("sarpras_ruangan").insert({ jenis: "Lainnya", kondisi: "Baik", ...bersih });
      if (res.error) gagal++; else if (lama) ubah++; else baru++;
    }
    setBusy(false); onClose(); load();
    setMsg(`Import ruangan selesai: ${baru} ruangan baru, ${ubah} diperbarui${gagal ? `, ${gagal} gagal` : ""}.`);
  }

  return (
    <div className="modalShade" onMouseDown={onClose}>
      <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalTitle">
          <div><p className="eyebrow">IMPORT EXCEL</p><h3>Import Ruangan & Gedung</h3></div>
          <button type="button" className="iconBtn" onClick={onClose} aria-label="Tutup"><X /></button>
        </div>
        <p className="muted">Kolom: Nama Ruangan, Jenis, Gedung/Lantai, Luas (m2), Kapasitas (orang), Penanggung Jawab, Kondisi, Ada?, Keterangan. Baris dengan Ada? = Tidak dilewati. Nama ruangan yang sudah ada akan diperbarui; sel kosong tidak menimpa data lama. File daftar ruangan dari Muse (sheet 1_Ruangan) bisa langsung dipakai.</p>
        <div className="rowActions" style={{ flexWrap: "wrap" }}>
          <button className="secondary" onClick={unduhTemplate}><Download size={16} /> Unduh template</button>
          <label className="secondary" style={{ cursor: "pointer" }}>
            <Upload size={16} /> Pilih file Excel
            <input type="file" accept=".xlsx,.xls" hidden onChange={(e) => e.target.files?.[0] && baca(e.target.files[0])} />
          </label>
        </div>
        {rows.length > 0 && (
          <>
            <p><b>{rows.length} ruangan</b> siap diimpor. Pratinjau 8 pertama:</p>
            <div className="studentTable"><table>
              <thead><tr><th>Nama Ruangan</th><th>Jenis</th><th>Kondisi</th><th>Status</th></tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => (
                <tr key={i}><td>{r.nama}</td><td>{r.jenis ?? "-"}</td><td>{r.kondisi ?? "-"}</td>
                  <td>{data.ruangan.some((x: any) => x.nama.toLowerCase() === r.nama.toLowerCase()) ? "Perbarui" : "Baru"}</td></tr>
              ))}</tbody>
            </table></div>
            <div className="rowActions" style={{ justifyContent: "flex-end", marginTop: 12 }}>
              <button className="secondary" onClick={onClose}>Batal</button>
              <button className="primary" disabled={busy} onClick={jalankan}>{busy ? "Mengimpor..." : `Import ${rows.length} ruangan`}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ================= Ruangan & Gedung ================= */
const RUANGAN_KOSONG = {
  nama: "", jenis: "Ruang Kelas", gedung_lantai: "", luas_m2: "", kapasitas: "",
  penanggung_jawab: "", kondisi: "Baik", foto_url: "", keterangan: "",
};

function Ruangan({ data, load, setMsg }: any) {
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>(RUANGAN_KOSONG);
  const [detail, setDetail] = useState<any>(null);
  const [importOpen, setImportOpen] = useState(false);
  const F = pembuatField(form, setForm);
  const shown = data.ruangan.filter((r: any) =>
    !q || `${r.nama} ${r.jenis} ${r.penanggung_jawab ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const barangDi = (id: string) => data.barang.filter((b: any) => b.ruangan_id === id);

  function openNew() { setEditId(null); setForm(RUANGAN_KOSONG); setModal(true); }
  function openEdit(r: any) {
    setEditId(r.id);
    const f: any = { ...RUANGAN_KOSONG };
    Object.keys(f).forEach((k) => { if (r[k] != null) f[k] = String(r[k]); });
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const payload: any = {
      nama: form.nama.trim(), jenis: form.jenis,
      gedung_lantai: form.gedung_lantai.trim() || null,
      luas_m2: form.luas_m2 ? Number(form.luas_m2) : null,
      kapasitas: form.kapasitas ? parseInt(form.kapasitas) : null,
      penanggung_jawab: form.penanggung_jawab.trim() || null,
      kondisi: form.kondisi, foto_url: form.foto_url.trim() || null,
      keterangan: form.keterangan.trim() || null,
    };
    const res = editId
      ? await db.from("sarpras_ruangan").update(payload).eq("id", editId)
      : await db.from("sarpras_ruangan").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    setModal(false); setMsg(editId ? "Ruangan diperbarui." : "Ruangan ditambahkan."); load();
  }
  async function hapus(r: any) {
    const n = barangDi(r.id).length;
    if (!confirm(`Hapus ruangan "${r.nama}"?${n ? ` ${n} barang di dalamnya menjadi belum ditempatkan.` : ""}`)) return;
    const { error } = await db.from("sarpras_ruangan").delete().eq("id", r.id);
    if (error) return setMsg(pesanError(error));
    setDetail(null); setMsg("Ruangan dihapus."); load();
  }
  function cetakInventarisRuangan(r: any) {
    const daftar = barangDi(r.id);
    const baris = daftar.map((b: any, i: number) => `<tr>
      <td>${i + 1}</td><td>${esc(b.kode_barang ?? "-")}</td><td>${esc(b.nama)}</td>
      <td>${esc(b.merk_tipe ?? "-")}</td><td style="text-align:center">${b.jumlah} ${esc(b.satuan)}</td>
      <td>${esc(b.kondisi)}</td><td>${esc(b.keterangan ?? "")}</td></tr>`).join("");
    const body = `
      <h3 style="text-align:center;margin:0">DAFTAR INVENTARIS RUANGAN</h3>
      <p style="text-align:center;margin:2px 0 12px"><b>${esc(r.nama)}</b>${r.gedung_lantai ? ` · ${esc(r.gedung_lantai)}` : ""}</p>
      <table border="1" cellspacing="0" cellpadding="5" style="width:100%;border-collapse:collapse;font-size:10.5pt">
        <thead><tr><th>No</th><th>Kode</th><th>Nama Barang</th><th>Merk/Tipe</th><th>Jumlah</th><th>Kondisi</th><th>Keterangan</th></tr></thead>
        <tbody>${baris || `<tr><td colspan="7" style="text-align:center">Belum ada barang</td></tr>`}</tbody>
      </table>
      <div style="display:flex;justify-content:space-between;margin-top:28px">
        <div style="text-align:center">Penanggung Jawab Ruangan<br/><br/><br/><b>${esc(r.penanggung_jawab ?? "........................")}</b></div>
        <div style="text-align:center">${esc(KOTA)}, ${tglId(hariIni())}<br/>Petugas Sarpras<br/><br/><br/><b>........................</b></div>
      </div>`;
    bukaCetak(`Inventaris ${r.nama}`, body);
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Ruangan & Gedung</h2>
        <div className="rowActions">
          <button className="secondary" onClick={() => setImportOpen(true)}><Upload size={16} /> Import Excel</button>
          <button className="primary" onClick={openNew}><Plus size={16} /> Tambah Ruangan</button>
        </div>
      </div>
      <div className="toolbar">
        <label style={{ flex: "1 1 200px" }}><span className="muted"><Search size={14} /> Cari ruangan</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari ruangan..." /></label>
        <span className="sumChip">{shown.length} ruangan</span>
      </div>
      <div className="studentTable"><table>
        <thead><tr><th>Ruangan</th><th>Jenis</th><th>Gedung/Lantai</th><th>Kapasitas</th><th>Penanggung Jawab</th><th>Barang</th><th>Kondisi</th><th>Aksi</th></tr></thead>
        <tbody>
          {shown.map((r: any) => (
            <tr key={r.id}>
              <td>
                <div className="studentName">
                  <span className="avatar" style={{ overflow: "hidden" }}>
                    {r.foto_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={fotoSrc(r.foto_url, 80)} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <DoorOpen size={17} />}
                  </span>
                  <div><b>{r.nama}</b>{r.luas_m2 ? <small>{r.luas_m2} m²</small> : null}</div>
                </div>
              </td>
              <td>{r.jenis}</td><td>{r.gedung_lantai ?? "-"}</td><td>{r.kapasitas ?? "-"}</td>
              <td>{r.penanggung_jawab ?? "-"}</td>
              <td>{barangDi(r.id).length} item</td>
              <td><span className="statusPill">{r.kondisi}</span></td>
              <td><div className="rowActions">
                <button className="editBtn" onClick={() => setDetail(r)} title="Lihat barang" aria-label={`Barang di ${r.nama}`}><Package size={15} /></button>
                <button className="editBtn" onClick={() => cetakInventarisRuangan(r)} title="Cetak inventaris ruangan" aria-label={`Cetak inventaris ${r.nama}`}><Printer size={15} /></button>
                <button className="editBtn" onClick={() => openEdit(r)} title="Edit" aria-label={`Edit ${r.nama}`}><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(r)} title="Hapus" aria-label={`Hapus ${r.nama}`}><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={8} className="emptyRow">Belum ada ruangan terdata.</td></tr>}
        </tbody>
      </table></div>

      {detail && (
        <div className="modalShade" onMouseDown={() => setDetail(null)}>
          <div className="studentModal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div><p className="eyebrow">BARANG DI RUANGAN</p><h3>{detail.nama}</h3></div>
              <button type="button" className="iconBtn" onClick={() => setDetail(null)} aria-label="Tutup"><X /></button>
            </div>
            <div className="studentTable"><table>
              <thead><tr><th>Kode</th><th>Nama Barang</th><th>Jumlah</th><th>Kondisi</th></tr></thead>
              <tbody>
                {barangDi(detail.id).map((b: any) => (
                  <tr key={b.id}><td>{b.kode_barang ?? "-"}</td><td>{b.nama}</td>
                    <td>{b.jumlah} {b.satuan}</td><td><span className="statusPill">{b.kondisi}</span></td></tr>
                ))}
                {!barangDi(detail.id).length && <tr><td colSpan={4} className="emptyRow">Belum ada barang di ruangan ini.</td></tr>}
              </tbody>
            </table></div>
            <div className="rowActions" style={{ justifyContent: "flex-end", marginTop: 12 }}>
              <button className="secondary" onClick={() => cetakInventarisRuangan(detail)}><Printer size={16} /> Cetak daftar inventaris</button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <Modal judul={editId ? "Edit Ruangan" : "Tambah Ruangan"} eyebrow="RUANGAN SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            {F("Nama Ruangan", "nama", "text", false, true)}
            <Pilihan label="Jenis" name="jenis" form={form} setForm={setForm} opsi={JENIS_RUANGAN} />
            {F("Gedung/Lantai", "gedung_lantai")}
            {F("Luas (m²)", "luas_m2", "number")}
            {F("Kapasitas (orang)", "kapasitas", "number")}
            {F("Penanggung Jawab", "penanggung_jawab")}
            <Pilihan label="Kondisi" name="kondisi" form={form} setForm={setForm} opsi={KONDISI} />
            <FotoField label="Foto ruangan" folder="ruangan" form={form} setForm={setForm} setMsg={setMsg} />
            {F("Keterangan", "keterangan", "text", true)}
          </div>
        </Modal>
      )}
      {importOpen && <ImportRuangan data={data} load={load} setMsg={setMsg} onClose={() => setImportOpen(false)} />}
    </section>
  );
}

/* ================= Peminjaman ================= */
function Peminjaman({ data, load, setMsg, namaBarang, aksiBarang, setAksiBarang, bukaScanPinjam }: any) {
  const [filter, setFilter] = useState("semua");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const kosong = { nama_peminjam: "", barang_id: "", jumlah: "1", keperluan: "", tanggal_pinjam: hariIni(), rencana_kembali: "", tanggal_kembali: "", keterangan: "" };
  const [form, setForm] = useState<any>(kosong);
  const F = pembuatField(form, setForm);
  const status = (p: any) => p.tanggal_kembali ? "Kembali" : (p.rencana_kembali && p.rencana_kembali < hariIni() ? "Terlambat" : "Dipinjam");
  const shown = data.peminjaman.filter((p: any) =>
    filter === "semua" || (filter === "belum" && !p.tanggal_kembali) || (filter === "terlambat" && status(p) === "Terlambat"));

  function openNew() { setEditId(null); setForm(kosong); setModal(true); }
  useEffect(() => {
    if (aksiBarang?.jenis === "pinjam") {
      setEditId(null); setForm({ ...kosong, barang_id: aksiBarang.barang.id }); setModal(true); setAksiBarang(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aksiBarang]);
  function openEdit(p: any) {
    setEditId(p.id);
    const f: any = { ...kosong };
    Object.keys(f).forEach((k) => { if (p[k] != null) f[k] = String(p[k]); });
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const barang = data.barang.find((b: any) => b.id === form.barang_id);
    if (barang && !form.tanggal_kembali) {
      const minta = Math.max(1, parseInt(form.jumlah) || 1);
      const tersedia = stokTersedia(barang, data.peminjaman, editId ?? undefined);
      if (minta > tersedia) {
        setMsg(tersedia > 0
          ? `Stok ${barang.nama} yang tersedia hanya ${tersedia} ${barang.satuan}, tidak bisa meminjam ${minta}.`
          : `${barang.nama} sedang habis dipinjam, tidak ada stok tersedia.`);
        return;
      }
    }
    const payload: any = {
      nama_peminjam: form.nama_peminjam.trim(), barang_id: form.barang_id || null,
      nama_barang: barang?.nama ?? null, jumlah: Math.max(1, parseInt(form.jumlah) || 1),
      keperluan: form.keperluan.trim() || null, tanggal_pinjam: form.tanggal_pinjam,
      rencana_kembali: form.rencana_kembali || null, tanggal_kembali: form.tanggal_kembali || null,
      keterangan: form.keterangan.trim() || null,
    };
    const res = editId
      ? await db.from("sarpras_peminjaman").update(payload).eq("id", editId)
      : await db.from("sarpras_peminjaman").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    setModal(false); setMsg("Peminjaman tersimpan."); load();
  }
  async function kembalikan(p: any) {
    const { error } = await db.from("sarpras_peminjaman").update({ tanggal_kembali: hariIni() }).eq("id", p.id);
    if (error) return setMsg(pesanError(error));
    setMsg(`${namaBarang(p)} ditandai kembali hari ini.`); load();
  }
  async function hapus(p: any) {
    if (!confirm(`Hapus catatan peminjaman ${namaBarang(p)} oleh ${p.nama_peminjam}?`)) return;
    const { error } = await db.from("sarpras_peminjaman").delete().eq("id", p.id);
    if (error) return setMsg(pesanError(error));
    setMsg("Catatan peminjaman dihapus."); load();
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Peminjaman Barang</h2>
        <div className="rowActions">
          <button className="secondary" onClick={() => {
            const telat = data.peminjaman.filter((x: any) => !x.tanggal_kembali && x.rencana_kembali && x.rencana_kembali < hariIni());
            if (!telat.length) return setMsg("Tidak ada peminjaman yang terlambat. Semua tepat waktu.");
            const teks = "Assalamu'alaikum, pengingat peminjaman barang e-Sarpras MTs Al-Qodiri I Jember:\n\n" +
              telat.map((x: any, i: number) =>
                `${i + 1}. ${x.nama_peminjam} — ${namaBarang(x)} (${x.jumlah}), pinjam ${tglId(x.tanggal_pinjam)}, rencana kembali ${tglId(x.rencana_kembali)}`).join("\n") +
              "\n\nMohon barangnya segera dikembalikan dan scan QR labelnya untuk mencatat pengembalian. Terima kasih.";
            navigator.clipboard?.writeText(teks);
            setMsg(`Teks pengingat ${telat.length} peminjaman terlambat disalin, siap ditempel ke WhatsApp.`);
          }}><MessageCircle size={16} /> Pengingat Terlambat</button>
          <button className="secondary" onClick={bukaScanPinjam}><ScanLine size={16} /> Pinjam via Scan QR</button>
          <button className="primary" onClick={openNew}><Plus size={16} /> Catat Peminjaman</button>
        </div>
      </div>
      <div className="toolbar" style={{ gap: 8, flexWrap: "wrap" }}>
        {[["semua", "Semua"], ["belum", "Belum kembali"], ["terlambat", "Terlambat"]].map(([v, l]) => (
          <button key={v} className={filter === v ? "primary" : "secondary"} onClick={() => setFilter(v)}>{l}</button>
        ))}
        <span className="sumChip">{shown.length} catatan</span>
      </div>
      <div className="studentTable tabelDesktop"><table>
        <thead><tr><th>Peminjam</th><th>Barang</th><th>Keperluan</th><th>Pinjam</th><th>Rencana Kembali</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          {shown.map((p: any) => (
            <tr key={p.id}>
              <td><b>{p.nama_peminjam}</b></td>
              <td>{namaBarang(p)} ({p.jumlah})</td>
              <td>{p.keperluan ?? "-"}</td>
              <td>{tglId(p.tanggal_pinjam)}</td>
              <td>{tglId(p.rencana_kembali)}</td>
              <td><span className="statusPill">{status(p)}{p.tanggal_kembali ? ` ${tglId(p.tanggal_kembali)}` : ""}</span></td>
              <td><div className="rowActions">
                {!p.tanggal_kembali && (
                  <button className="editBtn" onClick={() => kembalikan(p)} title="Kembalikan hari ini" aria-label="Kembalikan"><CheckCircle2 size={15} /></button>
                )}
                <button className="editBtn" onClick={() => openEdit(p)} title="Edit" aria-label="Edit peminjaman"><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(p)} title="Hapus" aria-label="Hapus peminjaman"><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={7} className="emptyRow">Tidak ada catatan peminjaman.</td></tr>}
        </tbody>
      </table></div>

      <div className="kartuHp">
        {shown.map((p: any) => (
          <div key={p.id} className="kartuItem">
            <b>{namaBarang(p)}</b> <span className="statusPill">{status(p)}{p.tanggal_kembali ? ` ${tglId(p.tanggal_kembali)}` : ""}</span>
            <div className="muted" style={{ marginTop: 4 }}>
              {p.nama_peminjam} · {p.jumlah} unit<br />
              Pinjam {tglId(p.tanggal_pinjam)} · rencana kembali {tglId(p.rencana_kembali)}
              {p.keperluan ? <><br />Keperluan: {p.keperluan}</> : null}
            </div>
            <div className="rowActions" style={{ marginTop: 9 }}>
              {!p.tanggal_kembali && (
                <button className="primary" onClick={() => kembalikan(p)}><CheckCircle2 size={14} /> Kembalikan</button>
              )}
              <button className="secondary" onClick={() => openEdit(p)}><Pencil size={14} /> Edit</button>
              <button className="secondary" onClick={() => hapus(p)}><Trash2 size={14} /> Hapus</button>
            </div>
          </div>
        ))}
        {!shown.length && <p className="muted">Tidak ada catatan peminjaman.</p>}
      </div>

      {modal && (
        <Modal judul={editId ? "Edit Peminjaman" : "Catat Peminjaman"} eyebrow="PEMINJAMAN SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            {F("Nama Peminjam", "nama_peminjam", "text", false, true)}
            <Pilihan label="Barang" name="barang_id" form={form} setForm={setForm} kosongLabel="— pilih barang —"
              opsi={data.barang.map((b: any) => ({ value: b.id, label: `${b.nama} (${b.kode_barang ?? "-"})` }))} />
            {F("Jumlah", "jumlah", "number")}
            {F("Keperluan", "keperluan")}
            {F("Tanggal Pinjam", "tanggal_pinjam", "date")}
            {F("Rencana Kembali", "rencana_kembali", "date")}
            {F("Tanggal Kembali (kosong = belum)", "tanggal_kembali", "date")}
            {F("Keterangan", "keterangan", "text", true)}
          </div>
        </Modal>
      )}
    </section>
  );
}

/* ================= Perbaikan ================= */
function Perbaikan({ data, load, setMsg, namaBarang, aksiBarang, setAksiBarang }: any) {
  const [filter, setFilter] = useState("semua");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const kosong = { barang_id: "", nama_barang: "", kerusakan: "", tanggal_lapor: hariIni(), pelapor: "", status: "Dilaporkan", tanggal_selesai: "", biaya: "", teknisi: "", foto_url: "", keterangan: "", perbaruiKondisi: true };
  const [form, setForm] = useState<any>(kosong);
  const F = pembuatField(form, setForm);
  const shown = data.perbaikan.filter((p: any) => filter === "semua" || p.status === filter);

  function openNew() { setEditId(null); setForm(kosong); setModal(true); }
  useEffect(() => {
    if (aksiBarang?.jenis === "perbaikan") {
      setEditId(null); setForm({ ...kosong, barang_id: aksiBarang.barang.id }); setModal(true); setAksiBarang(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aksiBarang]);
  function openEdit(p: any) {
    setEditId(p.id);
    const f: any = { ...kosong };
    Object.keys(f).forEach((k) => { if (p[k] != null) f[k] = String(p[k]); });
    f.perbaruiKondisi = true;
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const barang = data.barang.find((b: any) => b.id === form.barang_id);
    const payload: any = {
      barang_id: form.barang_id || null,
      nama_barang: barang?.nama ?? (form.nama_barang.trim() || null),
      kerusakan: form.kerusakan.trim(), tanggal_lapor: form.tanggal_lapor,
      pelapor: form.pelapor.trim() || null, status: form.status,
      tanggal_selesai: form.status === "Selesai" ? (form.tanggal_selesai || hariIni()) : (form.tanggal_selesai || null),
      biaya: form.biaya ? Number(String(form.biaya).replace(/[^\d.]/g, "")) : null,
      teknisi: form.teknisi.trim() || null, foto_url: form.foto_url.trim() || null,
      keterangan: form.keterangan.trim() || null,
    };
    const res = editId
      ? await db.from("sarpras_perbaikan").update(payload).eq("id", editId)
      : await db.from("sarpras_perbaikan").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    if (form.status === "Selesai" && form.perbaruiKondisi && form.barang_id) {
      await db.from("sarpras_barang").update({ kondisi: "Baik" }).eq("id", form.barang_id);
    }
    setModal(false); setMsg("Perbaikan tersimpan."); load();
  }
  async function hapus(p: any) {
    if (!confirm(`Hapus laporan perbaikan "${namaBarang(p)} — ${p.kerusakan}"?`)) return;
    const { error } = await db.from("sarpras_perbaikan").delete().eq("id", p.id);
    if (error) return setMsg(pesanError(error));
    setMsg("Laporan perbaikan dihapus."); load();
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Pemeliharaan & Perbaikan</h2>
        <button className="primary" onClick={openNew}><Plus size={16} /> Laporkan Kerusakan</button>
      </div>
      <div className="toolbar" style={{ gap: 8, flexWrap: "wrap" }}>
        {["semua", ...STATUS_PERBAIKAN].map((s) => (
          <button key={s} className={filter === s ? "primary" : "secondary"} onClick={() => setFilter(s)}>
            {s === "semua" ? "Semua" : s}
          </button>
        ))}
        <span className="sumChip">{shown.length} laporan</span>
      </div>
      <div className="studentTable"><table>
        <thead><tr><th>Barang</th><th>Kerusakan</th><th>Lapor</th><th>Pelapor</th><th>Status</th><th>Biaya</th><th>Aksi</th></tr></thead>
        <tbody>
          {shown.map((p: any) => (
            <tr key={p.id}>
              <td><b>{namaBarang(p)}</b></td><td>{p.kerusakan}</td>
              <td>{tglId(p.tanggal_lapor)}</td><td>{p.pelapor ?? "-"}</td>
              <td><span className="statusPill">{p.status}</span></td><td>{rp(p.biaya)}</td>
              <td><div className="rowActions">
                <button className="editBtn" onClick={() => openEdit(p)} title="Edit" aria-label="Edit perbaikan"><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(p)} title="Hapus" aria-label="Hapus perbaikan"><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={7} className="emptyRow">Tidak ada laporan perbaikan.</td></tr>}
        </tbody>
      </table></div>

      {modal && (
        <Modal judul={editId ? "Edit Perbaikan" : "Laporkan Kerusakan"} eyebrow="PERBAIKAN SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            <Pilihan label="Barang (dari inventaris)" name="barang_id" form={form} setForm={setForm} kosongLabel="— ketik manual di bawah —"
              opsi={data.barang.map((b: any) => ({ value: b.id, label: `${b.nama} (${b.kode_barang ?? "-"})` }))} />
            {F("Nama Barang (bila tidak ada di inventaris)", "nama_barang")}
            {F("Kerusakan", "kerusakan", "text", true, true)}
            {F("Tanggal Lapor", "tanggal_lapor", "date")}
            {F("Pelapor", "pelapor")}
            <Pilihan label="Status" name="status" form={form} setForm={setForm} opsi={STATUS_PERBAIKAN} />
            {F("Tanggal Selesai", "tanggal_selesai", "date")}
            {F("Biaya (Rp)", "biaya", "number")}
            {F("Teknisi", "teknisi")}
            <FotoField label="Foto kerusakan" folder="perbaikan" form={form} setForm={setForm} setMsg={setMsg} />
            {F("Keterangan", "keterangan", "text", true)}
            {form.status === "Selesai" && form.barang_id && (
              <label className="fullSpan" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={form.perbaruiKondisi}
                  onChange={(e) => setForm((f: any) => ({ ...f, perbaruiKondisi: e.target.checked }))} />
                Perbarui kondisi barang di inventaris menjadi Baik
              </label>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

/* ================= Pengadaan ================= */
function Pengadaan({ data, load, setMsg }: any) {
  const [filter, setFilter] = useState("semua");
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const kosong = { nama_barang: "", kategori: "Mebel", jumlah: "1", satuan: "unit", perkiraan_harga: "", alasan: "", prioritas: "Sedang", tahun_anggaran: String(new Date().getFullYear()), status: "Usulan", keterangan: "" };
  const [form, setForm] = useState<any>(kosong);
  const F = pembuatField(form, setForm);
  const shown = data.pengadaan.filter((p: any) => filter === "semua" || p.status === filter);
  const totalUsulan = data.pengadaan
    .filter((p: any) => p.status === "Usulan" || p.status === "Disetujui")
    .reduce((s: number, p: any) => s + (Number(p.jumlah) || 0) * (Number(p.perkiraan_harga) || 0), 0);

  function openNew() { setEditId(null); setForm(kosong); setModal(true); }
  function openEdit(p: any) {
    setEditId(p.id);
    const f: any = { ...kosong };
    Object.keys(f).forEach((k) => { if (p[k] != null) f[k] = String(p[k]); });
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const payload: any = {
      nama_barang: form.nama_barang.trim(), kategori: form.kategori,
      jumlah: Math.max(1, parseInt(form.jumlah) || 1), satuan: form.satuan.trim() || "unit",
      perkiraan_harga: form.perkiraan_harga ? Number(String(form.perkiraan_harga).replace(/[^\d.]/g, "")) : null,
      alasan: form.alasan.trim() || null, prioritas: form.prioritas,
      tahun_anggaran: form.tahun_anggaran ? parseInt(form.tahun_anggaran) : null,
      status: form.status, keterangan: form.keterangan.trim() || null,
    };
    const res = editId
      ? await db.from("sarpras_pengadaan").update(payload).eq("id", editId)
      : await db.from("sarpras_pengadaan").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    setModal(false); setMsg("Usulan pengadaan tersimpan."); load();
  }
  async function hapus(p: any) {
    if (!confirm(`Hapus usulan pengadaan "${p.nama_barang}"?`)) return;
    const { error } = await db.from("sarpras_pengadaan").delete().eq("id", p.id);
    if (error) return setMsg(pesanError(error));
    setMsg("Usulan dihapus."); load();
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Pengadaan Barang</h2>
        <button className="primary" onClick={openNew}><Plus size={16} /> Usulkan Pengadaan</button>
      </div>
      <div className="toolbar" style={{ gap: 8, flexWrap: "wrap" }}>
        {["semua", ...STATUS_PENGADAAN].map((s) => (
          <button key={s} className={filter === s ? "primary" : "secondary"} onClick={() => setFilter(s)}>
            {s === "semua" ? "Semua" : s}
          </button>
        ))}
        <span className="sumChip">Total perkiraan usulan berjalan: {rp(totalUsulan)}</span>
      </div>
      <div className="studentTable"><table>
        <thead><tr><th>Barang</th><th>Jumlah</th><th>Perkiraan Harga</th><th>Total</th><th>Prioritas</th><th>Tahun</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          {shown.map((p: any) => (
            <tr key={p.id}>
              <td><b>{p.nama_barang}</b>{p.alasan ? <div className="muted">{p.alasan}</div> : null}</td>
              <td>{p.jumlah} {p.satuan}</td><td>{rp(p.perkiraan_harga)}</td>
              <td>{rp((Number(p.jumlah) || 0) * (Number(p.perkiraan_harga) || 0))}</td>
              <td><span className="statusPill">{p.prioritas}</span></td>
              <td>{p.tahun_anggaran ?? "-"}</td>
              <td><span className="statusPill">{p.status}</span></td>
              <td><div className="rowActions">
                <button className="editBtn" onClick={() => openEdit(p)} title="Edit" aria-label="Edit pengadaan"><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(p)} title="Hapus" aria-label="Hapus pengadaan"><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={8} className="emptyRow">Belum ada usulan pengadaan.</td></tr>}
        </tbody>
      </table></div>

      {modal && (
        <Modal judul={editId ? "Edit Pengadaan" : "Usulkan Pengadaan"} eyebrow="PENGADAAN SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            {F("Nama Barang", "nama_barang", "text", false, true)}
            <Pilihan label="Kategori" name="kategori" form={form} setForm={setForm} opsi={KATEGORI} />
            {F("Jumlah", "jumlah", "number")}
            {F("Satuan", "satuan")}
            {F("Perkiraan Harga per unit (Rp)", "perkiraan_harga", "number")}
            {F("Tahun Anggaran", "tahun_anggaran", "number")}
            <Pilihan label="Prioritas" name="prioritas" form={form} setForm={setForm} opsi={PRIORITAS} />
            <Pilihan label="Status" name="status" form={form} setForm={setForm} opsi={STATUS_PENGADAAN} />
            {F("Alasan Kebutuhan", "alasan", "text", true)}
            {F("Keterangan", "keterangan", "text", true)}
          </div>
        </Modal>
      )}
    </section>
  );
}

/* ================= Penghapusan ================= */
function Penghapusan({ data, load, setMsg, namaBarang }: any) {
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const kosong = { barang_id: "", nama_barang: "", jumlah: "1", alasan: "Rusak Berat", tanggal_hapus: hariIni(), nomor_berita_acara: "", keterangan: "", kurangiInventaris: true };
  const [form, setForm] = useState<any>(kosong);
  const F = pembuatField(form, setForm);

  function openNew() { setEditId(null); setForm(kosong); setModal(true); }
  function openEdit(p: any) {
    setEditId(p.id);
    const f: any = { ...kosong };
    Object.keys(f).forEach((k) => { if (p[k] != null) f[k] = String(p[k]); });
    f.kurangiInventaris = false;
    setForm(f); setModal(true);
  }
  async function save(e: any) {
    e.preventDefault();
    const barang = data.barang.find((b: any) => b.id === form.barang_id);
    const jumlah = Math.max(1, parseInt(form.jumlah) || 1);
    const payload: any = {
      barang_id: form.barang_id || null,
      nama_barang: barang?.nama ?? form.nama_barang.trim(),
      jumlah, alasan: form.alasan, tanggal_hapus: form.tanggal_hapus,
      nomor_berita_acara: form.nomor_berita_acara.trim() || null,
      keterangan: form.keterangan.trim() || null,
    };
    if (!payload.nama_barang) return setMsg("Pilih barang dari inventaris atau ketik nama barangnya.");
    const res = editId
      ? await db.from("sarpras_penghapusan").update(payload).eq("id", editId)
      : await db.from("sarpras_penghapusan").insert(payload);
    if (res.error) return setMsg(pesanError(res.error));
    if (!editId && form.kurangiInventaris && barang) {
      const sisa = (Number(barang.jumlah) || 0) - jumlah;
      if (sisa <= 0) await db.from("sarpras_barang").delete().eq("id", barang.id);
      else await db.from("sarpras_barang").update({ jumlah: sisa }).eq("id", barang.id);
    }
    setModal(false); setMsg("Penghapusan tersimpan."); load();
  }
  async function hapus(p: any) {
    if (!confirm(`Hapus catatan penghapusan "${namaBarang(p)}"? Jumlah di inventaris tidak dikembalikan otomatis.`)) return;
    const { error } = await db.from("sarpras_penghapusan").delete().eq("id", p.id);
    if (error) return setMsg(pesanError(error));
    setMsg("Catatan penghapusan dihapus."); load();
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Penghapusan Barang</h2>
        <button className="primary" onClick={openNew}><Plus size={16} /> Catat Penghapusan</button>
      </div>
      <div className="studentTable"><table>
        <thead><tr><th>Barang</th><th>Jumlah</th><th>Alasan</th><th>Tanggal</th><th>No. Berita Acara</th><th>Aksi</th></tr></thead>
        <tbody>
          {data.penghapusan.map((p: any) => (
            <tr key={p.id}>
              <td><b>{namaBarang(p)}</b>{p.keterangan ? <div className="muted">{p.keterangan}</div> : null}</td>
              <td>{p.jumlah}</td><td><span className="statusPill">{p.alasan}</span></td>
              <td>{tglId(p.tanggal_hapus)}</td><td>{p.nomor_berita_acara ?? "-"}</td>
              <td><div className="rowActions">
                <button className="editBtn" onClick={() => openEdit(p)} title="Edit" aria-label="Edit penghapusan"><Pencil size={15} /></button>
                <button className="editBtn" onClick={() => hapus(p)} title="Hapus" aria-label="Hapus penghapusan"><Trash2 size={15} /></button>
              </div></td>
            </tr>
          ))}
          {!data.penghapusan.length && <tr><td colSpan={6} className="emptyRow">Belum ada catatan penghapusan.</td></tr>}
        </tbody>
      </table></div>

      {modal && (
        <Modal judul={editId ? "Edit Penghapusan" : "Catat Penghapusan"} eyebrow="PENGHAPUSAN SARPRAS"
          onClose={() => setModal(false)} onSubmit={save}>
          <div className="formGrid">
            <Pilihan label="Barang (dari inventaris)" name="barang_id" form={form} setForm={setForm} kosongLabel="— ketik manual di bawah —"
              opsi={data.barang.map((b: any) => ({ value: b.id, label: `${b.nama} (${b.kode_barang ?? "-"}) · ${b.jumlah} ${b.satuan}` }))} />
            {F("Nama Barang (bila tidak ada di inventaris)", "nama_barang")}
            {F("Jumlah Dihapus", "jumlah", "number")}
            <Pilihan label="Alasan" name="alasan" form={form} setForm={setForm} opsi={ALASAN_HAPUS} />
            {F("Tanggal Penghapusan", "tanggal_hapus", "date")}
            {F("Nomor Berita Acara", "nomor_berita_acara")}
            {F("Keterangan", "keterangan", "text", true)}
            {!editId && form.barang_id && (
              <label className="fullSpan" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={form.kurangiInventaris}
                  onChange={(e) => setForm((f: any) => ({ ...f, kurangiInventaris: e.target.checked }))} />
                Kurangi jumlah barang di inventaris (dihapus dari inventaris bila habis)
              </label>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

/* ================= Laporan ================= */
function Laporan({ data, namaRuangan }: any) {
  const rekap = (kunci: (b: any) => string) => {
    const peta = new Map<string, { item: number; unit: number; nilai: number }>();
    for (const b of data.barang) {
      const k = kunci(b) || "-";
      const r = peta.get(k) ?? { item: 0, unit: 0, nilai: 0 };
      r.item++; r.unit += Number(b.jumlah) || 0;
      r.nilai += (Number(b.jumlah) || 0) * (Number(b.harga) || 0);
      peta.set(k, r);
    }
    return [...peta.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };
  const kelompok = [
    { judul: "Per Kategori", rows: rekap((b) => b.kategori) },
    { judul: "Per Ruangan", rows: rekap((b) => namaRuangan(b.ruangan_id)) },
    { judul: "Per Kondisi", rows: rekap((b) => b.kondisi) },
    { judul: "Per Sumber Dana", rows: rekap((b) => b.sumber_dana ?? "-") },
  ];
  const totalNilai = data.barang.reduce((s: number, b: any) => s + (Number(b.jumlah) || 0) * (Number(b.harga) || 0), 0);

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    for (const g of kelompok) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
        g.rows.map(([k, r]) => ({ Kelompok: k, Item: r.item, Unit: r.unit, "Nilai Perolehan": r.nilai }))
      ), g.judul.replace("Per ", "Rekap ").slice(0, 31));
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.barang.map((b: any, i: number) => ({
      No: i + 1, "Kode Barang": b.kode_barang ?? "", Nama: b.nama, Kategori: b.kategori,
      "Merk/Tipe": b.merk_tipe ?? "", Jumlah: b.jumlah, Satuan: b.satuan, Kondisi: b.kondisi,
      Ruangan: namaRuangan(b.ruangan_id), "Sumber Dana": b.sumber_dana ?? "",
      "Tahun Perolehan": b.tahun_perolehan ?? "", Harga: b.harga ?? "",
      "Nilai Total": (Number(b.jumlah) || 0) * (Number(b.harga) || 0), Keterangan: b.keterangan ?? "",
    }))), "Inventaris Lengkap");
    XLSX.writeFile(wb, "laporan_sarpras.xlsx");
  }

  function cetak() {
    const tabel = (judul: string, rows: [string, any][]) => `
      <h4 style="margin:14px 0 6px">${esc(judul)}</h4>
      <table border="1" cellspacing="0" cellpadding="5" style="width:100%;border-collapse:collapse;font-size:10.5pt">
        <thead><tr><th style="text-align:left">Kelompok</th><th>Item</th><th>Unit</th><th>Nilai Perolehan</th></tr></thead>
        <tbody>${rows.map(([k, r]) => `<tr><td>${esc(k)}</td><td style="text-align:center">${r.item}</td>
          <td style="text-align:center">${r.unit}</td><td style="text-align:right">${esc(rp(r.nilai))}</td></tr>`).join("")}
        </tbody></table>`;
    const body = `
      <h3 style="text-align:center;margin:0">LAPORAN INVENTARIS SARANA DAN PRASARANA</h3>
      <p style="text-align:center;margin:2px 0 4px">Per ${tglId(hariIni())} · Total nilai perolehan ${esc(rp(totalNilai))}</p>
      ${kelompok.map((g) => tabel(g.judul, g.rows)).join("")}
      <div style="display:flex;justify-content:space-between;margin-top:28px">
        <div style="text-align:center">Mengetahui,<br/>Kepala Madrasah<br/><br/><br/><b>........................</b></div>
        <div style="text-align:center">${esc(KOTA)}, ${tglId(hariIni())}<br/>Petugas Sarpras<br/><br/><br/><b>........................</b></div>
      </div>`;
    bukaCetak("Laporan Inventaris Sarpras", body);
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <h2>Laporan Sarpras</h2>
        <div className="rowActions">
          <button className="secondary" onClick={exportExcel}><Download size={16} /> Export Excel</button>
          <button className="primary" onClick={cetak}><Printer size={16} /> Cetak Laporan</button>
        </div>
      </div>
      <p className="muted">
        {data.barang.length} item · {data.barang.reduce((s: number, b: any) => s + (Number(b.jumlah) || 0), 0)} unit ·
        total nilai perolehan {rp(totalNilai)} (dari barang yang harganya terisi).
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16 }}>
        {kelompok.map((g) => (
          <div key={g.judul}>
            <h3>{g.judul}</h3>
            <div className="studentTable"><table>
              <thead><tr><th>Kelompok</th><th>Item</th><th>Unit</th><th>Nilai</th></tr></thead>
              <tbody>
                {g.rows.map(([k, r]) => (
                  <tr key={k}><td>{k}</td><td>{r.item}</td><td>{r.unit}</td><td>{rp(r.nilai)}</td></tr>
                ))}
                {!g.rows.length && <tr><td colSpan={4} className="emptyRow">Belum ada data.</td></tr>}
              </tbody>
            </table></div>
          </div>
        ))}
      </div>
    </section>
  );
}
