const CACHE = 'zds-v136';
const ASSETS = ['./', 'index.html', 'privacy.html', 'styles.css', 'app.js', 'i18n.js', 'data/en.json', 'demo.js', 'vendor/qrcode-1.4.4.js', 'config.js', 'vitaup-data.js', 'vitaup-pairing.js', 'sen-wiedza.js', 'plynnosc.js', 'trening.js', 'motiva.js', 'rozwoj.js', 'kierunek.js', 'vitaup.js', 'sync.js', 'recipes.js', 'kuchnia.js', 'stats.js', 'report.js', 'reward.js', 'backup.js', 'czat.js', 'lekarz.js', 'pomiary.js', 'ocr.js', 'tanita.js', 'notatki-ocr.js', 'prosby.js', 'vendor/jszip.min.js', 'data/rules.json', 'data/recipes.json', 'data/napoje.json', 'data/motiva.json','data/motiva.en.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/vitaup-onboarding-characters.webp', 'icons/apple-touch-icon.png'];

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
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  const relative = new URL('./', self.location).pathname;
  const isAsset = ASSETS.includes(url.pathname.slice(relative.length)) || url.pathname.startsWith(relative + 'vendor/ocr/');
  if (!isAsset && req.mode !== 'navigate') return;
  e.respondWith(fetch(req, { cache: 'no-cache' })
    .then((res) => {
      if (res.ok && isAsset && !url.search) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(req);
      return hit || (req.mode === 'navigate' ? await caches.match('index.html') : null) || Response.error();
    }));
});
