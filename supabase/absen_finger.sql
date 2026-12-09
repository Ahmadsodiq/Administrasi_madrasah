-- Absen Finger guru — MTs Al Qodiri
-- Cara pakai: buka Supabase Dashboard > SQL Editor > New query,
-- tempel seluruh isi file ini, lalu tekan Run. Jalankan sekali saja.
--
-- Tabel absen_finger: satu baris per guru per tanggal, berisi jam hadir
-- dan jam pulang (format sama seperti file rekap fingerprint lama).
-- Kolom finger_* di tabel gtk: pengaturan jam kerja tiap guru
-- (jam masuk, jam pulang, wajib pagi, aktif di absen finger).
-- Semua guru otomatis aktif; guru yang tidak mengajar pagi tinggal
-- dimatikan "Wajib pagi"-nya di menu Pengaturan Guru.

create table if not exists public.absen_finger (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.gtk (id) on delete cascade,
  tanggal date not null,
  jam_hadir time,
  jam_pulang time,
  status text check (status is null or status in ('Hadir', 'Terlambat', 'Izin', 'Sakit', 'Dinas', 'Alpa')),
  keterangan text,
  dicatat_oleh text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guru_id, tanggal)
);

create index if not exists absen_finger_tanggal_idx on public.absen_finger (tanggal);
create index if not exists absen_finger_guru_idx on public.absen_finger (guru_id);

-- PENTING: tabel baru di Supabase bisa terkunci Row Level Security (RLS)
-- tanpa policy, sehingga semua simpan ditolak dengan error
-- "new row violates row-level security policy for table absen_finger".
-- Matikan RLS untuk tabel ini, sama seperti tabel lain di aplikasi
-- (siswa, gtk, kehadiran_guru) yang bisa dibaca/ditulis aplikasi.
alter table public.absen_finger disable row level security;

alter table public.gtk add column if not exists finger_jam_masuk time default '07:00';
alter table public.gtk add column if not exists finger_jam_pulang time default '14:00';
alter table public.gtk add column if not exists finger_wajib_pagi boolean not null default true;
alter table public.gtk add column if not exists finger_aktif boolean not null default true;

-- Pengaturan jam kerja per bulan (agar jam bisa berbeda tiap bulan).
-- Satu baris per guru per bulan ("YYYY-MM", contoh 2026-12).
-- Bila suatu bulan belum diatur untuk seorang guru, yang dipakai adalah
-- jam standar guru itu di tabel gtk (kolom finger_* di atas).
create table if not exists public.absen_finger_pengaturan (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.gtk (id) on delete cascade,
  bulan text not null,
  jam_masuk time,
  jam_pulang time,
  wajib_pagi boolean not null default true,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guru_id, bulan)
);

create index if not exists absen_finger_pengaturan_bulan_idx on public.absen_finger_pengaturan (bulan);

-- Sama seperti tabel absen_finger: matikan RLS supaya aplikasi bisa
-- menyimpan (tanpa ini simpan ditolak "violates row-level security policy").
alter table public.absen_finger_pengaturan disable row level security;

-- Beri tahu API Supabase (PostgREST) untuk memuat ulang daftar tabel,
-- supaya tabel baru langsung terlihat oleh aplikasi tanpa harus menekan
-- tombol "Reload schema cache" di Dashboard.
notify pgrst, 'reload schema';
