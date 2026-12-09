-- Tabel nilai ASTS (Asesmen Sumatif Tengah Semester), per siswa per mapel per semester.
-- Dipakai menu Rapor ASTS. Nilai diimpor dari Excel (mis. ekspor RDM) lewat
-- komponen ImportNilai (tabel "nilai_asts"); mengimpor ulang menimpa nilai
-- semester yang sama. Jalankan file ini sekali di Supabase SQL Editor.
create table if not exists public.nilai_asts (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  semester integer not null check (semester between 1 and 6),
  mapel text not null,
  nilai numeric not null check (nilai >= 0 and nilai <= 100),
  tapel text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (siswa_id, semester, mapel)
);
alter table public.nilai_asts disable row level security;

-- Tabel nilai semester (Buku Induk) — sudah dipakai ImportNilai; dibuat bila belum ada.
create table if not exists public.nilai_siswa (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  semester integer not null check (semester between 1 and 8),
  mapel text not null,
  nilai numeric not null check (nilai >= 0 and nilai <= 100),
  tapel text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (siswa_id, semester, mapel)
);
alter table public.nilai_siswa disable row level security;
