const CACHE_NAME = 'autoteto-cache-v5'; // Update version to force flush
const urlsToCache = [];

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          return caches.delete(cacheName); // Always delete any old cache to fix white screens
        })
      );
    })
  );
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', event => {
  // Pass-through all requests directly to the network.
  // We do not cache assets manually here, as Vite's hash mechanisms
  // and Vercel's caching are better suited, avoiding the 'white screen' chunk errors.
  return; 
});
