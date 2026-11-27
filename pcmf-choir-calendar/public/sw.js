const CACHE = "pcmf-shell-v12";
const RSC_CACHE = "pcmf-rsc-v12";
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
  "/guide",
  "/settings",
  "/print",
  "/welcome",
  "/signin",
  "/offline.html",
  "/manifest.webmanifest",
  "/PCMF%20Logo.png",
  "/PCMF%20Logo.png?v=2",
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
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];
function isCacheableAsset(pathname) {
  return pathname.startsWith("/_next/static/")
    || pathname.startsWith("/icons/")
    || pathname.startsWith("/fonts/")
    || pathname === "/manifest.webmanifest"
    || pathname === "/favicon.ico"
    || pathname === "/favicon.svg"
    || pathname === "/pcmf-logo.svg"
    || pathname === "/apple-icon.png"
    || pathname === "/PCMF Logo.png"
    || pathname === "/PCMF%20Logo.png"
    || pathname === "/pcmf-logo-fitted.png"
    || pathname === "/pcmf-logo-fitted-light.png";
}

function cacheIfOk(cache, request, response) {
  if (response.ok) void cache.put(request, response.clone()).catch(() => undefined);
}

async function precacheCalendarAssets(cache) {
  try {
    let htmlResponse = null;
    try {
      htmlResponse = await fetch("/calendar", { cache: "reload" });
    } catch {
      htmlResponse = await cache.match("/calendar");
    }
    if (!htmlResponse?.ok) return;
    const html = await htmlResponse.text();
    const matcher = /(?:src|href)=["'](\/_next\/static\/[^"']+)["']|["'](\/_next\/static\/[^"']+)["']/g;
    const assets = new Set();
    let match = matcher.exec(html);
    while (match) {
      assets.add(match[1] ?? match[2]);
      match = matcher.exec(html);
    }
    await Promise.allSettled([...assets].map((asset) => cache.add(asset).catch(() => undefined)));
  } catch {
    return;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await Promise.allSettled(SHELL.map((path) => cache.add(path).catch(() => undefined)));
        await precacheCalendarAssets(cache);
      })
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => {
        const stale = (key.startsWith("pcmf-shell-") && key !== CACHE) || (key.startsWith("pcmf-rsc-") && key !== RSC_CACHE);
        return stale;
      }).map((key) => caches.delete(key))))
      .then(async () => {
        const cache = await caches.open(CACHE);
        const entries = await cache.keys();
        await Promise.all(entries.filter((entry) => {
          const url = new URL(entry.url);
          return url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.includes("supabase");
        }).map((entry) => cache.delete(entry)));
      })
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

  if (isRsc) {
    const network = fetch(request)
      .then(async (response) => {
        const cache = await caches.open(RSC_CACHE);
        cacheIfOk(cache, request, response);
        return response;
      })
      .catch(() => null);
    event.waitUntil(network.then(() => undefined));
    event.respondWith(
      caches.open(RSC_CACHE)
        .then((cache) => cache.match(request))
        .then(async (cached) => cached ?? (await network) ?? Response.error()),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          const cache = await caches.open(CACHE);
          cacheIfOk(cache, request, response);
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(request))
            ?? (url.search ? await cache.match(url.pathname) : undefined)
            ?? (await cache.match("/calendar"))
            ?? (await cache.match("/offline.html"))
            ?? Response.error();
        }),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (isCacheableAsset(url.pathname)) cacheIfOk(cache, request, response);
      return response;
    }),
  );
});

self.addEventListener("sync", (event) => {
  if (event.tag !== "pcmf-sync") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) client.postMessage({ type: "PCMF_SYNC_REQUEST" });
      })
      .catch(() => undefined),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/calendar"));
});
