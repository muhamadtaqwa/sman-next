// Minimal Service Worker agar aplikasi dapat di-install (PWA)
// Sengaja tidak meng-cache HTML/API agar data presensi & sesi selalu real-time.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Pass-through langsung ke jaringan (tanpa cache stale)
  event.respondWith(fetch(event.request));
});
