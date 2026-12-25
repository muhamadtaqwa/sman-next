// Minimal Service Worker agar aplikasi dapat di-install (PWA)
// Listener fetch dibiarkan kosong agar browser langsung ke jaringan tanpa overhead SW.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Pass-through: menjaga data presensi & sesi selalu fresh dari jaringan
});
