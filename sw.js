// Guarda la app en el teléfono para que ande sin internet.
// Al cambiar cualquier archivo, subir VERSION para que los teléfonos bajen lo nuevo.
const VERSION = "anotador-3";
const ARCHIVOS = ["./", "index.html", "estilos.css", "juegos.js", "app.js", "manifest.json",
  "iconos/icono-192.png", "iconos/icono-512.png", "iconos/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Primero la red (para que lleguen las actualizaciones); sin internet, lo guardado.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request)
    .then(r => { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
