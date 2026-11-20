"use client";

import { useEffect, useState } from "react";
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
  GraduationCap,
  LogOut,
  Menu,
  X,
  ChevronRight,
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
import SideNav from "../components/SideNav";
import { muatKepala } from "../lib/kepala";
import { sc } from "../lib/teks";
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

const TONES = ["yellow", "teal", "orange", "purple"];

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
            <span className="logo">AM</span>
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
  const total = stats.reduce((n, x) => n + x.value, 0);
  const maxStat = Math.max(1, ...stats.map((x) => x.value));
  const CIRC = 2 * Math.PI * 46;
  let acc = 0;
  const donut = stats.map((x) => {
    const len = total ? (x.value / total) * CIRC : 0;
    const d = { label: x.label, tone: x.tone, len: Math.max(0, len - (total && len > 4 ? 3 : 0)), off: acc };
    acc += len;
    return d;
  });
  const isDashboard = active === "Dashboard" || active === "Dashboard BK";
  const known =
    active === "Data Siswa" || active === "Data Guru" || active === "Piket" || active === "Wali Kelas" || active === "Persuratan" || active === "Nomor & Klasifikasi" || bkViews.includes(active);

  return (
    <div className="shell">
      <div className={open ? "scrim open" : "scrim"} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={open ? "side open" : "side"} aria-label="Menu utama">
        <div className="sideBrand">
          <span className="logo">AM</span>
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
          <ThemeSwitch theme={theme} iconOnly variant="rise" onThemeChange={gantiTema} />
        </header>

        <div className={isDashboard ? "view dash" : "view"} key={active}>
          {active === "Data Siswa" && <ModulSiswa />}
          {active === "Data Guru" && <DataGuru />}
          {active === "Piket" && <Piket />}
          {active === "Wali Kelas" && <WaliKelas />}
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

              <div className="grid">
                <section className="panel" aria-label="Perbandingan data">
                  <div className="panelHead">
                    <h3>Perbandingan data</h3>
                    <span className="pill">{total.toLocaleString("id-ID")} catatan</span>
                  </div>
                  <div className="bars">
                    {stats.map((x) => (
                      <div className="barRow" key={x.label}>
                        <span>{x.label}</span>
                        <div className="barTrack">
                          <i className={`tone-${x.tone}`} style={{ width: `${Math.max(3, Math.round((x.value / maxStat) * 100))}%` }} />
                        </div>
                        <b>{x.value.toLocaleString("id-ID")}</b>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="panel donutPanel" aria-label="Komposisi data">
                  <div className="panelHead">
                    <h3>Komposisi</h3>
                  </div>
                  <div className="donutWrap">
                    <svg viewBox="0 0 120 120" role="img" aria-label="Komposisi data">
                      <circle className="ringBg" cx="60" cy="60" r="46" />
                      {donut.map((d) => (
                        <circle
                          key={d.label}
                          className={`ringSeg tone-${d.tone}`}
                          cx="60"
                          cy="60"
                          r="46"
                          strokeDasharray={`${d.len} ${CIRC - d.len}`}
                          strokeDashoffset={-d.off}
                          transform="rotate(-90 60 60)"
                        />
                      ))}
                    </svg>
                    <div className="donutCenter">
                      <strong>{total.toLocaleString("id-ID")}</strong>
                      <small>Total</small>
                    </div>
                  </div>
                  <ul className="legend">
                    {stats.map((x) => (
                      <li key={x.label}>
                        <i className={`dot tone-${x.tone}`} />
                        {x.label}
                        <b>{x.value.toLocaleString("id-ID")}</b>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="panel mini" aria-label="Aksi cepat">
                  <h3>Mulai pekerjaan</h3>
                  {nav.slice(1, 5).map(([n, I], i) => (
                    <button className="quick" key={n} onClick={() => setActive(n)}>
                      <span>
                        <i className={`quickIcon tone-${TONES[i % TONES.length]}`}>
                          <I size={18} strokeWidth={1.9} aria-hidden="true" />
                        </i>
                        {sc(n)}
                      </span>
                      <ChevronRight size={17} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  ))}
                </section>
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
