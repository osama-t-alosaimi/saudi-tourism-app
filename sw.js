/* رحّال السعودية — Service Worker: هيكل التطبيق دون اتصال، البيانات شبكة أولاً */
const CACHE = "rahhal-saudi-v7";
const CORE = ["./", "index.html", "admin.html", "css/style.css", "js/app.js", "js/i18n.js", "js/config.js", "js/auth.js", "js/admin.js",
  "manifest.webmanifest", "admin.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "data/regions.json", "data/places.json"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin !== location.origin) return; /* صور Wikimedia وغيرها من الشبكة مباشرة */
  if (url.pathname.endsWith("places.json") || url.pathname.endsWith("regions.json")) {
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match("index.html"))));
});
