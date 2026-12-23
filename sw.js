const CACHE_NAME = 'atosis-v2-vercel-17';
const DATA_TIMEOUT_MS = 3000;
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './routes.js',
  './app.js',
  './ayban.js',
  './route-overrides.js',
  './live.js',
  './routes-tab.js',
  './data.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' -> tarayıcının HTTP önbelleğindeki eski kopyayı değil, sunucudakini al
      .then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.endsWith('/data.js') ||
    url.pathname.endsWith('/routes.js') ||
    url.pathname.endsWith('/ayban.js') ||
    url.pathname.endsWith('/route-overrides.js')
  ) {
    networkFirst(event);
  } else {
    staleWhileRevalidate(event);
  }
});

// Ağdan al, başarılıysa önbelleğe de yaz.
function fetchAndCache(request, init) {
  return fetch(request, init).then(response => {
    if (!response.ok) return response;
    const copy = response.clone();
    return caches.open(CACHE_NAME)
      .then(cache => cache.put(request, copy))
      .then(() => response);
  });
}

// data.js: internet varsa her açılışta güncel liste; yoksa ya da ağ DATA_TIMEOUT_MS içinde
// cevap vermezse önbellekteki liste. Ağ isteği arka planda bitip önbelleği yine günceller.
function networkFirst(event) {
  const request = event.request;
  const network = fetchAndCache(request, { cache: 'no-cache' });
  event.waitUntil(network.catch(() => {}));

  const fromCache = () => caches.match(request).then(cached => cached || network);

  event.respondWith(new Promise(resolve => {
    const timer = setTimeout(() => resolve(fromCache()), DATA_TIMEOUT_MS);
    network.then(
      response => {
        clearTimeout(timer);
        resolve(response.ok ? response : fromCache());
      },
      () => {
        clearTimeout(timer);
        resolve(fromCache());
      }
    );
  }));
}

// Diğer dosyalar: anında önbellekten, arka planda yenilenir (bir sonraki açılışta güncel olur).
function staleWhileRevalidate(event) {
  const network = fetchAndCache(event.request);
  event.waitUntil(network.catch(() => {}));
  event.respondWith(
    caches.match(event.request).then(cached => cached || network)
  );
}
