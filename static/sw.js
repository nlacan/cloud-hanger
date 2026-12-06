const CACHE_NAME = 'cloudhanger-pwa-v1';
const STATIC_ASSETS = [
    '/static/manifest.json',
    '/static/images/CloudHangerIcon.png',
    '/static/css/base.css',
    '/static/css/nav.css'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
    );
});
