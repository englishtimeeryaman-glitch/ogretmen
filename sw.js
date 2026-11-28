/* Çevrimdışı çalışma: uygulama dosyalarını telefonda saklar. Güncellemede VERSION'u artır. */
const VERSION = 'et-v4';
const FILES = ['./','index.html','yol-haritasi.html','karne.html','et.js','et.css','config.js','manifest.webmanifest',
  'vendor/html2canvas.min.js','vendor/jspdf.umd.min.js','vendor/fonts.css',"vendor/fonts/anton-latin-400-normal.woff2","vendor/fonts/anton-latin-ext-400-normal.woff2","vendor/fonts/poppins-latin-400-normal.woff2","vendor/fonts/poppins-latin-500-normal.woff2","vendor/fonts/poppins-latin-600-normal.woff2","vendor/fonts/poppins-latin-700-normal.woff2","vendor/fonts/poppins-latin-800-normal.woff2","vendor/fonts/poppins-latin-ext-400-normal.woff2","vendor/fonts/poppins-latin-ext-500-normal.woff2","vendor/fonts/poppins-latin-ext-600-normal.woff2","vendor/fonts/poppins-latin-ext-700-normal.woff2","vendor/fonts/poppins-latin-ext-800-normal.woff2",
  'icons/icon-192.png','icons/icon-512.png','icons/logo.png','icons/bigben.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // E-Tablo istekleri doğrudan gider
  // sayfalar: önce internet (güncel sürüm), yoksa telefondaki kopya
  if (e.request.mode === 'navigate' || u.pathname.endsWith('config.js')) {
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
