// Cache tampilan Administrasi Madrasah.
//
// Tujuan: kunjungan berikutnya langsung tampil walau sinyal pas-pasan.
// - Berkas statis (kode menu, CSS, logo, font): diambil dari cache,
//   diunduh sekali saja. Nama berkasnya ber-hash, jadi versi baru
//   otomatis terunduh setelah deploy.
// - Halaman: utamakan jaringan (selalu versi terbaru), cache hanya
//   cadangan bila jaringan gagal.
// - Data (Supabase, beda domain) TIDAK pernah di-cache: selalu segar.

const CACHE = "admin-madrasah-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const statis =
    url.pathname.startsWith("/_next/static/") ||
    /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname);

  if (statis) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const salin = res.clone();
              caches.open(CACHE).then((c) => c.put(req, salin));
            }
            return res;
          })
      )
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const salin = res.clone();
            caches.open(CACHE).then((c) => c.put(req, salin));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/"))
        )
    );
  }
});
