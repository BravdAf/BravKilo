/* BravKilo PWA — coquille (app shell) seulement.
   JAMAIS de cache pour Supabase, les donnees donneur/receveur,
   les reservations, les contacts ni aucune requete non-GET ou cross-origin.
   Strategie: network-first pour la coquille, repli cache hors ligne. */
"use strict";
var CACHE = "bravkilo-shell-v4-22dec-maj-auto";
var SHELL = [
  "./",
  "./index.html",
  "./admin.html",
  "./manifest.webmanifest",
  "./logo.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];
var SHELL_PATHS = SHELL.map(function (p) { return new URL(p, self.location.href).pathname; });

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  /* Non-GET (insertions donneur/receveur, reservations, RPC...): reseau direct, jamais de cache. */
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* Cross-origin (Supabase, CDN...): reseau direct, jamais de cache. */
  if (url.origin !== self.location.origin) return;
  if (/supabase\.co$/i.test(url.hostname)) return;
  /* Meme origine mais hors coquille: reseau direct, jamais de cache. */
  if (SHELL_PATHS.indexOf(url.pathname) === -1) return;
  /* Coquille seulement: network-first, repli sur le cache hors ligne. */
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});
