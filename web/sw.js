// Kill-switch temporal de la PWA durante la estabilización (D-055).
// El juego NO se sirve con caché-first mientras se estabiliza el port:
// en cada visita, un SW antiguo (asteroides-web-vN) que todavía controle la
// página se desinstala y purga TODAS sus cachés. Volver a activar la PWA
// en el deploy final: reintroducir registro + manifest + cache-first (vN+1).
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      client.navigate(client.url);
    }
  })());
});
