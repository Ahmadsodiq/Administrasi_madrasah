-- ============================================================
-- BERKAS SURAT (upload file PDF / foto untuk surat masuk dan keluar).
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan berulang.
-- Berkas disimpan di bucket PRIVAT; hanya pengelola surat (is_admin_surat) yang bisa membukanya.
-- ============================================================

-- 1. Bucket privat untuk berkas surat, maksimal 10 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'berkas-surat',
  'berkas-surat',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set public = false, file_size_limit = 10485760;

-- 2. Kolom lokasi berkas di tabel surat
alter table surat add column if not exists file_path text;

-- 3. Akses berkas: hanya yang boleh mengelola surat
drop policy if exists berkas_surat_baca on storage.objects;
drop policy if exists berkas_surat_tulis on storage.objects;
drop policy if exists berkas_surat_ubah on storage.objects;
drop policy if exists berkas_surat_hapus on storage.objects;

create policy berkas_surat_baca on storage.objects for select to authenticated
  using (bucket_id = 'berkas-surat' and is_admin_surat());

create policy berkas_surat_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'berkas-surat' and is_admin_surat());

create policy berkas_surat_ubah on storage.objects for update to authenticated
  using (bucket_id = 'berkas-surat' and is_admin_surat())
  with check (bucket_id = 'berkas-surat' and is_admin_surat());

create policy berkas_surat_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'berkas-surat' and is_admin_surat());
