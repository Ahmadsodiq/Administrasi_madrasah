"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import Notice from "./Notice";
import { bukaCetak, esc } from "../lib/cetak";
import { qrSvg } from "../lib/qr";
import { LOGO_URL, NAMA_MADRASAH } from "../lib/identitas";
import {
  ATUR_BUKU_TAMU_BAWAAN,
  tabelBukuTamuHilang,
  type PengaturanBukuTamu,
} from "../lib/bukuTamu";

const db = supabase();

type Tamu = {
  id: string;
  nama: string;
  instansi: string | null;
  alamat: string | null;
  telepon: string | null;
  keperluan: string | null;
  bertemu: string | null;
  rombongan: number | null;
  catatan: string | null;
  jam_masuk: string;
  jam_keluar: string | null;
  sumber: string | null;
};

type TamuDetail = Tamu & { tanda_tangan: string | null; foto: string | null };

const KOLOM =
  "id,nama,instansi,alamat,telepon,keperluan,bertemu,rombongan,catatan,jam_masuk,jam_keluar,sumber";

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const pad = (n: number) => String(n).padStart(2, "0");
const fmtJam = (iso: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fmtTgl = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}`;
};
const kunciHari = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function Saklar({
  on,
  onChange,
  label,
  ket,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  ket?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "10px 0",
        borderBottom: "1px solid var(--border-subtle, var(--border))",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{label}</div>
        {ket && <small className="muted">{ket}</small>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        style={{
          flex: "none",
          width: 48,
          height: 28,
          borderRadius: 999,
          border: "1px solid var(--border)",
          background: on ? "var(--accent)" : "var(--surface-muted)",
          position: "relative",
          cursor: "pointer",
          transition: "background .2s",
          padding: 0,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: on ? 22 : 2,
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "#fff",
            boxShadow: "0 1px 3px rgba(0,0,0,.3)",
            transition: "left .2s",
          }}
        />
      </button>
    </div>
  );
}

type FormTamu = {
  nama: string;
  instansi: string;
  alamat: string;
  telepon: string;
  keperluan: string;
  bertemu: string;
  rombongan: string;
  catatan: string;
};
const FORM_KOSONG: FormTamu = {
  nama: "",
  instansi: "",
  alamat: "",
  telepon: "",
  keperluan: "",
  bertemu: "",
  rombongan: "1",
  catatan: "",
};

export default function BukuTamu({ bolehAtur = false }: { bolehAtur?: boolean }) {
  const [atur, setAtur] = useState<PengaturanBukuTamu>(ATUR_BUKU_TAMU_BAWAAN);
  const [tabelBelumAda, setTabelBelumAda] = useState(false);
  const [tab, setTab] = useState<"hari" | "riwayat" | "statistik" | "pengaturan">("hari");
  const [msg, setMsg] = useState("");

  const [tamuHari, setTamuHari] = useState<Tamu[]>([]);
  const [memuatHari, setMemuatHari] = useState(true);

  const [riwayat, setRiwayat] = useState<Tamu[]>([]);
  const [memuatRiwayat, setMemuatRiwayat] = useState(false);
  const [dari, setDari] = useState(() => kunciHari(new Date(Date.now() - 29 * 864e5)));
  const [sampai, setSampai] = useState(() => kunciHari(new Date()));
  const [cari, setCari] = useState("");

  const [stat, setStat] = useState<
    { jam_masuk: string; keperluan: string | null; rombongan: number | null }[]
  >([]);
  const [totalSemua, setTotalSemua] = useState(0);
  const [memuatStat, setMemuatStat] = useState(false);

  const [modal, setModal] = useState<
    null | { jenis: "form"; id?: string } | { jenis: "detail"; tamu: Tamu }
  >(null);
  const [form, setForm] = useState<FormTamu>(FORM_KOSONG);
  const [detail, setDetail] = useState<TamuDetail | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);

  const [draf, setDraf] = useState<PengaturanBukuTamu | null>(null);
  const [mengunggahLatar, setMengunggahLatar] = useState(false);
  const latarInput = useRef<HTMLInputElement>(null);
  const [linkTamu, setLinkTamu] = useState("");
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    setLinkTamu(`${window.location.origin}/tamu`);
  }, []);

  // Pengaturan
  useEffect(() => {
    (async () => {
      const { data, error } = await db
        .from("buku_tamu_pengaturan")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) {
        if (tabelBukuTamuHilang(error)) setTabelBelumAda(true);
      } else if (data) {
        setAtur({ ...ATUR_BUKU_TAMU_BAWAAN, ...(data as PengaturanBukuTamu) });
      }
    })();
  }, []);

  const muatTamuHari = useCallback(async () => {
    const awal = new Date();
    awal.setHours(0, 0, 0, 0);
    const { data, error } = await db
      .from("buku_tamu")
      .select(KOLOM)
      .gte("jam_masuk", awal.toISOString())
      .order("jam_masuk", { ascending: false });
    if (error) {
      if (tabelBukuTamuHilang(error)) setTabelBelumAda(true);
    } else {
      setTamuHari((data ?? []) as Tamu[]);
    }
    setMemuatHari(false);
  }, []);

  useEffect(() => {
    muatTamuHari();
  }, [muatTamuHari]);

  // Layar piket: segarkan daftar tamu hari ini tiap 30 detik.
  useEffect(() => {
    if (tab !== "hari") return;
    const t = setInterval(muatTamuHari, 30000);
    return () => clearInterval(t);
  }, [tab, muatTamuHari]);

  const muatRiwayat = useCallback(async () => {
    setMemuatRiwayat(true);
    const a = new Date(`${dari}T00:00:00`);
    const b = new Date(`${sampai}T23:59:59.999`);
    const { data, error } = await db
      .from("buku_tamu")
      .select(KOLOM)
      .gte("jam_masuk", a.toISOString())
      .lte("jam_masuk", b.toISOString())
      .order("jam_masuk", { ascending: false })
      .limit(1000);
    if (error) {
      if (tabelBukuTamuHilang(error)) setTabelBelumAda(true);
      else setMsg(`Gagal memuat riwayat: ${error.message}`);
    } else {
      setRiwayat((data ?? []) as Tamu[]);
    }
    setMemuatRiwayat(false);
  }, [dari, sampai]);

  useEffect(() => {
    if (tab === "riwayat") muatRiwayat();
  }, [tab, muatRiwayat]);

  const muatStat = useCallback(async () => {
    setMemuatStat(true);
    const sejak = new Date(Date.now() - 29 * 864e5);
    sejak.setHours(0, 0, 0, 0);
    const [r1, r2] = await Promise.all([
      db
        .from("buku_tamu")
        .select("jam_masuk,keperluan,rombongan")
        .gte("jam_masuk", sejak.toISOString())
        .order("jam_masuk", { ascending: true })
        .limit(5000),
      db.from("buku_tamu").select("*", { count: "exact", head: true }),
    ]);
    if (r1.error) {
      if (tabelBukuTamuHilang(r1.error)) setTabelBelumAda(true);
    } else {
      setStat((r1.data ?? []) as typeof stat);
    }
    setTotalSemua(r2.count ?? 0);
    setMemuatStat(false);
  }, []);

  useEffect(() => {
    if (tab === "statistik") muatStat();
  }, [tab, muatStat]);

  useEffect(() => {
    if (tab === "pengaturan") setDraf(atur);
  }, [tab, atur]);

  const pilihanKeperluan = useMemo(
    () =>
      atur.daftar_keperluan
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    [atur.daftar_keperluan]
  );

  const riwayatTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return riwayat;
    return riwayat.filter((t) =>
      [t.nama, t.instansi, t.keperluan, t.bertemu, t.telepon]
        .filter(Boolean)
        .some((s) => (s as string).toLowerCase().includes(q))
    );
  }, [riwayat, cari]);

  const masihDiDalam = tamuHari.filter((t) => !t.jam_keluar).length;

  async function catatKeluar(t: Tamu) {
    const sekarang = new Date().toISOString();
    const { error } = await db
      .from("buku_tamu")
      .update({ jam_keluar: sekarang })
      .eq("id", t.id);
    if (error) {
      setMsg(`Gagal mencatat jam keluar: ${error.message}`);
      return;
    }
    setTamuHari((xs) => xs.map((x) => (x.id === t.id ? { ...x, jam_keluar: sekarang } : x)));
    setRiwayat((xs) => xs.map((x) => (x.id === t.id ? { ...x, jam_keluar: sekarang } : x)));
    setMsg(`Jam keluar ${t.nama} tercatat pukul ${fmtJam(sekarang)}.`);
  }

  async function batalKeluar(t: Tamu) {
    const { error } = await db.from("buku_tamu").update({ jam_keluar: null }).eq("id", t.id);
    if (error) {
      setMsg(`Gagal membatalkan jam keluar: ${error.message}`);
      return;
    }
    setTamuHari((xs) => xs.map((x) => (x.id === t.id ? { ...x, jam_keluar: null } : x)));
    setRiwayat((xs) => xs.map((x) => (x.id === t.id ? { ...x, jam_keluar: null } : x)));
    setDetail((d) => (d && d.id === t.id ? { ...d, jam_keluar: null } : d));
    setMsg(`Jam keluar ${t.nama} dibatalkan.`);
  }

  async function hapusTamu(t: Tamu) {
    if (!window.confirm(`Hapus data tamu "${t.nama}"? Data yang dihapus tidak bisa dikembalikan.`))
      return;
    const { error } = await db.from("buku_tamu").delete().eq("id", t.id);
    if (error) {
      setMsg(`Gagal menghapus: ${error.message}`);
      return;
    }
    setTamuHari((xs) => xs.filter((x) => x.id !== t.id));
    setRiwayat((xs) => xs.filter((x) => x.id !== t.id));
    setModal(null);
    setMsg(`Data tamu ${t.nama} dihapus.`);
  }

  function bukaTambah() {
    setForm({ ...FORM_KOSONG, keperluan: pilihanKeperluan[0] ?? "" });
    setModal({ jenis: "form" });
  }

  function bukaEdit(t: Tamu) {
    setForm({
      nama: t.nama,
      instansi: t.instansi ?? "",
      alamat: t.alamat ?? "",
      telepon: t.telepon ?? "",
      keperluan: t.keperluan ?? "",
      bertemu: t.bertemu ?? "",
      rombongan: String(t.rombongan ?? 1),
      catatan: t.catatan ?? "",
    });
    setModal({ jenis: "form", id: t.id });
  }

  async function bukaDetail(t: Tamu) {
    setDetail(null);
    setModal({ jenis: "detail", tamu: t });
    const { data } = await db.from("buku_tamu").select("*").eq("id", t.id).maybeSingle();
    if (data) setDetail(data as TamuDetail);
  }

  async function simpanForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nama.trim()) return;
    setMenyimpan(true);
    const isi = {
      nama: form.nama.trim(),
      instansi: form.instansi.trim() || null,
      alamat: form.alamat.trim() || null,
      telepon: form.telepon.trim() || null,
      keperluan: form.keperluan.trim() || null,
      bertemu: form.bertemu.trim() || null,
      rombongan: Math.max(1, parseInt(form.rombongan, 10) || 1),
      catatan: form.catatan.trim() || null,
    };
    const id = modal?.jenis === "form" ? modal.id : undefined;
    const { error } = id
      ? await db.from("buku_tamu").update(isi).eq("id", id)
      : await db.from("buku_tamu").insert({ ...isi, sumber: "petugas" });
    setMenyimpan(false);
    if (error) {
      setMsg(`Gagal menyimpan: ${error.message}`);
      return;
    }
    setModal(null);
    setMsg(id ? `Data tamu ${isi.nama} diperbarui.` : `Tamu ${isi.nama} ditambahkan.`);
    muatTamuHari();
    if (tab === "riwayat") muatRiwayat();
  }

  async function eksporExcel(rows: Tamu[], namaFile: string) {
    const XLSX = await import("xlsx");
    const data = rows.map((t, i) => ({
      No: i + 1,
      Tanggal: fmtTgl(t.jam_masuk),
      "Jam Masuk": fmtJam(t.jam_masuk),
      "Jam Keluar": t.jam_keluar ? fmtJam(t.jam_keluar) : "",
      Nama: t.nama,
      Instansi: t.instansi ?? "",
      Alamat: t.alamat ?? "",
      "No. HP": t.telepon ?? "",
      Keperluan: t.keperluan ?? "",
      Bertemu: t.bertemu ?? "",
      Rombongan: t.rombongan ?? 1,
      Catatan: t.catatan ?? "",
      Sumber: t.sumber === "petugas" ? "Petugas" : "Tamu",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [
      { wch: 5 }, { wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 26 }, { wch: 24 },
      { wch: 26 }, { wch: 15 }, { wch: 24 }, { wch: 22 }, { wch: 10 }, { wch: 26 }, { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Buku Tamu");
    XLSX.writeFile(wb, namaFile);
  }

  function cetakRekap(rows: Tamu[], judul: string) {
    const isi = rows
      .map(
        (t, i) =>
          `<tr><td>${i + 1}</td><td>${esc(fmtTgl(t.jam_masuk))}<br>${esc(fmtJam(t.jam_masuk))}${
            t.jam_keluar ? ` – ${esc(fmtJam(t.jam_keluar))}` : ""
          }</td><td><b>${esc(t.nama)}</b>${t.instansi ? `<br>${esc(t.instansi)}` : ""}</td><td>${esc(
            t.keperluan ?? "-"
          )}</td><td>${esc(t.bertemu ?? "-")}</td><td style="text-align:center">${
            t.rombongan ?? 1
          }</td></tr>`
      )
      .join("");
    bukaCetak(
      judul,
      `<div class="judul">${esc(judul.toUpperCase())}</div>
       <p style="text-align:center;margin:0 0 14px">${esc(NAMA_MADRASAH)}</p>
       <table class="bt"><thead><tr><th>No</th><th>Waktu</th><th>Nama / Instansi</th><th>Keperluan</th><th>Bertemu</th><th>Rombongan</th></tr></thead>
       <tbody>${isi || '<tr><td colspan="6" style="text-align:center">Tidak ada data</td></tr>'}</tbody></table>`,
      `.bt{width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:10pt}
       .bt th,.bt td{border:1px solid #000;padding:5px 7px;vertical-align:top;text-align:left}
       .bt th{background:#eee;text-align:center}`
    );
  }

  async function simpanPengaturan() {
    if (!draf) return;
    setMenyimpan(true);
    const { error } = await db
      .from("buku_tamu_pengaturan")
      .upsert({ ...draf, id: 1, updated_at: new Date().toISOString() });
    setMenyimpan(false);
    if (error) {
      setMsg(`Gagal menyimpan pengaturan: ${error.message}`);
      return;
    }
    setAtur(draf);
    setMsg("Pengaturan buku tamu disimpan.");
  }

  async function unggahLatar(file: File) {
    if (!draf) return;
    setMengunggahLatar(true);
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("gambar"));
        img.src = url;
      });
      const maks = 1600;
      const skala = Math.min(1, maks / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * skala));
      c.height = Math.max(1, Math.round(img.height * skala));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((resolve) =>
        c.toBlob(resolve, "image/jpeg", 0.82)
      );
      if (!blob) throw new Error("gambar");
      const path = `latar-${Date.now()}.jpg`;
      const { error } = await db.storage
        .from("buku-tamu")
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      const { data } = db.storage.from("buku-tamu").getPublicUrl(path);
      setDraf({ ...draf, gambar_latar: data.publicUrl });
      setMsg("Gambar latar terunggah. Jangan lupa klik Simpan pengaturan.");
    } catch (e: any) {
      setMsg(
        `Gagal mengunggah gambar latar: ${e?.message ?? e}. ` +
          "Pastikan file supabase/buku_tamu.sql versi terbaru sudah dijalankan di Supabase."
      );
    }
    setMengunggahLatar(false);
  }

  function cetakQr() {
    const svg = qrSvg(linkTamu, "70mm");
    bukaCetak(
      "Kode QR Buku Tamu",
      `<div style="text-align:center;font-family:Arial,sans-serif;padding-top:24px">
         <img src="${location.origin}${LOGO_URL}" alt="" style="width:28mm;height:28mm;object-fit:contain"/>
         <h1 style="font-size:20pt;margin:10px 0 4px">BUKU TAMU</h1>
         <p style="font-size:12pt;margin:0 0 18px">${esc(NAMA_MADRASAH)}</p>
         <div style="display:inline-block;border:2px solid #000;border-radius:12px;padding:14px">${svg}</div>
         <p style="font-size:12pt;margin:18px 0 4px">Silakan pindai kode QR ini untuk mengisi buku tamu.</p>
         <p style="font-size:10pt;color:#444;margin:0">${esc(linkTamu)}</p>
       </div>`,
      "",
      false
    );
  }

  const qrSvgTamu = useMemo(() => (linkTamu ? qrSvg(linkTamu, "200px") : ""), [linkTamu]);
  const drafKotor = draf !== null && JSON.stringify(draf) !== JSON.stringify(atur);

  function tabelTamu(rows: Tamu[], tampilTanggal: boolean) {
    if (rows.length === 0) {
      return (
        <div className="empty">
          <b>Belum ada tamu</b>
          <p>
            {tampilTanggal
              ? "Tidak ada data tamu pada rentang ini."
              : "Belum ada tamu yang tercatat hari ini."}
          </p>
        </div>
      );
    }
    return (
      <div className="studentTable">
        <table>
          <thead>
            <tr>
              <th>{tampilTanggal ? "Waktu" : "Jam Masuk"}</th>
              <th>Nama</th>
              {atur.kolom_keperluan && <th>Keperluan</th>}
              {atur.kolom_bertemu && <th>Bertemu</th>}
              {atur.kolom_rombongan && <th>Rombongan</th>}
              <th>Status</th>
              <th aria-label="Aksi" />
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td style={{ whiteSpace: "nowrap" }}>
                  {tampilTanggal && (
                    <>
                      {fmtTgl(t.jam_masuk)}
                      <br />
                    </>
                  )}
                  {fmtJam(t.jam_masuk)}
                </td>
                <td>
                  <b>{t.nama}</b>
                  {t.instansi && (
                    <>
                      <br />
                      <small className="muted">{t.instansi}</small>
                    </>
                  )}
                </td>
                {atur.kolom_keperluan && <td>{t.keperluan ?? "-"}</td>}
                {atur.kolom_bertemu && <td>{t.bertemu ?? "-"}</td>}
                {atur.kolom_rombongan && <td>{t.rombongan ?? 1}</td>}
                <td>
                  {t.jam_keluar ? (
                    <span
                      className="statusPill"
                      style={{
                        background: "color-mix(in oklab, var(--success) 16%, var(--surface))",
                        border: "1px solid color-mix(in oklab, var(--success) 40%, var(--border))",
                      }}
                    >
                      Sudah pulang {fmtJam(t.jam_keluar)}
                    </span>
                  ) : (
                    <span
                      className="statusPill"
                      style={{
                        background: "color-mix(in oklab, var(--warning) 16%, var(--surface))",
                        border: "1px solid color-mix(in oklab, var(--warning) 40%, var(--border))",
                      }}
                    >
                      Masih di dalam
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    {atur.fitur_jam_keluar && !t.jam_keluar && (
                      <button
                        className="editBtn"
                        title="Catat jam keluar"
                        aria-label={`Catat jam keluar ${t.nama}`}
                        onClick={() => catatKeluar(t)}
                      >
                        <LogOut size={15} />
                      </button>
                    )}
                    <button
                      className="editBtn"
                      title="Lihat detail"
                      aria-label={`Detail ${t.nama}`}
                      onClick={() => bukaDetail(t)}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      className="editBtn"
                      title="Ubah data"
                      aria-label={`Ubah ${t.nama}`}
                      onClick={() => bukaEdit(t)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="editBtn"
                      title="Hapus data"
                      aria-label={`Hapus ${t.nama}`}
                      onClick={() => hapusTamu(t)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // ===== Statistik =====
  const statHitung = useMemo(() => {
    const sekarang = new Date();
    const awalHariIni = new Date(sekarang);
    awalHariIni.setHours(0, 0, 0, 0);
    const batas7 = awalHariIni.getTime() - 6 * 864e5;
    let hariIni = 0;
    let tujuhHari = 0;
    const perHari = new Map<string, number>();
    const perKeperluan = new Map<string, number>();
    for (const r of stat) {
      const t = new Date(r.jam_masuk).getTime();
      if (t >= awalHariIni.getTime()) hariIni++;
      if (t >= batas7) tujuhHari++;
      const k = kunciHari(new Date(r.jam_masuk));
      perHari.set(k, (perHari.get(k) ?? 0) + 1);
      const kep = (r.keperluan ?? "").trim() || "(tidak diisi)";
      perKeperluan.set(kep, (perKeperluan.get(kep) ?? 0) + 1);
    }
    const empatBelas = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(awalHariIni.getTime() - (13 - i) * 864e5);
      return { label: `${HARI[d.getDay()]} ${d.getDate()}`, nilai: perHari.get(kunciHari(d)) ?? 0 };
    });
    const keperluanTeratas = [...perKeperluan.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    return { hariIni, tujuhHari, tigaPuluh: stat.length, empatBelas, keperluanTeratas };
  }, [stat]);
  const maksHari = Math.max(1, ...statHitung.empatBelas.map((x) => x.nilai));
  const maksKeperluan = Math.max(1, ...statHitung.keperluanTeratas.map((x) => x[1]));

  if (tabelBelumAda) {
    return (
      <section className="panel panelKosong">
        <div className="titleRow">
          <div>
            <h2>Buku Tamu</h2>
            <p className="muted">Satu langkah lagi sebelum menu ini bisa dipakai.</p>
          </div>
        </div>
        <div className="empty">
          <b>Tabel buku tamu belum ada di database</b>
          <p>
            Jalankan file <b>supabase/buku_tamu.sql</b> sekali di Supabase SQL Editor
            (project yang sama dengan aplikasi ini), lalu muat ulang halaman ini.
            Setelah itu menu Buku Tamu dan halaman tamu <b>/tamu</b> langsung bisa dipakai.
          </p>
        </div>
      </section>
    );
  }

  const tabs: { id: typeof tab; label: string }[] = [
    { id: "hari", label: "Hari Ini" },
    { id: "riwayat", label: "Riwayat" },
    ...(atur.fitur_statistik ? [{ id: "statistik" as const, label: "Statistik" }] : []),
    ...(bolehAtur ? [{ id: "pengaturan" as const, label: "Pengaturan" }] : []),
  ];

  const panelKosong =
    (tab === "hari" && !memuatHari && tamuHari.length === 0) ||
    (tab === "riwayat" && !memuatRiwayat && riwayatTampil.length === 0);

  return (
    <section className={panelKosong ? "panel panelKosong" : "panel"}>
      <div className="titleRow">
        <div>
          <h2>Buku Tamu</h2>
          <p className="muted">
            Tamu mengisi sendiri lewat halaman <b>/tamu</b> (kode QR di Pengaturan),
            datanya muncul di sini saat itu juga.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="secondary" onClick={muatTamuHari} title="Muat ulang daftar">
            <RefreshCw size={16} /> Muat ulang
          </button>
          {atur.fitur_tambah_manual && (
            <button className="primary" onClick={bukaTambah}>
              <Plus size={16} /> Tambah Tamu
            </button>
          )}
        </div>
      </div>

      {!atur.aktif && (
        <p
          className="notice"
          style={{
            background: "color-mix(in oklab, var(--warning) 14%, var(--surface))",
            border: "1px solid color-mix(in oklab, var(--warning) 40%, var(--border))",
            borderRadius: 12,
            padding: "10px 14px",
          }}
        >
          Buku tamu sedang <b>nonaktif</b> — halaman tamu tidak menerima isian.
          {bolehAtur ? " Aktifkan lagi di tab Pengaturan." : ""}
        </p>
      )}

      <Notice message={msg} onDismiss={() => setMsg("")} />

      <div className="tabs" role="tablist" aria-label="Bagian buku tamu">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? "tab on" : "tab"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "hari" && (
        <>
          <div className="sumRow" style={{ marginBottom: 14 }}>
            <span className="sumChip">
              Tamu hari ini <b>{tamuHari.length}</b>
            </span>
            <span className="sumChip">
              Masih di dalam <b>{masihDiDalam}</b>
            </span>
            <span className="sumChip">
              Sudah pulang <b>{tamuHari.length - masihDiDalam}</b>
            </span>
          </div>
          {memuatHari ? <p className="muted">Memuat daftar tamu...</p> : tabelTamu(tamuHari, false)}
          {atur.fitur_ekspor && tamuHari.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button
                className="secondary"
                onClick={() => eksporExcel(tamuHari, `buku_tamu_${kunciHari(new Date())}.xlsx`)}
              >
                <Download size={16} /> Unduh Excel hari ini
              </button>
              <button
                className="secondary"
                onClick={() => cetakRekap(tamuHari, `Rekap Buku Tamu ${fmtTgl(new Date().toISOString())}`)}
              >
                <Printer size={16} /> Cetak rekap hari ini
              </button>
            </div>
          )}
        </>
      )}

      {tab === "riwayat" && (
        <>
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "end",
              marginBottom: 14,
            }}
          >
            <label className="field" style={{ flex: "1 1 160px" }}>
              Dari tanggal
              <input type="date" value={dari} max={sampai} onChange={(e) => setDari(e.target.value)} />
            </label>
            <label className="field" style={{ flex: "1 1 160px" }}>
              Sampai tanggal
              <input type="date" value={sampai} min={dari} onChange={(e) => setSampai(e.target.value)} />
            </label>
            <label className="field" style={{ flex: "2 1 220px" }}>
              Cari nama / instansi / keperluan
              <span style={{ position: "relative", display: "block" }}>
                <Search
                  size={16}
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Ketik untuk menyaring..."
                  style={{ paddingLeft: 36 }}
                />
              </span>
            </label>
          </div>
          <div className="sumRow" style={{ marginBottom: 14 }}>
            <span className="sumChip">
              Ditemukan <b>{riwayatTampil.length}</b> kunjungan
            </span>
          </div>
          {memuatRiwayat ? (
            <p className="muted">Memuat riwayat...</p>
          ) : (
            tabelTamu(riwayatTampil, true)
          )}
          {atur.fitur_ekspor && riwayatTampil.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button
                className="secondary"
                onClick={() => eksporExcel(riwayatTampil, `buku_tamu_${dari}_sd_${sampai}.xlsx`)}
              >
                <Download size={16} /> Unduh Excel
              </button>
              <button
                className="secondary"
                onClick={() =>
                  cetakRekap(
                    riwayatTampil,
                    `Rekap Buku Tamu ${fmtTgl(`${dari}T00:00:00`)} s.d. ${fmtTgl(`${sampai}T00:00:00`)}`
                  )
                }
              >
                <Printer size={16} /> Cetak rekap
              </button>
            </div>
          )}
        </>
      )}

      {tab === "statistik" && atur.fitur_statistik && (
        <>
          {memuatStat ? (
            <p className="muted">Memuat statistik...</p>
          ) : (
            <>
              <div className="sumRow" style={{ marginBottom: 18 }}>
                <span className="sumChip">
                  Hari ini <b>{statHitung.hariIni}</b>
                </span>
                <span className="sumChip">
                  7 hari terakhir <b>{statHitung.tujuhHari}</b>
                </span>
                <span className="sumChip">
                  30 hari terakhir <b>{statHitung.tigaPuluh}</b>
                </span>
                <span className="sumChip">
                  Total semua <b>{totalSemua}</b>
                </span>
              </div>

              <h3 style={{ margin: "0 0 10px" }}>Kunjungan 14 hari terakhir</h3>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 6,
                  height: 140,
                  borderBottom: "1px solid var(--border)",
                  paddingBottom: 0,
                  marginBottom: 6,
                }}
              >
                {statHitung.empatBelas.map((x, i) => (
                  <div
                    key={i}
                    title={`${x.label}: ${x.nilai} tamu`}
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      height: "100%",
                      gap: 4,
                    }}
                  >
                    <small className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                      {x.nilai > 0 ? x.nilai : ""}
                    </small>
                    <div
                      style={{
                        width: "100%",
                        maxWidth: 34,
                        height: `${Math.max(3, Math.round((x.nilai / maksHari) * 100))}%`,
                        background: "var(--accent)",
                        borderRadius: "6px 6px 0 0",
                        opacity: i === 13 ? 1 : 0.55,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 6, marginBottom: 22 }}>
                {statHitung.empatBelas.map((x, i) => (
                  <small
                    key={i}
                    className="muted"
                    style={{ flex: 1, textAlign: "center", fontSize: 11 }}
                  >
                    {x.label}
                  </small>
                ))}
              </div>

              <h3 style={{ margin: "0 0 10px" }}>Keperluan terbanyak (30 hari)</h3>
              {statHitung.keperluanTeratas.length === 0 ? (
                <p className="muted">Belum ada data kunjungan.</p>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {statHitung.keperluanTeratas.map(([nama, nilai]) => (
                    <div key={nama} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ flex: "0 0 38%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {nama}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          height: 12,
                          borderRadius: 999,
                          background: "var(--surface-muted)",
                          overflow: "hidden",
                        }}
                      >
                        <span
                          style={{
                            display: "block",
                            height: "100%",
                            width: `${Math.round((nilai / maksKeperluan) * 100)}%`,
                            background: "var(--accent)",
                            borderRadius: 999,
                          }}
                        />
                      </span>
                      <b style={{ fontVariantNumeric: "tabular-nums" }}>{nilai}</b>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === "pengaturan" && bolehAtur && draf && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "8px 32px",
            }}
          >
            <div>
              <h3 style={{ margin: "4px 0 2px" }}>Halaman tamu</h3>
              <Saklar
                label="Buku tamu aktif"
                ket="Matikan saat libur — halaman tamu berhenti menerima isian."
                on={draf.aktif}
                onChange={(v) => setDraf({ ...draf, aktif: v })}
              />
              <label className="field" style={{ marginTop: 14 }}>
                Judul sambutan
                <input
                  value={draf.judul_sambutan}
                  onChange={(e) => setDraf({ ...draf, judul_sambutan: e.target.value })}
                  placeholder="Selamat Datang"
                />
              </label>
              <label className="field" style={{ marginTop: 12 }}>
                Kalimat pembuka
                <input
                  value={draf.subjudul}
                  onChange={(e) => setDraf({ ...draf, subjudul: e.target.value })}
                  placeholder="Silakan isi buku tamu berikut ini."
                />
              </label>
              <label className="field" style={{ marginTop: 12 }}>
                Pilihan keperluan (satu baris satu pilihan)
                <textarea
                  value={draf.daftar_keperluan}
                  onChange={(e) => setDraf({ ...draf, daftar_keperluan: e.target.value })}
                  rows={5}
                />
              </label>

              <h3 style={{ margin: "22px 0 6px" }}>Kode QR halaman tamu</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                Cetak dan tempel di meja piket. Tamu memindai, lalu mengisi dari HP-nya sendiri.
              </p>
              <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                <div
                  style={{ background: "#fff", borderRadius: 12, padding: 8, lineHeight: 0 }}
                  dangerouslySetInnerHTML={{ __html: qrSvgTamu }}
                />
                <div style={{ display: "grid", gap: 8 }}>
                  <code style={{ wordBreak: "break-all" }}>{linkTamu}</code>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      className="secondary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(linkTamu);
                          setTersalin(true);
                          setTimeout(() => setTersalin(false), 2000);
                        } catch {
                          setMsg("Tidak bisa menyalin otomatis. Salin alamatnya secara manual.");
                        }
                      }}
                    >
                      {tersalin ? <Check size={16} /> : <Copy size={16} />}
                      {tersalin ? "Tersalin" : "Salin tautan"}
                    </button>
                    <button className="secondary" onClick={cetakQr}>
                      <QrCode size={16} /> Cetak QR
                    </button>
                  </div>
                </div>
              </div>

              <h3 style={{ margin: "22px 0 6px" }}>Gambar latar halaman tamu</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                Foto madrasah sebagai latar halaman tamu agar lebih menarik.
                Tanpa foto pun latarnya sudah berwarna hijau-emas.
              </p>
              <input
                ref={latarInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) unggahLatar(f);
                  e.target.value = "";
                }}
              />
              {draf.gambar_latar && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draf.gambar_latar}
                  alt="Gambar latar halaman tamu"
                  style={{
                    width: "100%",
                    maxWidth: 340,
                    height: 150,
                    objectFit: "cover",
                    borderRadius: 14,
                    border: "1px solid var(--border)",
                    display: "block",
                    marginBottom: 10,
                  }}
                />
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  className="secondary"
                  onClick={() => latarInput.current?.click()}
                  disabled={mengunggahLatar}
                >
                  <ImagePlus size={16} />
                  {mengunggahLatar
                    ? "Mengunggah..."
                    : draf.gambar_latar
                      ? "Ganti gambar latar"
                      : "Unggah gambar latar"}
                </button>
                {draf.gambar_latar && (
                  <button
                    className="ghost"
                    onClick={() => setDraf({ ...draf, gambar_latar: null })}
                  >
                    <Trash2 size={15} /> Hapus latar
                  </button>
                )}
              </div>
            </div>

            <div>
              <h3 style={{ margin: "4px 0 2px" }}>Kolom formulir tamu</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                Nama selalu tampil dan wajib diisi. Kolom lain tampil hanya bila diaktifkan.
              </p>
              <Saklar label="Asal instansi" on={draf.kolom_instansi} onChange={(v) => setDraf({ ...draf, kolom_instansi: v })} />
              <Saklar label="Alamat" on={draf.kolom_alamat} onChange={(v) => setDraf({ ...draf, kolom_alamat: v })} />
              <Saklar label="Nomor HP / WhatsApp" on={draf.kolom_telepon} onChange={(v) => setDraf({ ...draf, kolom_telepon: v })} />
              <Saklar label="Keperluan" ket="Pilihan dari daftar keperluan di sebelah kiri." on={draf.kolom_keperluan} onChange={(v) => setDraf({ ...draf, kolom_keperluan: v })} />
              <Saklar label="Bertemu siapa" on={draf.kolom_bertemu} onChange={(v) => setDraf({ ...draf, kolom_bertemu: v })} />
              <Saklar label="Jumlah rombongan" on={draf.kolom_rombongan} onChange={(v) => setDraf({ ...draf, kolom_rombongan: v })} />
              <Saklar label="Catatan tambahan" on={draf.kolom_catatan} onChange={(v) => setDraf({ ...draf, kolom_catatan: v })} />
              <Saklar label="Tanda tangan digital" ket="Bila aktif, tamu wajib menandatangani di layar." on={draf.kolom_tanda_tangan} onChange={(v) => setDraf({ ...draf, kolom_tanda_tangan: v })} />
              <Saklar label="Foto tamu" ket="Tamu memotret diri dari kamera HP; boleh dilewati." on={draf.kolom_foto} onChange={(v) => setDraf({ ...draf, kolom_foto: v })} />

              <h3 style={{ margin: "22px 0 2px" }}>Fitur menu Buku Tamu</h3>
              <Saklar label="Catat jam keluar" ket="Tombol jam pulang di daftar tamu." on={draf.fitur_jam_keluar} onChange={(v) => setDraf({ ...draf, fitur_jam_keluar: v })} />
              <Saklar label="Tambah tamu manual" ket="Petugas bisa menambahkan tamu dari menu ini." on={draf.fitur_tambah_manual} onChange={(v) => setDraf({ ...draf, fitur_tambah_manual: v })} />
              <Saklar label="Tab Statistik" on={draf.fitur_statistik} onChange={(v) => setDraf({ ...draf, fitur_statistik: v })} />
              <Saklar label="Ekspor & cetak rekap" ket="Tombol Unduh Excel dan Cetak rekap." on={draf.fitur_ekspor} onChange={(v) => setDraf({ ...draf, fitur_ekspor: v })} />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginTop: 20,
              flexWrap: "wrap",
            }}
          >
            <button className="primary" onClick={simpanPengaturan} disabled={!drafKotor || menyimpan}>
              {menyimpan ? "Menyimpan..." : "Simpan pengaturan"}
            </button>
            {drafKotor && <span className="muted">Ada perubahan yang belum disimpan.</span>}
          </div>
        </>
      )}

      {modal?.jenis === "form" && (
        <div className="modalShade" onMouseDown={() => setModal(null)}>
          <div
            className="studentModal"
            style={{ maxWidth: 640 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modalTitle">
              <div>
                <p className="eyebrow">BUKU TAMU</p>
                <h3>{modal.id ? "Ubah Data Tamu" : "Tambah Tamu"}</h3>
              </div>
              <button className="iconBtn" onClick={() => setModal(null)} aria-label="Tutup">
                <X />
              </button>
            </div>
            <form onSubmit={simpanForm}>
              <div className="formGrid">
                <label className="field fullSpan">
                  Nama tamu *
                  <input
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Nama lengkap tamu"
                  />
                </label>
                {atur.kolom_instansi && (
                  <label className="field">
                    Asal instansi
                    <input
                      value={form.instansi}
                      onChange={(e) => setForm({ ...form, instansi: e.target.value })}
                      placeholder="Sekolah / lembaga / umum"
                    />
                  </label>
                )}
                {atur.kolom_telepon && (
                  <label className="field">
                    Nomor HP / WhatsApp
                    <input
                      inputMode="tel"
                      value={form.telepon}
                      onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                      placeholder="08xxxxxxxxxx"
                    />
                  </label>
                )}
                {atur.kolom_alamat && (
                  <label className="field fullSpan">
                    Alamat
                    <input
                      value={form.alamat}
                      onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                      placeholder="Alamat tamu"
                    />
                  </label>
                )}
                {atur.kolom_keperluan && (
                  <label className="field">
                    Keperluan
                    <select
                      value={form.keperluan}
                      onChange={(e) => setForm({ ...form, keperluan: e.target.value })}
                    >
                      <option value="">— Pilih keperluan —</option>
                      {pilihanKeperluan.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                      {form.keperluan && !pilihanKeperluan.includes(form.keperluan) && (
                        <option value={form.keperluan}>{form.keperluan}</option>
                      )}
                    </select>
                  </label>
                )}
                {atur.kolom_bertemu && (
                  <label className="field">
                    Bertemu siapa
                    <input
                      value={form.bertemu}
                      onChange={(e) => setForm({ ...form, bertemu: e.target.value })}
                      placeholder="Nama guru / bagian tujuan"
                    />
                  </label>
                )}
                {atur.kolom_rombongan && (
                  <label className="field">
                    Jumlah rombongan
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={form.rombongan}
                      onChange={(e) => setForm({ ...form, rombongan: e.target.value })}
                    />
                  </label>
                )}
                {atur.kolom_catatan && (
                  <label className="field fullSpan">
                    Catatan
                    <textarea
                      value={form.catatan}
                      onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                      rows={3}
                    />
                  </label>
                )}
              </div>
              <div className="actions" style={{ marginTop: 18 }}>
                <button type="button" className="secondary" onClick={() => setModal(null)}>
                  Batal
                </button>
                <button type="submit" className="primary" disabled={menyimpan}>
                  {menyimpan ? "Menyimpan..." : modal.id ? "Simpan perubahan" : "Tambah tamu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal?.jenis === "detail" && (
        <div className="modalShade" onMouseDown={() => setModal(null)}>
          <div
            className="studentModal"
            style={{ maxWidth: 560 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modalTitle">
              <div>
                <p className="eyebrow">DETAIL TAMU</p>
                <h3>{modal.tamu.nama}</h3>
              </div>
              <button className="iconBtn" onClick={() => setModal(null)} aria-label="Tutup">
                <X />
              </button>
            </div>
            {!detail ? (
              <p className="muted">Memuat detail...</p>
            ) : (
              <>
                <div style={{ display: "grid", gap: 8 }}>
                  {(
                    [
                      ["Waktu masuk", `${fmtTgl(detail.jam_masuk)} pukul ${fmtJam(detail.jam_masuk)}`],
                      ["Waktu keluar", detail.jam_keluar ? `pukul ${fmtJam(detail.jam_keluar)}` : "Masih di dalam"],
                      ["Asal instansi", detail.instansi],
                      ["Alamat", detail.alamat],
                      ["Nomor HP", detail.telepon],
                      ["Keperluan", detail.keperluan],
                      ["Bertemu", detail.bertemu],
                      ["Rombongan", detail.rombongan ? `${detail.rombongan} orang` : null],
                      ["Catatan", detail.catatan],
                      ["Diisi oleh", detail.sumber === "petugas" ? "Petugas" : "Tamu sendiri"],
                    ] as [string, string | null][]
                  )
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div
                        key={k}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "140px 1fr",
                          gap: 10,
                          paddingBottom: 8,
                          borderBottom: "1px solid var(--border-subtle, var(--border))",
                        }}
                      >
                        <span className="muted">{k}</span>
                        <span>{v}</span>
                      </div>
                    ))}
                </div>
                {detail.foto && (
                  <div style={{ marginTop: 16 }}>
                    <p className="eyebrow">FOTO TAMU</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detail.foto}
                      alt={`Foto ${detail.nama}`}
                      style={{ maxWidth: 240, width: "100%", borderRadius: 12, border: "1px solid var(--border)" }}
                    />
                  </div>
                )}
                {detail.tanda_tangan && (
                  <div style={{ marginTop: 16 }}>
                    <p className="eyebrow">TANDA TANGAN</p>
                    <div
                      style={{
                        background: "#fff",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        padding: 8,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={detail.tanda_tangan}
                        alt={`Tanda tangan ${detail.nama}`}
                        style={{ width: "100%", maxWidth: 360, display: "block" }}
                      />
                    </div>
                  </div>
                )}
                <div className="actions" style={{ marginTop: 18, flexWrap: "wrap" }}>
                  {detail.jam_keluar && atur.fitur_jam_keluar && (
                    <button className="secondary" onClick={() => batalKeluar(detail)}>
                      Batalkan jam keluar
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => {
                      setModal(null);
                      bukaEdit(detail);
                    }}
                  >
                    <Pencil size={15} /> Ubah
                  </button>
                  <button className="primary" onClick={() => setModal(null)}>
                    Tutup
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
