/* ==========================================================
   Expense Tracker Pro — Service Worker
   Cache-first offline support for the full app shell
   ========================================================== */

const CACHE_NAME = "expense-tracker-v6";

const STATIC_CACHE = [
    "./",
    "./index.html",
    "./login.html",
    "./register.html",
    "./style.css",
    "./manifest.json",
    "./js/config.js",
    "./js/api.js",
    "./js/ui.js",
    "./js/app.js",
    "./js/login.js",
    "./js/register.js"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_CACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(k => k !== CACHE_NAME)
                    .map(k => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    // Never cache API calls — this app's data changes on every write, and a
    // cache-first strategy here would silently serve stale transactions,
    // balances, and budgets after every edit/delete. Always hit the network.
    if (event.request.url.includes("/api/")) return;

    event.respondWith(
        caches.match(event.request).then(cached => {
            if (cached) return cached;

            return fetch(event.request).then(response => {
                if (response && response.status === 200) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return response;
            }).catch(() => {
                if (event.request.mode === "navigate") {
                    return caches.match("./login.html");
                }
            });
        })
    );
});
