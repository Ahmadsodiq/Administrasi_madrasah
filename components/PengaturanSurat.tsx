"use client";

import { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import Crud from "./Crud";
import { TEMPLATES } from "../lib/templateSurat";
import { simpanKepalaLokal } from "../lib/kepala";
import { kirimKeDrive, resetGdriveCfg } from "../lib/gdrive";
import { FORMAT_DEFAULT, formatNomor, type PengaturanSurat as Set } from "../lib/nomorSurat";

const db = supabase();

const tabsUmum = ["Kepala Madrasah", "Google Drive", "Format Nomor", "Klasifikasi / Kode", "Nomor Terakhir"];
const tabsBK = ["Format Nomor", "Klasifikasi / Kode", "Nomor Terakhir"];

const awal: Set = {
  kode_madrasah: "MTs.AQ1",
  format_nomor: FORMAT_DEFAULT,
  digit: 3,
  urut_per: "semua",
  reset_tahunan: true,
};

function KepalaMadrasah() {
  const [nama, setNama] = useState("");
  const [nip, setNip] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    db.from("pengaturan_surat")
      .select("nama_kepala,nip_kepala")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (error) setMsg(error.message + " — jalankan supabase/kepala_madrasah.sql dahulu.");
        else if (data) {
          setNama(data.nama_kepala || "");
          setNip(data.nip_kepala || "");
        }
      });
  }, []);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await db
      .from("pengaturan_surat")
      .upsert({ id: 1, nama_kepala: nama.trim(), nip_kepala: nip.trim(), updated_at: new Date().toISOString() });
    setBusy(false);
    if (error) return setMsg(error.message);
    simpanKepalaLokal(nama.trim(), nip.trim());
    setMsg("Data kepala madrasah disimpan. Dipakai pada tanda tangan semua surat cetak.");
  }

  return (
    <form className="studentPanel" onSubmit={simpan}>
      {msg && (
        <div className="notice">
          {msg}
          <button type="button" onClick={() => setMsg("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="formGrid">
        <label className="fullSpan">
          Nama Kepala Madrasah (beserta gelar)
          <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Drs. H. Ahmad Fauzi, M.Pd.I" required />
        </label>
        <label className="fullSpan">
          NIP / NIY
          <input value={nip} onChange={(e) => setNip(e.target.value)} placeholder="Contoh: NIP. 19700101 199501 1 001" />
        </label>
      </div>
      <div className="actions">
        <button className="primary" disabled={busy}>
          <Save size={16} />
          {busy ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}

function GoogleDrive() {
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    db.from("pengaturan_surat")
      .select("gdrive_url,gdrive_token")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (error) setMsg(error.message + " — jalankan supabase/gdrive.sql dahulu.");
        else if (data) {
          setUrl(data.gdrive_url || "");
          setToken(data.gdrive_token || "");
        }
      });
  }, []);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await db
      .from("pengaturan_surat")
      .upsert({ id: 1, gdrive_url: url.trim(), gdrive_token: token.trim(), updated_at: new Date().toISOString() });
    setBusy(false);
    resetGdriveCfg();
    setMsg(error ? error.message : "Pengaturan Google Drive disimpan. Klik 'Tes Koneksi' untuk memastikan.");
  }

  async function tes() {
    setBusy(true);
    setMsg("");
    try {
      const r = await kirimKeDrive({ url: url.trim(), token: token.trim() }, { nama: "tes", folder: "", ping: true });
      setMsg("✔ " + (r.pesan || "Terhubung."));
    } catch (e: any) {
      setMsg("✘ " + e.message);
    }
    setBusy(false);
  }

  return (
    <form className="studentPanel" onSubmit={simpan}>
      {msg && (
        <div className="notice">
          {msg}
          <button type="button" onClick={() => setMsg("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="formGrid">
        <label className="fullSpan">
          URL Aplikasi Web (Google Apps Script, berakhiran /exec)
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" />
        </label>
        <label className="fullSpan">
          Token (sama dengan TOKEN di skrip)
          <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="kata sandi panjang buatan Anda" />
        </label>
      </div>
      <div className="actions">
        <button type="button" className="secondary" disabled={busy || !url || !token} onClick={tes}>
          Tes Koneksi
        </button>
        <button className="primary" disabled={busy}>
          <Save size={16} />
          Simpan
        </button>
      </div>
      <div className="muted" style={{ marginTop: 16, lineHeight: 1.6 }}>
        <b>Cara memasang (sekali saja, ±5 menit):</b>
        <ol style={{ paddingLeft: 18 }}>
          <li>Buka <b>script.google.com</b> dengan akun Google tempat Drive Anda &gt; Proyek baru.</li>
          <li>Tempel isi file <code>gdrive/apps_script.gs</code>, lalu ganti <code>TOKEN</code> dengan kata sandi panjang buatan Anda.</li>
          <li>Klik <b>Deploy &gt; Deployment baru &gt; Aplikasi web</b>: Jalankan sebagai <b>Saya</b>, akses <b>Siapa saja</b>. Setujui izin Drive yang diminta.</li>
          <li>Salin URL <code>/exec</code> dan token yang sama ke kolom di atas, Simpan, lalu Tes Koneksi.</li>
          <li>Selesai: di daftar surat klik ikon awan ☁ untuk menyimpan PDF ke Drive. Tautannya otomatis tersimpan di arsip.</li>
        </ol>
        Nama file: siswa <code>Nama_NISN_Jenis Surat</code>, guru <code>Nama Guru_Jenis Surat</code>. Folder: <i>Arsip Administrasi Madrasah / Surat Siswa | Surat Guru | Surat Lainnya</i>.
        Jika skrip diubah, Deploy &gt; Kelola deployment &gt; edit &gt; versi baru.
      </div>
    </form>
  );
}

function FormatNomor({ kat }: { kat: "Umum" | "BK" }) {
  const [f, setF] = useState<Set>(awal);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    db.from("pengaturan_surat")
      .select("kode_madrasah,format_nomor,digit,urut_per,reset_tahunan")
      .eq("kategori", kat)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (error) setMsg(error.message);
        else if (data) setF(data);
        else setF(awal);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kat]);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await db
      .from("pengaturan_surat")
      .upsert({ id: kat === "BK" ? 2 : 1, kategori: kat, ...f, digit: Number(f.digit), updated_at: new Date().toISOString() });
    setBusy(false);
    setMsg(error ? error.message + (/kategori/i.test(error.message) ? " — jalankan supabase/nomor_bk.sql dahulu." : "") : kat === "BK" ? "Pengaturan nomor surat BK disimpan." : "Pengaturan nomor surat disimpan.");
  }

  const contoh = formatNomor(f, 7, "KET");
  const contoh2 = formatNomor(f, 8, "PNG");
  const set = (k: keyof Set, v: any) => setF((p) => ({ ...p, [k]: v }));

  return (
    <form className="studentPanel" onSubmit={simpan}>
      {msg && (
        <div className="notice">
          {msg}
          <button type="button" onClick={() => setMsg("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="formGrid">
        <label>
          Kode Madrasah
          <input value={f.kode_madrasah} onChange={(e) => set("kode_madrasah", e.target.value)} required />
        </label>
        <label>
          Jumlah Digit Nomor
          <input type="number" min={1} max={8} value={f.digit} onChange={(e) => set("digit", e.target.value)} />
        </label>
        <label className="fullSpan">
          Format Nomor
          <input value={f.format_nomor} onChange={(e) => set("format_nomor", e.target.value)} required />
        </label>
        <label>
          Nomor Urut Dihitung
          <select value={f.urut_per} onChange={(e) => set("urut_per", e.target.value)}>
            <option value="semua">Satu urutan untuk semua surat</option>
            <option value="klasifikasi">Terpisah untuk tiap klasifikasi</option>
          </select>
        </label>
        <label>
          Mulai dari 1 lagi
          <select value={f.reset_tahunan ? "ya" : "tidak"} onChange={(e) => set("reset_tahunan", e.target.value === "ya")}>
            <option value="ya">Setiap tahun baru</option>
            <option value="tidak">Tidak pernah (terus berlanjut)</option>
          </select>
        </label>
      </div>

      <p className="muted" style={{ marginTop: 14 }}>
        Kode yang bisa dipakai di format: <b>{"{no}"}</b> nomor urut, <b>{"{kode}"}</b> kode madrasah,{" "}
        <b>{"{klasifikasi}"}</b> kode klasifikasi surat, <b>{"{bulan}"}</b> bulan romawi, <b>{"{tahun}"}</b> tahun.
      </p>

      <div className="sumRow">
        <span className="sumChip">Contoh: {contoh}</span>
        <span className="sumChip">Contoh: {contoh2}</span>
      </div>

      <div className="actions">
        <button className="primary" disabled={busy}>
          <Save size={16} />
          {busy ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>
    </form>
  );
}

export default function PengaturanSurat({ kategori }: { kategori?: "BK" }) {
  const kat: "Umum" | "BK" = kategori === "BK" ? "BK" : "Umum";
  const tabs = kat === "BK" ? tabsBK : tabsUmum;
  const [tab, setTab] = useState(tabs[0]);

  return (
    <>
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t} className={t === tab ? "tab on" : "tab"} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === "Kepala Madrasah" && <KepalaMadrasah />}

      {tab === "Google Drive" && <GoogleDrive />}

      {tab === "Format Nomor" && <FormatNomor kat={kat} />}

      {tab === "Klasifikasi / Kode" && (
        <Crud
          eyebrow={kat === "BK" ? "BIMBINGAN KONSELING" : "PENOMORAN SURAT"}
          title={kat === "BK" ? "Klasifikasi / Kode Surat BK" : "Klasifikasi / Kode Surat"}
          subtitle={kat === "BK" ? "Kode klasifikasi khusus surat BK. Terpisah dari kode surat umum." : "Kode yang muncul di nomor surat. Jenis surat otomatis memakai kode yang dipilih."}
          table="klasifikasi_surat"
          orderBy="kode"
          ascending
          addLabel="Tambah Klasifikasi"
          {...(kat === "BK" ? { fixed: { kategori: "BK" } } : { listFilter: { column: "kategori", values: ["Umum", "Semua"] } })}
          fields={[
            { name: "kode", label: "Kode (mis. 421.2 atau KET)", required: true },
            { name: "nama", label: "Nama Klasifikasi", required: true },
            ...(kat === "BK" ? [] : [{ name: "kategori", label: "Dipakai untuk", type: "select" as const, options: ["Umum", "Semua"] }]),
            {
              name: "template_key",
              label: "Dipakai oleh jenis surat",
              type: "select" as const,
              options: ["", ...TEMPLATES.filter((t) => (kat === "BK" ? t.kategori === "BK" : t.kategori !== "BK")).map((t) => t.key)],
            },
          ]}
          columns={[
            { key: "kode", label: "Kode" },
            { key: "nama", label: "Nama" },
            ...(kat === "BK" ? [] : [{ key: "kategori", label: "Untuk" }]),
            { key: "template_key", label: "Jenis Surat" },
          ]}
        />
      )}

      {tab === "Nomor Terakhir" && (
        <Crud
          eyebrow={kat === "BK" ? "BIMBINGAN KONSELING" : "PENOMORAN SURAT"}
          title={kat === "BK" ? "Nomor Terakhir Surat BK" : "Nomor Terakhir"}
          fixed={{ kategori: kat }}
          subtitle="Nomor terakhir yang sudah terpakai. Ubah angkanya bila ingin melanjutkan dari buku agenda lama."
          table="nomor_surat_counter"
          orderBy="tahun"
          addLabel="Tambah Urutan"
          fields={[
            { name: "tahun", label: "Tahun (0 = tidak di-reset)", type: "number", required: true },
            { name: "seri", label: "Seri ('semua' atau kode klasifikasi)", required: true, defaultValue: "semua" },
            { name: "terakhir", label: "Nomor Terakhir", type: "number", required: true, defaultValue: 0 },
          ]}
          columns={[
            { key: "tahun", label: "Tahun" },
            { key: "seri", label: "Seri" },
            { key: "terakhir", label: "Nomor Terakhir" },
          ]}
        />
      )}
    </>
  );
}
