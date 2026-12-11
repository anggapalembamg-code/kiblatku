// Service worker KiblatKu: membuat web bisa dibuka tanpa internet setelah kunjungan pertama.
// Naikkan angka versi saat Anda mengubah daftar file di bawah.
const CACHE = "kiblatku-v6";

const FILE_INTI = [
  "./",
  "index.html",
  "harga.html",
  "b2b.html",
  "privasi.html",
  "kalibrasi.html",
  "app.html",
  "css/app.css",
  "js/app.js",
  "js/jadwal.js",
  "css/style.css",
  "js/main.js",
  "js/deklinasi.js",
  "js/nav.js",
  "js/form.js",
  "js/pwa.js",
  "js/kalibrasi-logika.js",
  "js/kalibrasi.js",
  "manifest.webmanifest",
  "img/icon-192.png",
  "img/icon-512.png",
  "img/icon-maskable-512.png",
  "img/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILE_INTI)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Strategi: tampilkan dari cache dulu (cepat, bisa offline), lalu perbarui di latar belakang.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const boleh =
    url.origin === self.location.origin ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";
  if (!boleh) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((tersimpan) => {
      const jaringan = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const salinan = res.clone();
            caches.open(CACHE).then((c) => c.put(req, salinan));
          }
          return res;
        })
        .catch(() => {
          if (tersimpan) return tersimpan;
          if (req.mode === "navigate") return caches.match("index.html");
          return Response.error();
        });
      return tersimpan || jaringan;
    })
  );
});
