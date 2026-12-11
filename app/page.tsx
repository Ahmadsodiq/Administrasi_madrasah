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
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import ModulSiswa from "../components/ModulSiswa";
import ModulBK from "../components/ModulBK";
import ModulSurat from "../components/ModulSurat";
import PengaturanSurat from "../components/PengaturanSurat";
import DataGuru from "../components/DataGuru";
import Piket from "../components/Piket";
import PengingatPiket from "../components/PengingatPiket";
import WaliKelas from "../components/WaliKelas";
import KartuUjian from "../components/KartuUjian";
import RaporAsts from "../components/RaporAsts";
import SideNav from "../components/SideNav";
import WarnaTema from "../components/WarnaTema";
import AnalitikDashboard from "../components/AnalitikDashboard";
import AbsenFinger from "../components/AbsenFinger";
import KalenderAgenda from "../components/KalenderAgenda";
import Ekstrakurikuler from "../components/Ekstrakurikuler";
import BukuTamu from "../components/BukuTamu";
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
  ["Buku Tamu", BookUser],
  ["Absen Finger", Fingerprint],
  ["Wali Kelas", BookOpenCheck],
  ["Ujian", ClipboardList],
  ["Rapor ASTS", Award],
  ["Ekstrakurikuler", Trophy],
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
  ["Buku Tamu", BookUser],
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
        setActive(data.role === "bk" ? "Dashboard BK" : "Dashboard");
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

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
    active === "Data Siswa" || active === "Data Guru" || active === "Piket" || active === "Buku Tamu" || active === "Absen Finger" || active === "Wali Kelas" || active === "Ujian" || active === "Rapor ASTS" || active === "Ekstrakurikuler" || active === "Persuratan" || active === "Nomor & Klasifikasi" || bkViews.includes(active);

  return (
    <div className="shell">
      <div className={open ? "scrim open" : "scrim"} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={open ? "side open" : "side"} aria-label="Menu utama">
        <div className="sideBrand">
          <span className="logo logoImg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_URL} alt="Logo madrasah" />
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
          <WarnaTema />
          <ThemeSwitch theme={theme} iconOnly variant="rise" onThemeChange={gantiTema} />
        </header>

        {["admin", "kepala_madrasah", "tu", "piket"].includes(profile.role ?? "") && <PengingatPiket />}

        <div className={isDashboard ? "view dash" : "view"} key={active}>
          {active === "Data Siswa" && <ModulSiswa />}
          {active === "Data Guru" && <DataGuru />}
          {active === "Piket" && <Piket />}
          {active === "Buku Tamu" && <BukuTamu bolehAtur={!isPiket} />}
          {active === "Absen Finger" && <AbsenFinger />}
          {active === "Wali Kelas" && <WaliKelas />}
          {active === "Ujian" && <KartuUjian />}
          {active === "Rapor ASTS" && <RaporAsts />}
          {active === "Ekstrakurikuler" && <Ekstrakurikuler />}
          {bkViews.includes(active) && <ModulBK view={active} />}
          {active === "Persuratan" && <ModulSurat />}
          {active === "Nomor & Klasifikasi" && <PengaturanSurat />}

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

              <style>{`
.dashBawah { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
@media (min-width: 951px) and (min-height: 560px) {
  .dashBawah { grid-row: 3; min-height: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: stretch; }
  .dashBawah > .dashAnalitik { grid-column: 1 / span 3; min-height: 0; overflow-y: auto; }
  .dashBawah > .dashKalender { grid-column: 4; min-height: 0; overflow-y: auto; }
}`}</style>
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
