"use client";

import { useEffect, useRef, useState } from "react";
import {
  Home,
  Users,
  HeartHandshake,
  ClipboardCheck,
  TriangleAlert,
  FileText,
  Hash,
  CalendarCheck,
  BookOpenCheck,
  ClipboardList,
  GraduationCap,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  X,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import ModulSiswa from "../components/ModulSiswa";
import ModulBK from "../components/ModulBK";
import ModulSurat from "../components/ModulSurat";
import PengaturanSurat from "../components/PengaturanSurat";
import DataGuru from "../components/DataGuru";
import Piket from "../components/Piket";
import WaliKelas from "../components/WaliKelas";
import KartuUjian from "../components/KartuUjian";
import SideNav from "../components/SideNav";
import WarnaTema from "../components/WarnaTema";
import AnalitikDashboard from "../components/AnalitikDashboard";
import { muatKepala } from "../lib/kepala";
import { sc } from "../lib/teks";
import { LOGO_URL } from "../lib/identitas";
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
  ["Wali Kelas", BookOpenCheck],
  ["Ujian", ClipboardList],
  ["BK", HeartHandshake],
  ["Persuratan", FileText],
  ["Nomor & Klasifikasi", Hash],
] as const;

const waliNav = [
  ["Dashboard", Home],
  ["Wali Kelas", BookOpenCheck],
] as const;

const piketNav = [
  ["Dashboard", Home],
  ["Piket", CalendarCheck],
] as const;

