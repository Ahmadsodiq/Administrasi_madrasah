-- ============================================================
-- KEHADIRAN TENDIK (staf non-guru, dicatat harian).
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan berulang.
-- Akses mengikuti kehadiran_guru: hanya yang bisa mengelola piket (is_pengelola_piket).
-- ============================================================

create table if not exists kehadiran_tendik (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null,
  gtk_id uuid not null,
  status text not null check (status in ('Hadir', 'Terlambat', 'Izin', 'Sakit', 'Dinas', 'Alpa')),
  jam_datang time,
  keterangan text,
  updated_at timestamptz default now(),
  unique (tanggal, gtk_id)
);

alter table kehadiran_tendik enable row level security;

drop policy if exists kt_baca on kehadiran_tendik;
drop policy if exists kt_tulis on kehadiran_tendik;
drop policy if exists kt_ubah on kehadiran_tendik;
drop policy if exists kt_hapus on kehadiran_tendik;

create policy kt_baca on kehadiran_tendik for select to authenticated
  using (is_pengelola_piket());

create policy kt_tulis on kehadiran_tendik for insert to authenticated
  with check (is_pengelola_piket());

create policy kt_ubah on kehadiran_tendik for update to authenticated
  using (is_pengelola_piket()) with check (is_pengelola_piket());

create policy kt_hapus on kehadiran_tendik for delete to authenticated
  using (is_pengelola_piket());
