// Guarda el sitio en el teléfono: abre rápido y sigue andando sin internet. Lo genera herramientas/preparar_app.py.
const SITIO = 'atlas-sitio-__VERSION__', FOTOS = 'atlas-imagenes-__IMAGENES__';
const FIJOS = __FIJOS__;
const BASE = __BASE__;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(SITIO);
  await c.addAll(FIJOS.map(u => new Request(u, { cache: 'reload' })));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('atlas-') && k !== SITIO && k !== FOTOS) await caches.delete(k);
  await self.clients.claim();
  const c = await caches.open(FOTOS);
  (async () => { for (const u of BASE) if (!await c.match(u)) await c.add(u).catch(() => {}); })();
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), aca = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== aca.origin || !u.pathname.startsWith(aca.pathname)) return;
  const ruta = u.pathname.slice(aca.pathname.length);
  e.respondWith((async () => {
    const sitio = await caches.open(SITIO), fotos = await caches.open(FOTOS);
    if (e.request.mode === 'navigate' && (ruta === '' || ruta === 'index.html')) return await sitio.match('index.html') || fetch(e.request);
    const g = await (ruta.startsWith('t/') ? fotos : sitio).match(e.request, { ignoreSearch: true }); if (g) return g;
    const r = await fetch(e.request);
    if (r.ok && r.status === 200 && ruta.startsWith('t/')) { const copia = r.clone(); e.waitUntil(fotos.put(e.request, copia).catch(() => {})); }
    return r;
  })());
});
