importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js');

if (workbox) {
    console.log(`Yay! Workbox is loaded 🎉`);

    // 1. Cache HTML (Network First, fall back to cache)
    // This ensures users get the latest version if online, but the app still works offline.
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'document',
        new workbox.strategies.NetworkFirst({
            cacheName: 'html-cache',
        })
    );

    // 2. Cache CSS and JS (Stale While Revalidate)
    // Loads instantly from cache, then checks network for updates for next time.
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'script' || request.destination === 'style',
        new workbox.strategies.StaleWhileRevalidate({
            cacheName: 'assets-cache',
        })
    );

    // 3. Cache Images (Cache First)
    // Once downloaded, images are saved. Great for avatars and icons.
    workbox.routing.registerRoute(
        ({request}) => request.destination === 'image',
        new workbox.strategies.CacheFirst({
            cacheName: 'image-cache',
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
