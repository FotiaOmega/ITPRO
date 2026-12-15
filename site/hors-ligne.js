/* Le réseau reste prioritaire. Seuls les fichiers publics préparés sur demande sont éligibles. */
"use strict";
const cacheName = "itpro68-sim-v10";
const scope = self.registration.scope;
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  const path = url.pathname.slice(new URL(scope).pathname.length);
  const page = ["", "index.html", "pro.html", "pro", "particuliers", "entreprises"].includes(path);
  const help = path === "aide-informatique.html" || path === "aide-informatique";
  const booklet = path === "fiches-itpro68.pdf" || path === "fiches-express-itpro68.pdf";
  if (!page && !help && !booklet && !/^[\w-]+\.(?:css|js|webp|png|svg|webmanifest)$/.test(path)) return;
  const file = help ? "aide-informatique.html" :
    page ? (["pro.html", "pro", "entreprises"].includes(path) ? "pro.html" : "./") : path + url.search;
  event.respondWith(fetch(request).catch(async error => {
    const saved = await caches.match(new URL(file, scope).href, {cacheName});
    if (saved) return saved;
    throw error;
  }));
});
