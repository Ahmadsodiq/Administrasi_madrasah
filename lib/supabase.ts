import { createBrowserClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: ReturnType<typeof createBrowserClient> | null = null;

export function supabase() {
  if (!client) {
    // placeholder agar build tidak crash jika env belum diisi;
    // halaman akan menampilkan pesan konfigurasi.
    client = createBrowserClient(
      url || 'https://placeholder.supabase.co',
      key || 'placeholder-key'
    );
  }
  return client;
}
