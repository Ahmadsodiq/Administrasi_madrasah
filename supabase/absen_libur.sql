-- Hari libur absen finger — MTs Al Qodiri
-- Cara pakai: buka Supabase Dashboard > SQL Editor > New query,
-- tempel seluruh isi file ini, lalu tekan Run. Aman dijalankan ulang.
--
-- Tabel absen_libur: tanggal-tanggal libur tambahan (selain hari Minggu,
-- yang otomatis libur dan tidak perlu disimpan di sini).

create table if not exists public.absen_libur (
  tanggal date primary key,
  keterangan text,
  created_at timestamptz not null default now()
);

-- Sama seperti tabel absen finger lainnya: matikan RLS supaya aplikasi bisa menyimpan.
alter table public.absen_libur disable row level security;

notify pgrst, 'reload schema';
