"use client";

import { useEffect, useState } from "react";
import {
  Home,
  Users,
  HeartHandshake,
  ClipboardCheck,
  TriangleAlert,
  FileText,
  Fingerprint,
  Hash,
  CalendarCheck,
  BookOpenCheck,
  ClipboardList,
  Award,
  GraduationCap,
  LogOut,
  Menu,
  X,
  Trophy,
  BookUser,
  Warehouse,
  LayoutGrid,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  WifiOff,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import dynamic from "next/dynamic";
import PengingatPiket from "../components/PengingatPiket";
import CariGlobal from "../components/CariGlobal";
import SideNav from "../components/SideNav";
import WarnaTema from "../components/WarnaTema";

// Menu dimuat terpisah saat pertama kali dibuka, supaya muatan awal
// aplikasi ringan di koneksi yang tidak terlalu bagus.
const MemuatMenu = () => (
  <section className="panel" style={{ textAlign: "center", padding: "36px 16px" }}>
    <img className="logoDenyut" src={LOGO_KECIL_URL} alt="" />
    <p className="muted" style={{ margin: "12px 0 0" }}>
      Memuat menu...
    </p>
    <div className="garisMuat"><i /></div>
  </section>
);
const AnalitikDashboard = dynamic(() => import("../components/AnalitikDashboard"), { loading: MemuatMenu });
const KalenderAgenda = dynamic(() => import("../components/KalenderAgenda"), { loading: MemuatMenu });
const ModulSiswa = dynamic(() => import("../components/ModulSiswa"), { loading: MemuatMenu });
const ModulBK = dynamic(() => import("../components/ModulBK"), { loading: MemuatMenu });
const ModulSurat = dynamic(() => import("../components/ModulSurat"), { loading: MemuatMenu });
const PengaturanSurat = dynamic(() => import("../components/PengaturanSurat"), { loading: MemuatMenu });
const DataGuru = dynamic(() => import("../components/DataGuru"), { loading: MemuatMenu });
const Piket = dynamic(() => import("../components/Piket"), { loading: MemuatMenu });
const WaliKelas = dynamic(() => import("../components/WaliKelas"), { loading: MemuatMenu });
const KartuUjian = dynamic(() => import("../components/KartuUjian"), { loading: MemuatMenu });
const RaporAsts = dynamic(() => import("../components/RaporAsts"), { loading: MemuatMenu });
const AbsenFinger = dynamic(() => import("../components/AbsenFinger"), { loading: MemuatMenu });
const Ekstrakurikuler = dynamic(() => import("../components/Ekstrakurikuler"), { loading: MemuatMenu });
const BukuTamu = dynamic(() => import("../components/BukuTamu"), { loading: MemuatMenu });
const Sarpras = dynamic(() => import("../components/Sarpras"), { loading: MemuatMenu });
const DashboardPeran = dynamic(() => import("../components/DashboardPeran"), { loading: MemuatMenu });
const UltahGuru = dynamic(() => import("../components/UltahGuru"), { loading: MemuatMenu });
// Prefetch kode menu saat kursor/fokus mendekat (bukan saat hemat data / 2G),
// supaya pindah menu terasa seketika tanpa membebani muatan awal.
const PREFETCH: Record<string, () => Promise<unknown>> = {
  "Data Siswa": () => import("../components/ModulSiswa"),
  "Data Guru": () => import("../components/DataGuru"),
  Piket: () => import("../components/Piket"),
  "Buku Tamu": () => import("../components/BukuTamu"),
  "Absen Finger": () => import("../components/AbsenFinger"),
  "Wali Kelas": () => import("../components/WaliKelas"),
  Ujian: () => import("../components/KartuUjian"),
  "Rapor ASTS": () => import("../components/RaporAsts"),
  Ekstrakurikuler: () => import("../components/Ekstrakurikuler"),
  BK: () => import("../components/ModulBK"),
  Persuratan: () => import("../components/ModulSurat"),
  "Nomor & Klasifikasi": () => import("../components/PengaturanSurat"),
  "e-Sarpras": () => import("../components/Sarpras"),
};
const sudahPrefetch = new Set<string>();
function prefetchMenu(nama: string) {
  if (sudahPrefetch.has(nama) || !PREFETCH[nama]) return;
  const koneksi = (navigator as any).connection;
  if (koneksi?.saveData || /2g/.test(koneksi?.effectiveType ?? "")) return;
  sudahPrefetch.add(nama);
  PREFETCH[nama]().catch(() => sudahPrefetch.delete(nama));
}
import { muatKepala } from "../lib/kepala";
import { sc } from "../lib/teks";
import { LOGO_KECIL_URL } from "../lib/identitas";
import { Button } from "../components/arc/button/button";
import { Input } from "../components/arc/input/input";
import { PasswordField } from "../components/arc/password-field/password-field";
import { Alert } from "../components/arc/alert/alert";
import { Avatar } from "../components/arc/avatar/avatar";
import { ThemeSwitch, type Theme } from "../components/arc/theme-switch/theme-switch";

const db = supabase();

type Profile = { nama_lengkap: string | null; role: string | null };

const bkViews = [
  "BK",
  "Absensi Harian",
  "Pelanggaran",
  "Layanan BK",
  "Riwayat Siswa",
  "Dokumen BK",
];

const adminNav = [
  ["Dashboard", Home],
  ["Data Siswa", Users],
  ["Data Guru", GraduationCap],
  ["Piket", CalendarCheck],
  ["Buku Tamu", BookUser],
  ["Absen Finger", Fingerprint],
  ["Wali Kelas", BookOpenCheck],
  ["Ujian", ClipboardList],
  ["Rapor ASTS", Award],
  ["Ekstrakurikuler", Trophy],
  ["BK", HeartHandshake],
  ["Persuratan", FileText],
  ["Nomor & Klasifikasi", Hash],
  ["e-Sarpras", Warehouse],
] as const;

const waliNav = [
  ["Dashboard", Home],
  ["Wali Kelas", BookOpenCheck],
] as const;

const piketNav = [
  ["Dashboard", Home],
  ["Piket", CalendarCheck],
  ["Buku Tamu", BookUser],
] as const;

const sarprasNav = [
  ["e-Sarpras", Warehouse],
] as const;

const bkNav = [
  ["Dashboard BK", Home],
  ["Absensi Harian", ClipboardCheck],
  ["Pelanggaran", TriangleAlert],
  ["Layanan BK", HeartHandshake],
  ["Riwayat Siswa", Users],
  ["Dokumen BK", FileText],
] as const;

// Angka dashboard berhitung naik 700ms, berakhir persis pada data (ide Magic UI, dibuat ulang ringan).
function AngkaNaik({ nilai }: { nilai: number }) {
  const [tampil, setTampil] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTampil(nilai); return; }
    let raf = 0; const mulai = performance.now();
    const langkah = (t: number) => {
      const k = Math.min(1, (t - mulai) / 700);
      setTampil(Math.round(nilai * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(langkah);
    };
    raf = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(raf);
  }, [nilai]);
  return <>{tampil.toLocaleString("id-ID")}</>;
}

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [active, setActive] = useState("Dashboard");
  const [open, setOpen] = useState(false);
  const [lipat, setLipat] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    try { setLipat(localStorage.getItem("am-sidebar-lipat") === "1"); } catch {}
    const cek = () => setOffline(!navigator.onLine);
    cek();
    window.addEventListener("online", cek);
    window.addEventListener("offline", cek);
    return () => { window.removeEventListener("online", cek); window.removeEventListener("offline", cek); };
  }, []);
  const [masuk, setMasuk] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [counts, setCounts] = useState({
    siswa: 0,
    absen: 0,
    pelanggaran: 0,
    layanan: 0,
  });

  // Menu yang pernah dibuka tetap hidup (disembunyikan), jadi kembali
  // ke menu itu tidak memuat ulang data dari server.
  const [pernahDibuka, setPernahDibuka] = useState<string[]>(["Dashboard"]);
  // Mode lihat sebagai wali kelas (impersonate tampilan, sesi tetap admin)
  const [samaran, setSamaran] = useState<{ nama: string; kelas: string } | null>(null);
  const [daftarWali, setDaftarWali] = useState<{ nama: string; kelas: string }[]>([]);
  const [waliDipilih, setWaliDipilih] = useState("");

  useEffect(() => {
    if (!profile || !["admin", "kepala_madrasah", "tu"].includes(profile.role ?? "")) return;
    (async () => {
      const [{ data: kelas }, { data: guru }] = await Promise.all([
        db.from("kelas").select("nama_kelas,wali_kelas_id").eq("aktif", true).order("nama_kelas"),
        db.from("gtk").select("id,nama_lengkap,gelar_belakang"),
      ]);
      const namaGuru = new Map((guru ?? []).map((x: any) => [x.id, [x.nama_lengkap, x.gelar_belakang].filter(Boolean).join(", ")]));
      const list = (kelas ?? [])
        .filter((k: any) => k.wali_kelas_id && namaGuru.has(k.wali_kelas_id))
        .map((k: any) => ({ nama: namaGuru.get(k.wali_kelas_id) as string, kelas: k.nama_kelas }));
      setDaftarWali(list);
      if (list.length) setWaliDipilih((v) => v || `${list[0].kelas}|${list[0].nama}`);
    })();
  }, [profile]);
  useEffect(() => {
    const kunci =
      active === "Dashboard" || active === "Dashboard BK"
        ? "Dashboard"
        : bkViews.includes(active)
          ? "BK"
          : active;
    setPernahDibuka((xs) => (xs.includes(kunci) ? xs : [...xs, kunci]));
  }, [active]);

  const userId = session?.user.id;

  // Ingat menu terakhir yang dibuka, supaya muat ulang halaman
  // kembali ke menu itu, bukan selalu ke Dashboard.
  useEffect(() => {
    if (!profile || !userId) return;
    try { localStorage.setItem(`am-menu-${userId}`, active); } catch {}
  }, [active, profile, userId]);

  // Tema: render pertama selalu "light" (sama dengan server), lalu disinkronkan dari <html>.
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  }, []);

  function gantiTema(next: Theme) {
    const terapkan = () => {
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("am-theme", next);
      } catch {}
      setTheme(next);
    };
    const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vt = (document as any).startViewTransition;
    if (!kurangiGerak && vt) vt.call(document, terapkan);
    else terapkan();
  }

  // 1. Auth
  useEffect(() => {
    db.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingAuth(false);
    });
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // Nama kepala madrasah untuk tanda tangan cetakan
  useEffect(() => {
    if (userId) muatKepala();
  }, [userId]);

  // 2. Profil (bergantung pada userId, bukan objek session)
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileMissing(false);
      setProfileError("");
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);

    db.from("profiles")
      .select("nama_lengkap,role")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        setProfileLoading(false);

        if (error) {
          setProfile(null);
          setProfileMissing(true);
          setProfileError(error.message);
          return;
        }

        if (!data) {
          setProfile(null);
          setProfileMissing(true);
          setProfileError("");
          return;
        }

        setProfileMissing(false);
        setProfileError("");
        setProfile(data as Profile);
        const bawaan = data.role === "bk" ? "Dashboard BK" : data.role === "sarpras" ? "e-Sarpras" : "Dashboard";
        const navPeran = data.role === "bk" ? bkNav : data.role === "sarpras" ? sarprasNav
          : data.role === "piket" ? piketNav : data.role === "wali_kelas" ? waliNav : adminNav;
        let terakhir: string | null = null;
        try { terakhir = localStorage.getItem(`am-menu-${userId}`); } catch {}
        setActive(terakhir && (terakhir === "Lainnya" || navPeran.some((item: any) => item[0] === terakhir)) ? terakhir : bawaan);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // 3. Statistik: angka terakhir tampil dulu (sinyal lemah), lalu diperbarui.
  useEffect(() => {
    try { const c = localStorage.getItem("am-counts"); if (c) setCounts(JSON.parse(c)); } catch {}
  }, []);
  useEffect(() => {
    if (!profile) return;
    Promise.all([
      db.from("siswa").select("*", { count: "exact", head: true }),
      db.from("absensi_siswa").select("*", { count: "exact", head: true }),
      db.from("pelanggaran_siswa").select("*", { count: "exact", head: true }),
      db.from("layanan_bk").select("*", { count: "exact", head: true }),
    ]).then((r) => {
      const baru = {
        siswa: r[0].count || 0,
        absen: r[1].count || 0,
        pelanggaran: r[2].count || 0,
        layanan: r[3].count || 0,
      };
      setCounts(baru);
      try { localStorage.setItem("am-counts", JSON.stringify(baru)); } catch {}
    });
  }, [profile]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMasuk(true);
    const { error } = await db.auth.signInWithPassword({ email, password });
    setMasuk(false);
    if (error) setError(error.message);
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <h1>Konfigurasi belum lengkap</h1>
          <p className="error">
            NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            belum diisi di Environment Variables Vercel. Isi lalu Redeploy.
          </p>
        </section>
      </main>
    );
  }

  if (loadingAuth) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <p className="muted">Memuat...</p>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <div className="loginHead">
            <span className="logo logoImg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_KECIL_URL} alt="Logo madrasah" />
            </span>
            <h1>Masuk ke Administrasi Madrasah</h1>
            <p className="muted">Kelola administrasi dan layanan BK dalam satu tempat.</p>
          </div>
          <form onSubmit={login}>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@madrasah.sch.id"
            />
            <PasswordField
              label="Kata sandi"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && (
              <Alert tone="danger" title="Tidak bisa masuk">
                {error}
              </Alert>
            )}
            <Button type="submit" size="lg" loading={masuk}>
              Masuk
            </Button>
          </form>
        </section>
      </main>
    );
  }

  if (profileLoading) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <p className="muted">Memuat profil...</p>
        </section>
      </main>
    );
  }

  if (profileMissing) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <h1>Profil tidak ditemukan</h1>
          <p className="error">
            Akun ini belum punya data di tabel <b>profiles</b>, atau data tidak
            bisa dibaca. Hubungi administrator.
          </p>
          {profileError && <p className="muted">Detail: {profileError}</p>}
          <p className="muted">User ID: {userId}</p>
          <button className="primary" onClick={() => db.auth.signOut()}>
            Keluar
          </button>
        </section>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="loginShell">
        <section className="loginCard">
          <p className="muted">Memuat profil...</p>
        </section>
      </main>
    );
  }

  const peranEfektif = samaran ? "wali_kelas" : profile.role;
  const isBK = peranEfektif === "bk";
  const isSarpras = peranEfektif === "sarpras";
  const labelHalaman = sc(active);
  const isPiket = peranEfektif === "piket";
  const isWali = peranEfektif === "wali_kelas";
  const nav = isBK ? bkNav : isSarpras ? sarprasNav : isPiket ? piketNav : isWali ? waliNav : adminNav;
  const isKepala = peranEfektif === "kepala_madrasah";
  // Navigasi bawah HP untuk semua peran, termasuk admin/TU (2026-12-31).
  const isAdminTu = peranEfektif === "admin" || peranEfektif === "tu";
  const peranMobile = isPiket || isWali || isBK || isKepala || isAdminTu;
  const tabBawah: { label: string; icon: any; ke: string; tengah?: boolean }[] = isPiket
    ? [
        { label: "Dashboard", icon: Home, ke: "Dashboard" },
        { label: "Piket", icon: CalendarCheck, ke: "Piket" },
        { label: "Absen", icon: Plus, ke: "Piket", tengah: true },
        { label: "Buku Tamu", icon: BookUser, ke: "Buku Tamu" },
        { label: "Lainnya", icon: LayoutGrid, ke: "Lainnya" },
      ]
    : isWali
      ? [
          { label: "Dashboard", icon: Home, ke: "Dashboard" },
          { label: "Wali Kelas", icon: BookOpenCheck, ke: "Wali Kelas" },
          { label: "Catat", icon: Plus, ke: "Wali Kelas", tengah: true },
          { label: "Lainnya", icon: LayoutGrid, ke: "Lainnya" },
        ]
      : isBK
        ? [
            { label: "Dashboard", icon: Home, ke: "Dashboard BK" },
            { label: "Layanan", icon: HeartHandshake, ke: "Layanan BK" },
            { label: "Catat", icon: Plus, ke: "Layanan BK", tengah: true },
            { label: "Pelanggaran", icon: TriangleAlert, ke: "Pelanggaran" },
            { label: "Lainnya", icon: LayoutGrid, ke: "Lainnya" },
          ]
        : [
            { label: "Dashboard", icon: Home, ke: "Dashboard" },
            { label: "Siswa", icon: Users, ke: "Data Siswa" },
            { label: "Aksi Cepat", icon: Plus, ke: "Data Siswa", tengah: true },
            { label: "Guru", icon: GraduationCap, ke: "Data Guru" },
            { label: "Lainnya", icon: LayoutGrid, ke: "Lainnya" },
          ];
  const diTabBawah = new Set(tabBawah.map((t) => t.ke));
  const stats = [
    { label: "Siswa", value: counts.siswa, context: "Terdaftar di sistem", icon: GraduationCap, tone: "green" },
    { label: "Absensi", value: counts.absen, context: "Catatan kehadiran", icon: ClipboardCheck, tone: "blue" },
    { label: "Pelanggaran", value: counts.pelanggaran, context: "Kasus tercatat", icon: TriangleAlert, tone: "orange" },
    { label: "Layanan BK", value: counts.layanan, context: "Sesi layanan", icon: HeartHandshake, tone: "violet" },
  ];
  const isDashboard = active === "Dashboard" || active === "Dashboard BK";
  const known =
    active === "Data Siswa" || active === "Data Guru" || active === "Piket" || active === "Buku Tamu" || active === "Absen Finger" || active === "Wali Kelas" || active === "Ujian" || active === "Rapor ASTS" || active === "Ekstrakurikuler" || active === "Persuratan" || active === "Nomor & Klasifikasi" || active === "e-Sarpras" || active === "Lainnya" || bkViews.includes(active);

  // Bungkus tampilan menu: hanya dirender setelah pertama dibuka,
  // sesudah itu disembunyikan (bukan dibuang) saat pindah menu.
  const bungkus = (kunci: string, tampil: boolean, isi: React.ReactNode, dash = false) =>
    pernahDibuka.includes(kunci) ? (
      <div
        key={kunci}
        className={dash ? "view dash" : "view"}
        style={tampil ? undefined : { display: "none" }}
      >
        {isi}
      </div>
    ) : null;

  if (active === "e-Sarpras") {
    return (
      <Sarpras
        bolehAtur={["admin", "kepala_madrasah", "tu"].includes(profile.role ?? "")}
        onKembali={isSarpras ? undefined : () => setActive("Dashboard")}
        onKeluar={isSarpras ? () => db.auth.signOut() : undefined}
      />
    );
  }

  return (
    <div className={`${peranMobile ? "shell shellMobile" : "shell"}${lipat ? " shellLipat" : ""}`}>
      <style>{`
.amBottom{display:none}
.amMenuGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.amMenuGrid button{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px 6px;font-size:12px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:7px;box-shadow:0 1px 4px rgba(20,40,25,.08);cursor:pointer;color:var(--foreground)}
@media (max-width:760px){
.shellMobile .content{padding-bottom:104px}
.shellMobile .content>header{background:#14532d;color:#fff;border-radius:0 0 18px 18px;padding:14px 16px;margin:-12px -12px 14px}
.shellMobile .content>header h1{color:#fff;font-size:17px}
.shellMobile .hamb{display:none}
.amBottom{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:45;background:var(--surface);border-top:1px solid var(--border);padding:8px 6px calc(10px + env(safe-area-inset-bottom))}
.amBottom .tabBawah{flex:1;background:none;border:0;cursor:pointer;font-size:11px;font-weight:600;color:var(--text-muted);display:flex;flex-direction:column;align-items:center;gap:2px;padding:2px 0;box-shadow:none}
.amBottom .tabBawah.on{color:#14532d}
.amBottom .tengah{flex:1;background:none;border:0;cursor:pointer;font-size:11px;font-weight:700;color:#14532d;display:flex;flex-direction:column;align-items:center;gap:2px;padding:0;box-shadow:none}
.amBottom .tengah span{display:grid;place-items:center;width:56px;height:56px;margin-top:-32px;border-radius:50%;background:#facc15;color:#111827;border:5px solid var(--background);box-shadow:0 8px 18px rgba(0,0,0,.18)}
}
`}</style>
      <div className={open ? "scrim open" : "scrim"} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={open ? "side open" : "side"} aria-label="Menu utama">
        <div className="sideBrand">
          <span className="logo logoImg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_KECIL_URL} alt="Logo madrasah" />
            </span>
          <div>
            <b>Admin madrasah</b>
            <small>{isBK ? "Modul bimbingan konseling" : "Sistem administrasi"}</small>
          </div>
          <button className="mobileX" onClick={() => setOpen(false)} aria-label="Tutup menu">
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        <SideNav
          items={nav}
          active={active}
          collapsed={lipat}
          onPrefetch={prefetchMenu}
          onSelect={(n) => {
            setActive(n);
            setOpen(false);
          }}
        />

        <div className="user">
          <Avatar name={profile.nama_lengkap || "Pengguna"} size="sm" />
          <div>
            <b>{profile.nama_lengkap || "Pengguna"}</b>
            <small>{profile.role?.replace("_", " ")}</small>
          </div>
          <button onClick={() => db.auth.signOut()} title="Keluar" aria-label="Keluar dari akun">
            <LogOut size={18} strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <main className="content">
        <header>
          <button className="hamb" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu size={20} strokeWidth={1.75} />
          </button>
          <h1>{labelHalaman}</h1>
          <CariGlobal
            menu={nav.map((n) => n[0])}
            bolehData={["admin", "kepala_madrasah", "tu"].includes(peranEfektif ?? "")}
            keBagian={setActive}
          />
          <button
            className="lipatBtn"
            onClick={() => setLipat((v) => { try { localStorage.setItem("am-sidebar-lipat", v ? "0" : "1"); } catch {} return !v; })}
            aria-label={lipat ? "Lebarkan menu samping" : "Lipat menu samping"}
            title={lipat ? "Lebarkan menu" : "Lipat menu"}
          >
            {lipat ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
          <WarnaTema />
          <ThemeSwitch theme={theme} iconOnly variant="rise" onThemeChange={gantiTema} />
        </header>

        {samaran && (
          <div style={{ display: "flex", gap: 10, alignItems: "center", background: "#fef3c7", color: "#92400e", border: "1px solid #f59e0b", borderRadius: 14, padding: "10px 14px", marginBottom: 12, fontSize: 13.5 }}>
            <span style={{ flex: 1 }}>Mode lihat sebagai wali kelas <b>{samaran.kelas} · {samaran.nama}</b>. Sesi tetap akun adminmu.</span>
            <button onClick={() => { setSamaran(null); setActive("Wali Kelas"); }} style={{ padding: "8px 12px", borderRadius: 10, fontWeight: 700 }}>Keluar mode</button>
          </div>
        )}
        {offline && (
          <div className="amOffline" role="status">
            <WifiOff size={18} aria-hidden="true" />
            <span>Sedang offline. Data terakhir yang tampil tetap bisa dibaca; perubahan baru tersimpan setelah sinyal kembali.</span>
          </div>
        )}
        {["admin", "kepala_madrasah", "tu", "piket"].includes(profile.role ?? "") && !samaran && <PengingatPiket />}

        {bungkus("Data Siswa", active === "Data Siswa", <ModulSiswa />)}
        {bungkus("Data Guru", active === "Data Guru", <DataGuru />)}
        {bungkus("Piket", active === "Piket", <Piket />)}
        {bungkus("Buku Tamu", active === "Buku Tamu", <BukuTamu bolehAtur={!isPiket} />)}
        {bungkus("Absen Finger", active === "Absen Finger", <AbsenFinger />)}
        {bungkus("Wali Kelas", active === "Wali Kelas", (
          <>
            {!samaran && ["admin", "kepala_madrasah", "tu"].includes(profile.role ?? "") && daftarWali.length > 0 && (
              <section className="panel" style={{ marginBottom: 12 }}>
                <div className="panelHead"><h2>Lihat sebagai wali kelas</h2></div>
                <p className="muted">Masuk ke tampilan wali kelas tanpa keluar dari akun admin. Sesi tetap akunmu, jadi catatan yang disimpan tercatat atas namamu.</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <select value={waliDipilih} onChange={(e) => setWaliDipilih(e.target.value)} aria-label="Pilih wali kelas" style={{ flex: "1 1 220px", padding: "10px 12px", borderRadius: 12 }}>
                    {daftarWali.map((w) => (
                      <option key={w.kelas} value={`${w.kelas}|${w.nama}`}>{w.kelas} · {w.nama}</option>
                    ))}
                  </select>
                  <button className="primary" onClick={() => {
                    const [kelas, nama] = waliDipilih.split("|");
                    setSamaran({ nama, kelas });
                    setActive("Dashboard");
                  }}>Lihat sebagai Wali Kelas</button>
                </div>
              </section>
            )}
            <WaliKelas />
          </>
        ))}
        {bungkus("Ujian", active === "Ujian", <KartuUjian />)}
        {bungkus("Rapor ASTS", active === "Rapor ASTS", <RaporAsts />)}
        {bungkus("Ekstrakurikuler", active === "Ekstrakurikuler", <Ekstrakurikuler />)}
        {bungkus(
          "BK",
          bkViews.includes(active),
          <ModulBK view={bkViews.includes(active) ? active : "BK"} />
        )}
        {bungkus("Persuratan", active === "Persuratan", <ModulSurat />)}
        {bungkus("Nomor & Klasifikasi", active === "Nomor & Klasifikasi", <PengaturanSurat />)}
        {bungkus(
          "Dashboard",
          isDashboard,
          peranMobile ? (
            <DashboardPeran role={peranEfektif ?? ""} nama={samaran?.nama || profile.nama_lengkap || ""} keBagian={setActive} />
          ) : (
            <>
              <section className="greeting">
                <h2>Selamat datang, {profile.nama_lengkap?.split(" ")[0] || "Pengguna"}</h2>
                <p>
                  {isBK
                    ? "Pantau kehadiran, pelanggaran, layanan, dan riwayat BK siswa dari satu tempat."
                    : "Kelola data madrasah dengan alur kerja yang ringkas dan terpusat."}
                </p>
              </section>

              <section className="cards" aria-label="Ringkasan data">
                {stats.map((x) => (
                  <article className={`statCard tone-${x.tone}`} key={x.label}>
                    <span className="statIcon">
                      <x.icon size={22} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div>
                      <small>{x.label}</small>
                      <strong><AngkaNaik nilai={x.value} /></strong>
                      <em>{x.context}</em>
                    </div>
                  </article>
                ))}
              </section>

              <style>{`
.dashBawah { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
@media (min-width: 951px) and (min-height: 560px) {
  .dashBawah { grid-row: 3; min-height: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: stretch; }
  .dashBawah > .dashAnalitik { grid-column: 1 / span 3; min-height: 0; overflow-y: auto; }
  .dashBawah > .dashKalender { grid-column: 4; min-height: 0; overflow-y: auto; }
}`}</style>
              <UltahGuru keBagian={setActive} />
              <div className="dashBawah">
                <div className="dashAnalitik">
                  <div className="grid">
                    <AnalitikDashboard />
                  </div>
                </div>
                <div className="dashKalender">
                  <KalenderAgenda />
                </div>
              </div>
            </>
          ),
          true
        )}
        {active === "Lainnya" && peranMobile && (
          <div className="view">
            <div className="amMenuGrid">
              {(nav as readonly (readonly [string, any])[]).filter(([n]) => !diTabBawah.has(n)).map(([n, Ikon]) => (
                <button key={n} onClick={() => setActive(n)}><Ikon size={24} />{n}</button>
              ))}
              <button onClick={() => db.auth.signOut()}><LogOut size={24} />Keluar</button>
            </div>
            <p className="muted" style={{ marginTop: 14 }}>
              {profile.nama_lengkap || "Pengguna"} · {profile.role?.replace("_", " ")}. Menu yang jarang dipakai dikumpulkan di sini.
            </p>
          </div>
        )}
        {!isDashboard && !known && (
          <div className="view">
            <section className="panel">
              <div className="empty">
                <b>{labelHalaman}</b>
                <p>Modul ini belum tersedia.</p>
              </div>
            </section>
          </div>
        )}
      </main>
      {peranMobile && (
        <nav className="amBottom" aria-label="Navigasi bawah">
          {tabBawah.map((t) =>
            t.tengah ? (
              <button key={t.label} className="tengah" onClick={() => setActive(t.ke)} onTouchStart={() => prefetchMenu(t.ke)} aria-label={t.label}>
                <span><Plus size={26} /></span>{t.label}
              </button>
            ) : (
              <button key={t.label} className={active === t.ke || (t.ke === "Lainnya" && !diTabBawah.has(active) && active !== "Dashboard" && active !== "Dashboard BK") ? "tabBawah on" : "tabBawah"}
                onClick={() => setActive(t.ke)} aria-current={active === t.ke ? "page" : undefined}>
                <t.icon size={21} />{t.label}
              </button>
            ),
          )}
        </nav>
      )}
    </div>
  );
}
