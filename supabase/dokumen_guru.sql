-- Dokumen guru (menu Data Guru): link Google Drive per jenis dokumen
-- (ijazah, sertifikat profesi, transkrip, KTP, KK, SK pengangkatan, lainnya)
-- disimpan sebagai jsonb di kolom gtk.dokumen, mis. {"ijazah": "https://drive.google.com/..."}.
-- Saklar jenis dokumen yang dipakai ada di dokumen_guru_pengaturan.
-- Jalankan file ini sekali di Supabase SQL Editor. Aman dijalankan ulang.
alter table public.gtk add column if not exists dokumen jsonb not null default '{}'::jsonb;

create table if not exists public.dokumen_guru_pengaturan (
  id integer primary key check (id = 1),
  jenis_aktif jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.dokumen_guru_pengaturan disable row level security;
insert into public.dokumen_guru_pengaturan (id) values (1)
on conflict (id) do nothing;
