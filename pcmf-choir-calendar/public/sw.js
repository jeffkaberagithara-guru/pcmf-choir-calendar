const CACHE = "pcmf-shell-v7";
const SHELL = [
  "/calendar",
  "/calendar/day",
  "/calendar/week",
  "/calendar/year",
  "/calendar/agenda",
  "/events",
  "/planner",
  "/follow-ups",
  "/responsibilities",
  "/settings",
  "/print",
  "/welcome",
  "/signin",
  "/offline.html",
  "/PCMF Logo.png",
  "/pcmf-logo-fitted.png",
  "/pcmf-logo-fitted-light.png",
  "/favicon.ico",
  "/favicon.svg",
  "/pcmf-logo.svg",
  "/apple-icon.png",
  "/icons/favicon-16.png",
  "/icons/favicon-32.png",
  "/icons/favicon-48.png",
  "/icons/icon-192.png",
  "/icons/apple-touch-icon.png",
];
const CRITICAL = ["/calendar", "/offline.html", "/PCMF Logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        try {
          await cache.addAll(SHELL);
        } catch {
          await Promise.all(CRITICAL.map((path) => cache.add(path).catch(() => undefined)));
        }
      })
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("pcmf-shell-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.includes("supabase")) return;

  const isRsc = request.headers.get("RSC") === "1"
    || request.headers.has("x-nextjs-data")
    || url.searchParams.has("_rsc");

  if (isRsc) return;

  if (request.mode === "navigate") {
    if (url.search) {
      event.respondWith(
        fetch(request).catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match("/calendar"))
            ?? (await cache.match("/offline.html"))
            ?? Response.error();
        }),
      );
      return;
    }
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !isRsc) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(request))
            ?? (await cache.match("/calendar"))
            ?? (await cache.match("/offline.html"))
            ?? Response.error();
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && (url.pathname.startsWith("/_next/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/") || url.pathname === "/PCMF Logo.png" || url.pathname === "/PCMF%20Logo.png" || url.pathname === "/pcmf-logo-fitted.png" || url.pathname === "/pcmf-logo-fitted-light.png" || url.pathname === "/pcmf-logo.svg" || url.pathname === "/apple-icon.png")) {
          void caches.open(CACHE).then((cache) => cache.put(request, response.clone())).catch(() => undefined);
        }
        return response;
      });
    }),
  );
});

self.addEventListener("sync", (event) => {
  if (event.tag === "pcmf-sync") {
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage({ type: "PCMF_SYNC_REQUEST" });
      }),
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/calendar"));
});
