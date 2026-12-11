-- ============================================================
-- Buku Tamu Digital — Administrasi Madrasah
-- Jalankan sekali di Supabase SQL Editor (project yang sama
-- dengan aplikasi). Aman dijalankan ulang.
-- ============================================================

-- Data kunjungan tamu
create table if not exists public.buku_tamu (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  instansi text,
  alamat text,
  telepon text,
  keperluan text,
  bertemu text,
  rombongan integer default 1,
  catatan text,
  tanda_tangan text, -- gambar tanda tangan (data URL PNG)
  foto text,         -- foto tamu terkompres (data URL JPEG)
  jam_masuk timestamptz not null default now(),
  jam_keluar timestamptz,
  sumber text default 'tamu', -- 'tamu' = isi sendiri, 'petugas' = ditambah manual
  created_at timestamptz not null default now()
);

create index if not exists buku_tamu_jam_masuk_idx
  on public.buku_tamu (jam_masuk desc);

-- Pengaturan buku tamu (satu baris, id = 1).
-- Semua tombol aktif/nonaktif di menu Pengaturan tersimpan di sini.
create table if not exists public.buku_tamu_pengaturan (
  id integer primary key default 1,
  aktif boolean not null default true,
  judul_sambutan text not null default 'Selamat Datang',
  subjudul text not null default 'Silakan isi buku tamu berikut ini.',
  -- Kolom formulir tamu yang ditampilkan
  kolom_instansi boolean not null default true,
  kolom_alamat boolean not null default false,
  kolom_telepon boolean not null default true,
  kolom_keperluan boolean not null default true,
  kolom_bertemu boolean not null default true,
  kolom_rombongan boolean not null default true,
  kolom_catatan boolean not null default false,
  kolom_tanda_tangan boolean not null default true,
  kolom_foto boolean not null default false,
  -- Fitur di menu Buku Tamu
  fitur_jam_keluar boolean not null default true,
  fitur_tambah_manual boolean not null default true,
  fitur_statistik boolean not null default true,
  fitur_ekspor boolean not null default true,
  -- Pilihan keperluan, satu baris satu pilihan
  daftar_keperluan text not null default E'Bertemu Kepala Madrasah\nUrusan Tata Usaha\nWali Murid\nDinas / Instansi\nLainnya',
  -- URL gambar latar halaman tamu (kosong = latar bawaan)
  gambar_latar text,
  updated_at timestamptz not null default now(),
  constraint buku_tamu_pengaturan_satu_baris check (id = 1)
);

insert into public.buku_tamu_pengaturan (id)
values (1)
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- Keamanan (RLS):
-- - Tamu (tanpa login) hanya boleh MENAMBAH data kunjungan,
--   dan itu pun hanya saat buku tamu sedang aktif.
--   Tamu tidak bisa membaca data tamu lain.
-- - Pengguna yang login (admin/piket) akses penuh.
-- ------------------------------------------------------------
alter table public.buku_tamu enable row level security;
alter table public.buku_tamu_pengaturan enable row level security;

drop policy if exists "tamu boleh mengisi buku tamu" on public.buku_tamu;
create policy "tamu boleh mengisi buku tamu"
  on public.buku_tamu
  for insert
  to anon
  with check (
    coalesce((select aktif from public.buku_tamu_pengaturan where id = 1), false)
  );

drop policy if exists "petugas akses penuh buku tamu" on public.buku_tamu;
create policy "petugas akses penuh buku tamu"
  on public.buku_tamu
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "tamu boleh membaca pengaturan buku tamu" on public.buku_tamu_pengaturan;
create policy "tamu boleh membaca pengaturan buku tamu"
  on public.buku_tamu_pengaturan
  for select
  to anon
  using (true);

drop policy if exists "petugas akses penuh pengaturan buku tamu" on public.buku_tamu_pengaturan;
create policy "petugas akses penuh pengaturan buku tamu"
  on public.buku_tamu_pengaturan
  for all
  to authenticated
  using (true)
  with check (true);

-- ------------------------------------------------------------
-- Gambar latar halaman tamu (diunggah admin dari Pengaturan)
-- ------------------------------------------------------------
alter table public.buku_tamu_pengaturan
  add column if not exists gambar_latar text;

insert into storage.buckets (id, name, public)
values ('buku-tamu', 'buku-tamu', true)
on conflict (id) do nothing;

drop policy if exists "gambar buku tamu bisa dilihat publik" on storage.objects;
create policy "gambar buku tamu bisa dilihat publik"
  on storage.objects
  for select
  to public
  using (bucket_id = 'buku-tamu');

drop policy if exists "petugas unggah gambar buku tamu" on storage.objects;
create policy "petugas unggah gambar buku tamu"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'buku-tamu');

drop policy if exists "petugas ubah gambar buku tamu" on storage.objects;
create policy "petugas ubah gambar buku tamu"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'buku-tamu')
  with check (bucket_id = 'buku-tamu');

drop policy if exists "petugas hapus gambar buku tamu" on storage.objects;
create policy "petugas hapus gambar buku tamu"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'buku-tamu');
