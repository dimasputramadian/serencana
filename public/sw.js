// Serencana Phase 01 Minimal Safe Service Worker
// Caches ONLY versioned static assets and the public offline fallback.
// NEVER caches /api/*, /auth/*, Supabase endpoints, signed URLs, or private data.

const CACHE_NAME = "serencana-shell-v13";
const SHELL_ASSETS = ["/offline/index.html", "/offline/workspace.js", "/icons/icon-provisional.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("serencana-shell-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableStaticRequest(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
    return false;
  }
  if(url.search||request.headers.has("authorization"))return false;
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    SHELL_ASSETS.includes(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  const url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||request.headers.has("authorization")||/^\/(api|auth)(\/|$)/.test(url.pathname))return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline/index.html")),
    );
    return;
  }

  if (!isCacheableStaticRequest(request)) {
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response && response.status === 200 && !response.redirected && !/private|no-store/i.test(response.headers.get("cache-control")||"")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});

self.addEventListener("push", (event) => {
  let tag = "serencana-inbox";
  try {
    const data = event.data?.json();
    if (typeof data?.tag === "string" && /^[a-f0-9-]{36}$/.test(data.tag)) tag = data.tag;
  } catch { /* Generic notification when the payload is unavailable. */ }
  event.waitUntil(self.registration.showNotification("Serencana", {
    tag,
    icon: "/icons/icon-192.png",
    data: { path: "/inbox" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/inbox"));
});
