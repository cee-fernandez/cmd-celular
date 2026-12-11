// Service worker de la app del celular (11/12/2026).
// 1) Guarda la pantalla de ingreso para que abra sin señal.
// 2) Sirve la plataforma desde el caché del teléfono: la página la baja (con sesión) y la deja en CACHE_PLAT bajo
//    «plataforma.html»; acá sólo se entrega lo que ya está guardado. Sin sesión no hay nada guardado: 404.
const CACHE_APP = "cmd-app-v1";
const CACHE_PLAT = "cmd-plataforma";
const APP = ["./", "index.html", "app.js", "config.js", "manifest.webmanifest", "icono-192.png", "icono-512.png",
  "icono-apple-180.png", "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_APP).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("cmd-app-") && k !== CACHE_APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin === location.origin && u.pathname.endsWith("/plataforma.html")) {
    e.respondWith(caches.open(CACHE_PLAT).then(c => c.match("plataforma.html"))
      .then(r => r || new Response("Sin plataforma guardada: volvé a la pantalla de ingreso.", {status: 404,
        headers: {"Content-Type": "text/plain; charset=utf-8"}})));
    return;
  }
  // la pantalla de ingreso: red primero (para recibir arreglos), caché si no hay señal
  if (u.origin === location.origin || u.hostname === "cdn.jsdelivr.net") {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE_APP).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true})));
  }
});
