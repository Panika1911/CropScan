// Offline support: pages from network first, large static files from cache first. API calls are never cached.
const CACHE = 'cropscan-v1'
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icon.svg', '/data/diseases.json', '/data/soil.json', '/data/evaluation.json'])).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api')) return
  const save = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request.mode === 'navigate' ? '/' : e.request, c)) } return r }
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(save).catch(() => caches.match('/')))
  else if (/^\/(assets|model|samples)\//.test(u.pathname)) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then(save)))
  else e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request)))
})
