const PREFIX = 'cs408-lab-v';
const CACHE = PREFIX + '2';
const CORE = [
  "./",
  "./architecture.js",
  "./brand.svg",
  "./catalog.js",
  "./chapters.js",
  "./chapters/0.js",
  "./chapters/1.js",
  "./chapters/10.js",
  "./chapters/11.js",
  "./chapters/12.js",
  "./chapters/13.js",
  "./chapters/14.js",
  "./chapters/15.js",
  "./chapters/16.js",
  "./chapters/17.js",
  "./chapters/18.js",
  "./chapters/19.js",
  "./chapters/2.js",
  "./chapters/20.js",
  "./chapters/21.js",
  "./chapters/22.js",
  "./chapters/23.js",
  "./chapters/3.js",
  "./chapters/4.js",
  "./chapters/5.js",
  "./chapters/6.js",
  "./chapters/7.js",
  "./chapters/8.js",
  "./chapters/9.js",
  "./core.js",
  "./ds.js",
  "./exam.js",
  "./exams/runs.js",
  "./guide.js",
  "./index.html",
  "./labs.js",
  "./manifest.json",
  "./net.js",
  "./os.js",
  "./pipeline.js",
  "./review.js",
  "./style.css",
  "./ui.js",
  "./visual.js"
];
const urls = new Set(CORE.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(path =>
    new Request(new URL(path,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && !response.redirected && !new URL(request.url).search) {
        try { await cache.put(url.href,response.clone()); } catch {}
      }
      return response;
    } catch {
      return (await cache.match(url.href)) || Response.error();
    }
  })());
});