const bkNav = [
  ["Dashboard BK", Home],
  ["Absensi Harian", ClipboardCheck],
  ["Pelanggaran", TriangleAlert],
  ["Layanan BK", HeartHandshake],
  ["Riwayat Siswa", Users],
  ["Dokumen BK", FileText],
] as const;

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [active, setActive] = useState("Dashboard");
  const [open, setOpen] = useState(false);
  const [ciut, setCiut] = useState(false);
  // Keep-alive: menu yang sudah dibuka tetap terpasang di belakang layar,
  // jadi pindah menu tidak fetch ulang dari Supabase. "BK" dan "Dashboard"
  // adalah kunci bersama untuk sub-menu BK dan kedua varian dashboard.
  const [dikunjungi, setDikunjungi] = useState<string[]>(["Dashboard"]);
  const [segar, setSegar] = useState<Record<string, number>>({});
  const kunjungTerakhir = useRef<Record<string, number>>({});
  const prefetchJalan = useRef(false);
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

  const userId = session?.user.id;

  // Tema: render pertama selalu "light" (sama dengan server), lalu disinkronkan dari <html>.
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  }, []);

  // Sidebar lipat: render pertama selalu terbentang (sama dengan server),
  // lalu disinkronkan dari localStorage agar pilihanmu ingat setelah refresh.
  useEffect(() => {
    try {
      setCiut(localStorage.getItem("am-sidebar-ciut") === "1");
    } catch {}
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

  function aturCiut(next: boolean) {
    setCiut(next);
    try {
      localStorage.setItem("am-sidebar-ciut", next ? "1" : "0");
    } catch {}
  }

  const BATAS_BASI_MS = 5 * 60 * 1000; // kembali setelah >5 menit: muat ulang sekali

  function kunciUntuk(menu: string) {
    if (bkViews.includes(menu)) return "BK";
    if (menu === "Dashboard" || menu === "Dashboard BK") return "Dashboard";
    return menu;
  }

  function pilihMenu(n: string) {
    const kunci = kunciUntuk(n);
    const sekarang = Date.now();
    const terakhir = kunjungTerakhir.current[kunci] ?? 0;
    kunjungTerakhir.current[kunci] = sekarang;
    // Menu yang terakhir dibuka lebih dari 5 menit lalu dianggap basi:
    // pasang ulang modul itu saja, yang lain tetap hidup.
    if (terakhir && sekarang - terakhir > BATAS_BASI_MS) {
      setSegar((s) => ({ ...s, [kunci]: (s[kunci] ?? 0) + 1 }));
    }
    setDikunjungi((d) => (d.includes(kunci) ? d : [...d, kunci]));
    setActive(n);
    setOpen(false);
  }

  // Tombol "Muat ulang" di header: pasang ulang menu yang sedang dibuka saja.
  function muatUlangAktif() {
    const kunci = kunciUntuk(active);
    setSegar((s) => ({ ...s, [kunci]: (s[kunci] ?? 0) + 1 }));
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
        setActive(data.role === "bk" ? "Dashboard BK" : "Dashboard");
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Prefetch: setelah masuk, pasang semua menu peran ini satu per satu
  // di belakang layar (berjarak 500ms supaya tidak berebut koneksi).
  // Jadi kunjungan pertama ke tiap menu pun sudah tidak loading lagi.
  // Dilewati kalau pengguna menghemat data atau sinyalnya sangat lambat.
  useEffect(() => {
    if (!profile || prefetchJalan.current) return;
    prefetchJalan.current = true;
    try {
      const conn = (navigator as any)?.connection;
      if (conn?.saveData || conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") return;
    } catch {}
    const daftarNav: readonly (readonly [string, unknown])[] = profile.role === "bk" ? bkNav : profile.role === "piket" ? piketNav : profile.role === "wali_kelas" ? waliNav : adminNav;
    const kunci: string[] = [...new Set(daftarNav.map((item) => kunciUntuk(item[0])))].filter((k) => k !== "Dashboard");
    if (!kunci.length) return;
    let batal = false;
    const timer: ReturnType<typeof setTimeout>[] = [];
    kunci.forEach((k, i) => {
      timer.push(
        setTimeout(() => {
          if (!batal) setDikunjungi((d) => (d.includes(k) ? d : [...d, k]));
        }, 1500 + i * 500)
      );
    });
    return () => {
      batal = true;
      timer.forEach(clearTimeout);
    };
  }, [profile]);

  // 3. Statistik
  useEffect(() => {
    if (!profile) return;
    Promise.all([
      db.from("siswa").select("*", { count: "exact", head: true }),
      db.from("absensi_siswa").select("*", { count: "exact", head: true }),
      db.from("pelanggaran_siswa").select("*", { count: "exact", head: true }),
      db.from("layanan_bk").select("*", { count: "exact", head: true }),
    ]).then((r) =>
      setCounts({
        siswa: r[0].count || 0,
        absen: r[1].count || 0,
        pelanggaran: r[2].count || 0,
        layanan: r[3].count || 0,
      })
    );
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
              <img src={LOGO_URL} alt="Logo madrasah" />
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

  const isBK = profile.role === "bk";
  const labelHalaman = sc(active);
  const isPiket = profile.role === "piket";
  const isWali = profile.role === "wali_kelas";
  const nav = isBK ? bkNav : isPiket ? piketNav : isWali ? waliNav : adminNav;
  const stats = [
    { label: "Siswa", value: counts.siswa, context: "Terdaftar di sistem", icon: GraduationCap, tone: "yellow" },
    { label: "Absensi", value: counts.absen, context: "Catatan kehadiran", icon: ClipboardCheck, tone: "teal" },
    { label: "Pelanggaran", value: counts.pelanggaran, context: "Kasus tercatat", icon: TriangleAlert, tone: "orange" },
    { label: "Layanan BK", value: counts.layanan, context: "Sesi layanan", icon: HeartHandshake, tone: "purple" },
  ];
  const maxStat = Math.max(1, ...stats.map((x) => x.value));
  const isDashboard = active === "Dashboard" || active === "Dashboard BK";
  const known =
    active === "Data Siswa" || active === "Data Guru" || active === "Piket" || active === "Wali Kelas" || active === "Ujian" || active === "Persuratan" || active === "Nomor & Klasifikasi" || bkViews.includes(active);

  return (
    <div className={ciut ? "shell collapsed" : "shell"}>
      <div className={open ? "scrim open" : "scrim"} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={["side", open && "open", ciut && "collapsed"].filter(Boolean).join(" ")} aria-label="Menu utama">
        <div className="sideBrand">
          <span className="logo logoImg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_URL} alt="Logo madrasah" />
            </span>
          <div>
            <b>Administrasi Madrasah</b>
            <small>MTs Al-Qodiri 1 Jember</small>
          </div>
          <button
            className="collapseBtn"
            onClick={() => aturCiut(!ciut)}
            aria-label={ciut ? "Bentangkan menu" : "Lipatkan menu"}
            aria-expanded={!ciut}
            title={ciut ? "Bentangkan menu" : "Lipatkan menu"}
          >
            {ciut ? <PanelLeftOpen size={18} strokeWidth={1.75} /> : <PanelLeftClose size={18} strokeWidth={1.75} />}
          </button>
          <button className="mobileX" onClick={() => setOpen(false)} aria-label="Tutup menu">
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        <SideNav
          items={nav}
          active={active}
          collapsed={ciut}
          onSelect={pilihMenu}
          onPrefetch={(n) => {
            const k = kunciUntuk(n);
            setDikunjungi((d) => (d.includes(k) ? d : [...d, k]));
          }}
        />

        <div className="user">
          <Avatar name={profile.nama_lengkap || "Pengguna"} size="sm" />
          <div>
            <b>{profile.nama_lengkap || "Pengguna"}</b>
            <span className="userRole">{profile.role?.replace("_", " ") || "Pengguna"}</span>
          </div>
          <button onClick={() => db.auth.signOut()} title="Keluar" aria-label="Keluar dari akun">
            <LogOut size={18} strokeWidth={1.75} />
          </button>
        </div>

        <p className="sideFoot">MTs Al-Qodiri 1 Jember</p>
      </aside>

      <main className="content">
        <header>
          <button className="hamb" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu size={20} strokeWidth={1.75} />
          </button>
          <h1>{labelHalaman}</h1>
          <button
            type="button"
            className="arc-btn arc-btn-secondary arc-btn-md arc-icon"
            onClick={muatUlangAktif}
            disabled={!isDashboard && !known}
            title="Muat ulang menu ini"
            aria-label="Muat ulang menu ini"
          >
            <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <WarnaTema />
          <ThemeSwitch theme={theme} iconOnly variant="rise" onThemeChange={gantiTema} />
        </header>

        <div className={isDashboard ? "view dash" : "view"}>
          {dikunjungi.includes("Data Siswa") && (
            <div key={`Data Siswa-${segar["Data Siswa"] ?? 0}`} style={{ display: active === "Data Siswa" ? undefined : "none" }}>
              <ModulSiswa />
            </div>
          )}
          {dikunjungi.includes("Data Guru") && (
            <div key={`Data Guru-${segar["Data Guru"] ?? 0}`} style={{ display: active === "Data Guru" ? undefined : "none" }}>
              <DataGuru />
            </div>
          )}
          {dikunjungi.includes("Piket") && (
            <div key={`Piket-${segar["Piket"] ?? 0}`} style={{ display: active === "Piket" ? undefined : "none" }}>
              <Piket />
            </div>
          )}
          {dikunjungi.includes("Wali Kelas") && (
            <div key={`Wali Kelas-${segar["Wali Kelas"] ?? 0}`} style={{ display: active === "Wali Kelas" ? undefined : "none" }}>
              <WaliKelas />
            </div>
          )}
          {dikunjungi.includes("Ujian") && (
            <div key={`Ujian-${segar["Ujian"] ?? 0}`} style={{ display: active === "Ujian" ? undefined : "none" }}>
              <KartuUjian />
            </div>
          )}
          {dikunjungi.includes("BK") && (
            <div key={`BK-${segar["BK"] ?? 0}`} style={{ display: bkViews.includes(active) ? undefined : "none" }}>
              <ModulBK view={bkViews.includes(active) ? active : "BK"} />
            </div>
          )}
          {dikunjungi.includes("Persuratan") && (
            <div key={`Persuratan-${segar["Persuratan"] ?? 0}`} style={{ display: active === "Persuratan" ? undefined : "none" }}>
              <ModulSurat />
            </div>
          )}
          {dikunjungi.includes("Nomor & Klasifikasi") && (
            <div key={`Nomor & Klasifikasi-${segar["Nomor & Klasifikasi"] ?? 0}`} style={{ display: active === "Nomor & Klasifikasi" ? undefined : "none" }}>
              <PengaturanSurat />
            </div>
          )}

          {isDashboard && (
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
                      <strong>{x.value.toLocaleString("id-ID")}</strong>
                      <em>{x.context}</em>
                    </div>
                    <span className="statBar">
                      <i style={{ width: `${Math.max(6, Math.round((x.value / maxStat) * 100))}%` }} />
                    </span>
                  </article>
                ))}
              </section>

            </>
          )}
          {dikunjungi.includes("Dashboard") && (
            <div className="grid" key={`Dashboard-${segar["Dashboard"] ?? 0}`} style={{ display: isDashboard ? undefined : "none" }}>
              <AnalitikDashboard />
            </div>
          )}

          {!isDashboard && !known && (
            <section className="panel">
              <div className="empty">
                <b>{labelHalaman}</b>
                <p>Modul ini belum tersedia.</p>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
