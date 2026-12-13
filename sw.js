/* TeraGram : service worker. Mémorise l'app pour qu'elle s'ouvre (et que les fiches se lisent) sans réseau.
   Les appels vers le serveur (comptes, vidéos) ne sont jamais interceptés. */
const CACHE = "teragram-gh-v2";
const SHELL = ["./", "index.html", "app.js", "demo.js", "fonts.css", "supabase.js", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon.png", "avatars.jpg", "hero.jpg", "lockup.png", "tile-survie.jpg", "tile-bricolage.jpg", "tile-peche.jpg", "tile-chasse.jpg", "tile-culture.jpg", "poster-survie-0.jpg", "poster-survie-1.jpg", "poster-survie-2.jpg", "poster-survie-3.jpg", "poster-bricolage-0.jpg", "poster-bricolage-1.jpg", "poster-bricolage-2.jpg", "poster-peche-0.jpg", "poster-peche-1.jpg", "poster-peche-2.jpg", "poster-chasse-0.jpg", "poster-chasse-1.jpg", "poster-chasse-2.jpg", "poster-culture-0.jpg", "poster-culture-1.jpg", "poster-culture-2.jpg", "poster-culture-3.jpg"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  e.respondWith(
    fetch(r).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r).then((m) => m || (r.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
