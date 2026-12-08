const CACHE = 'zds-v74';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'sync.js', 'recipes.js', 'kuchnia.js', 'stats.js', 'report.js', 'reward.js', 'backup.js', 'czat.js', 'lekarz.js', 'pomiary.js', 'ocr.js', 'tanita.js', 'notatki-ocr.js', 'prosby.js', 'vendor/jszip.min.js', 'data/rules.json', 'data/recipes.json', 'data/napoje.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Najpierw sieć (żeby nowa wersja była od razu), a bez internetu kopia z pamięci.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html')))
  );
});
