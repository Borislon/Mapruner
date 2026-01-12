importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js');

// ==================== VERSION MANAGEMENT ====================
// Update this version number whenever you deploy changes
// Format: MAJOR.MINOR (e.g., 1.0, 1.1, 2.0)
const CACHE_VERSION = '1.1';
const CACHE_PREFIX = 'maprunner';

function getCacheName(baseName) {
    return `${CACHE_PREFIX}-${baseName}-v${CACHE_VERSION}`;
}

if (workbox) {
    console.log(`Yay! Workbox is loaded 🎉 (Cache version: ${CACHE_VERSION})`);

    // ==================== CACHE CLEANUP ====================
    // Delete old caches when a new version is deployed
    self.addEventListener('activate', (event) => {
        console.log('[Service Worker] Activating and cleaning up old caches...');
        event.waitUntil(
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        // Check if this cache belongs to our app and is outdated
                        if (cacheName.startsWith(CACHE_PREFIX) && !cacheName.includes(`v${CACHE_VERSION}`)) {
                            console.log(`[Service Worker] Deleting old cache: ${cacheName}`);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
        );
    });

    // 1. Cache HTML (Network First, fall back to cache)
    // This ensures users get the latest version if online, but the app still works offline.
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'document',
        new workbox.strategies.NetworkFirst({
            cacheName: getCacheName('html-cache'),
        })
    );

    // 2. Cache CSS and JS (Network First)
    // Always try to get latest assets from network first, only use cache if offline
    // This prevents users from seeing stale JavaScript and CSS
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'script' || request.destination === 'style',
        new workbox.strategies.NetworkFirst({
            cacheName: getCacheName('assets-cache'),
        })
    );

    // 3. Cache Images (Cache First)
    // Once downloaded, images are saved. Great for avatars and icons.
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'image',
        new workbox.strategies.CacheFirst({
            cacheName: getCacheName('image-cache'),
            plugins: [
                new workbox.expiration.ExpirationPlugin({
                    maxEntries: 50,
                    maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
                }),
            ],
        })
    );

    // 4. Force service worker to update immediately when a new version is found
    self.skipWaiting();
    workbox.core.clientsClaim();

} else {
    console.log(`Boo! Workbox didn't load 😬`);
}
