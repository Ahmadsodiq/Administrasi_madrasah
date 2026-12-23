-- e-Sarpras Administrasi Madrasah: inventaris barang, ruangan, peminjaman,
-- perbaikan, pengadaan, penghapusan, dan saklar bagian.
-- Jalankan file ini sekali di Supabase SQL Editor. Aman dijalankan ulang.
--
-- Akun petugas sarpras: buat user di Supabase Authentication > Users,
-- lalu isi tabel profiles untuk user itu dengan role = 'sarpras', contoh:
--   insert into public.profiles (id, nama_lengkap, role)
--   values ('<uuid-user>', 'Nama Petugas', 'sarpras')
--   on conflict (id) do update set role = 'sarpras';
-- Petugas sarpras yang login langsung masuk halaman e-Sarpras saja.

create table if not exists public.sarpras_ruangan (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  jenis text not null default 'Lainnya',
  gedung_lantai text,
  luas_m2 numeric,
  kapasitas integer,
  penanggung_jawab text,
  kondisi text not null default 'Baik',
  foto_url text,
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_barang (
  id uuid primary key default gen_random_uuid(),
  kode_barang text unique,
  nama text not null,
  kategori text not null default 'Lainnya',
  merk_tipe text,
  jumlah integer not null default 1,
  satuan text not null default 'unit',
  kondisi text not null default 'Baik',
  ruangan_id uuid references public.sarpras_ruangan(id) on delete set null,
  sumber_dana text,
  tahun_perolehan integer,
  harga numeric,
  foto_url text,
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_peminjaman (
  id uuid primary key default gen_random_uuid(),
  nama_peminjam text not null,
  barang_id uuid references public.sarpras_barang(id) on delete set null,
  nama_barang text,
  jumlah integer not null default 1,
  keperluan text,
  tanggal_pinjam date not null default current_date,
  rencana_kembali date,
  tanggal_kembali date,
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_perbaikan (
  id uuid primary key default gen_random_uuid(),
  barang_id uuid references public.sarpras_barang(id) on delete set null,
  nama_barang text,
  kerusakan text not null,
  tanggal_lapor date not null default current_date,
  pelapor text,
  status text not null default 'Dilaporkan',
  tanggal_selesai date,
  biaya numeric,
  teknisi text,
  foto_url text,
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_pengadaan (
  id uuid primary key default gen_random_uuid(),
  nama_barang text not null,
  kategori text,
  jumlah integer not null default 1,
  satuan text not null default 'unit',
  perkiraan_harga numeric,
  alasan text,
  prioritas text not null default 'Sedang',
  tahun_anggaran integer,
  status text not null default 'Usulan',
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_penghapusan (
  id uuid primary key default gen_random_uuid(),
  barang_id uuid references public.sarpras_barang(id) on delete set null,
  nama_barang text not null,
  jumlah integer not null default 1,
  alasan text not null default 'Rusak Berat',
  tanggal_hapus date not null default current_date,
  nomor_berita_acara text,
  keterangan text,
  created_at timestamptz not null default now()
);

create table if not exists public.sarpras_pengaturan (
  id integer primary key check (id = 1),
  bagian_aktif jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.sarpras_ruangan disable row level security;
alter table public.sarpras_barang disable row level security;
alter table public.sarpras_peminjaman disable row level security;
alter table public.sarpras_perbaikan disable row level security;
alter table public.sarpras_pengadaan disable row level security;
alter table public.sarpras_penghapusan disable row level security;
alter table public.sarpras_pengaturan disable row level security;

insert into public.sarpras_pengaturan (id) values (1)
on conflict (id) do nothing;

-- Bucket foto e-Sarpras (upload langsung dari aplikasi, foto terkompres otomatis)
insert into storage.buckets (id, name, public)
values ('sarpras', 'sarpras', true)
on conflict (id) do nothing;

drop policy if exists "foto sarpras bisa dilihat publik" on storage.objects;
create policy "foto sarpras bisa dilihat publik"
  on storage.objects for select to public
  using (bucket_id = 'sarpras');

drop policy if exists "petugas unggah foto sarpras" on storage.objects;
create policy "petugas unggah foto sarpras"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'sarpras');

drop policy if exists "petugas ubah foto sarpras" on storage.objects;
create policy "petugas ubah foto sarpras"
  on storage.objects for update to authenticated
  using (bucket_id = 'sarpras') with check (bucket_id = 'sarpras');

drop policy if exists "petugas hapus foto sarpras" on storage.objects;
create policy "petugas hapus foto sarpras"
  on storage.objects for delete to authenticated
  using (bucket_id = 'sarpras');
