self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Doğrudan ağ üzerinden çalışır; hassas oturum veya API yanıtları önbelleğe alınmaz.
});
