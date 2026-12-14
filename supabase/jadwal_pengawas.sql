-- Jadwal Pengawas ujian (menu Ujian > Jadwal Pengawas).
-- Satu pengawas per kelas, per tanggal dan sesi, terpisah per jenis ujian
-- (ASTS/ASAS/ASAT). Diisi manual atau import Excel dari aplikasi.
-- Jalankan file ini sekali di Supabase SQL Editor. Aman dijalankan ulang.
create table if not exists public.jadwal_pengawas (
  id uuid primary key default gen_random_uuid(),
  jenis_ujian text not null check (jenis_ujian in ('ASTS', 'ASAS', 'ASAT')),
  tanggal date not null,
  sesi text not null default 'Sesi 1',
  kelas text not null,
  mapel text,
  pengawas text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (jenis_ujian, tanggal, sesi, kelas)
);
alter table public.jadwal_pengawas disable row level security;

-- Saklar fitur Jadwal Pengawas (satu baris, id = 1).
create table if not exists public.jadwal_pengawas_pengaturan (
  id integer primary key check (id = 1),
  kolom_mapel boolean not null default true,
  kolom_ttd boolean not null default true,
  fitur_import boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.jadwal_pengawas_pengaturan disable row level security;
insert into public.jadwal_pengawas_pengaturan (id) values (1)
on conflict (id) do nothing;
