// Service worker de Aire: guarda la app completa para que abra sin internet.
// Cada cambio visible que se publique tiene que subir VERSION; si no, un teléfono con
// la generación anterior sigue sirviendo los archivos viejos mezclados con los nuevos.
const VERSION = 'aire-v1';

const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/aire.css',
  './js/app.js',
  './js/estado.js',
  './js/textos.js',
  './js/respiracion.js',
  './fonts/manrope.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c.startsWith('aire-') && c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // La URL puede traer ?… o #…: cualquier navegación dentro del alcance abre la app guardada.
    event.respondWith(caches.match('./index.html').then((r) => r || fetch(request)));
    return;
  }
  event.respondWith(
    caches.match(request).then((guardado) => guardado || fetch(request).then((respuesta) => {
      if (respuesta.ok) {
        const copia = respuesta.clone();
        caches.open(VERSION).then((cache) => cache.put(request, copia));
      }
      return respuesta;
    })),
  );
});
