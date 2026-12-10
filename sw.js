// Service worker simples: deixa o app abrir rápido e funcionar o "casco" offline.
// Rede primeiro (para você sempre receber a versão nova), cache como reserva.
const CACHE = "rs-oficina-v3";
const SHELL = [
  "./", "./index.html", "./css/style.css",
  "./js/config.js", "./js/ui.js", "./js/api.js", "./js/pdf.js", "./js/views.js", "./js/app.js",
  "./manifest.webmanifest", "./assets/logo_rs.png", "./assets/logo_nome.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const mesmaOrigem = url.origin === location.origin;
  const cdn = url.hostname === "cdnjs.cloudflare.com";
  if (!mesmaOrigem && !cdn) return;   // Apps Script / Google nunca passam pelo cache

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
  );
});
