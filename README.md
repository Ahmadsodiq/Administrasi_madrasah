# Administrasi Madrasah

Dashboard Next.js + Supabase dengan role-aware navigation.

## Jalankan
1. `npm install`
2. Salin `.env.example` menjadi `.env.local` dan isi URL + publishable key Supabase.
3. `npm run dev`
4. Login memakai user Supabase yang sudah mempunyai row di tabel `profiles`.

Role `bk` otomatis hanya melihat navigasi Modul BK. RLS database tetap menjadi lapisan keamanan utama.
