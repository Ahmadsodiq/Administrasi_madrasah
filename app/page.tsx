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
  GraduationCap,
  LogOut,
  Search,
  Menu,
  X,
  ChevronRight,
  UserRound,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import ModulSiswa from "../components/ModulSiswa";
import ModulBK from "../components/ModulBK";
import ModulSurat from "../components/ModulSurat";
import PengaturanSurat from "../components/PengaturanSurat";
import DataGuru from "../components/DataGuru";
import { muatKepala } from "../lib/kepala";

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
  ["BK", HeartHandshake],
  ["Persuratan", FileText],
  ["Nomor & Klasifikasi", Hash],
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
    const { error } = await db.auth.signInWithPassword({ email, password });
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
          <div className="brandOrb">AM</div>
          <p className="eyebrow">SISTEM TERPADU</p>
          <h1>
            Administrasi
            <br />
            Madrasah
          </h1>
          <p className="muted">
            Masuk untuk mengelola administrasi dan layanan BK.
          </p>
          <form onSubmit={login}>
            <label>
              Email
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
                placeholder="nama@madrasah.sch.id"
              />
            </label>
            <label>
              Password
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                required
                placeholder="••••••••"
              />
            </label>
            {error && <p className="error">{error}</p>}
            <button className="primary">
              Masuk <ChevronRight size={18} />
            </button>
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
  const nav = isBK ? bkNav : adminNav;
  const isDashboard = active === "Dashboard" || active === "Dashboard BK";
  const known =
    active === "Data Siswa" || active === "Data Guru" || active === "Persuratan" || active === "Nomor & Klasifikasi" || bkViews.includes(active);

  return (
    <div className="shell">
      <aside className={open ? "side open" : "side"}>
        <div className="sideBrand">
          <span className="logo">AM</span>
          <div>
            <b>Admin Madrasah</b>
            <small>
              {isBK ? "Modul Bimbingan Konseling" : "Sistem Administrasi"}
            </small>
          </div>
          <button className="mobileX" onClick={() => setOpen(false)}>
            <X />
          </button>
        </div>

        <nav>
          {nav.map(([n, I]) => (
            <button
              key={n}
              className={active === n ? "nav active" : "nav"}
              onClick={() => {
                setActive(n);
                setOpen(false);
              }}
            >
              <I size={19} />
              <span>{n}</span>
            </button>
          ))}
        </nav>

        <div className="user">
          <UserRound />
          <div>
            <b>{profile.nama_lengkap || "Pengguna"}</b>
            <small>{profile.role?.replace("_", " ")}</small>
          </div>
          <button onClick={() => db.auth.signOut()} title="Keluar">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="content">
        <header>
          <button className="hamb" onClick={() => setOpen(true)}>
            <Menu />
          </button>
          <div>
            <p className="eyebrow">ADMINISTRASI MADRASAH</p>
            <h2>{active}</h2>
          </div>
          <div className="search">
            <Search size={18} />
            <input placeholder="Cari siswa atau data..." />
          </div>
        </header>

        {active === "Data Siswa" && <ModulSiswa />}
        {active === "Data Guru" && <DataGuru />}
        {bkViews.includes(active) && <ModulBK view={active} />}
        {active === "Persuratan" && <ModulSurat />}
        {active === "Nomor & Klasifikasi" && <PengaturanSurat />}

        {isDashboard && (
          <>
            <section className="hero">
              <div>
                <span className="pill">
                  {isBK ? "Ruang Kerja BK" : "Pusat Administrasi"}
                </span>
                <h1>
                  Selamat datang,{" "}
                  {profile.nama_lengkap?.split(" ")[0] || "Pengguna"}.
                </h1>
                <p>
                  {isBK
                    ? "Pantau kehadiran, pelanggaran, layanan, dan riwayat BK siswa dari satu tempat."
                    : "Kelola data madrasah dengan alur kerja yang ringkas dan terpusat."}
                </p>
              </div>
              <div className="heroOrb">{new Date().getDate()}</div>
            </section>

            <section className="cards">
              <Stat title="Siswa" value={counts.siswa} color="blue" />
              <Stat title="Absensi tercatat" value={counts.absen} color="green" />
              <Stat
                title="Pelanggaran"
                value={counts.pelanggaran}
                color="orange"
              />
              <Stat title="Layanan BK" value={counts.layanan} color="purple" />
            </section>

            <section className="grid">
              <article className="panel">
                <div className="panelHead">
                  <div>
                    <p className="eyebrow">RINGKASAN</p>
                    <h3>Aktivitas terbaru</h3>
                  </div>
                  <button className="ghost">Lihat semua</button>
                </div>
                <div className="empty">
                  <HeartHandshake />
                  <b>Siap digunakan</b>
                  <p>
                    Data terbaru akan muncul otomatis setelah petugas mulai
                    menginput aktivitas.
                  </p>
                </div>
              </article>

              <article className="panel mini">
                <p className="eyebrow">AKSI CEPAT</p>
                <h3>Mulai pekerjaan</h3>
                {nav.slice(1, 4).map(([n, I]) => (
                  <button
                    className="quick"
                    key={n}
                    onClick={() => setActive(n)}
                  >
                    <span>
                      <I size={18} />
                      {n}
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </article>
            </section>
          </>
        )}

        {!isDashboard && !known && (
          <section className="panel">
            <div className="empty">
              <b>{active}</b>
              <p>Modul ini belum dibuat.</p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function Stat({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: string;
}) {
  return (
    <article className={"stat " + color}>
      <span className="dot"></span>
      <p>{title}</p>
      <strong>{value}</strong>
      <small>Data tersinkron</small>
    </article>
  );
}
