// Guarda el sitio en el teléfono: abre rápido y sigue andando sin internet. Lo genera herramientas/preparar_app.py.
const SITIO = 'atlas-sitio-be01ddecb8', FOTOS = 'atlas-imagenes-9902d2a877';
const FIJOS = ["index.html", "app.webmanifest", "app/avion.js", "app/basico.js", "app/calidad.js", "app/camara.js", "app/capa.js", "app/cielo.js", "app/datos_pais.js", "app/decodificador.js", "app/estilo.css", "app/etiquetas.js", "app/ficha.js", "app/fronteras.js", "app/gente.js", "app/geo.js", "app/historia_datos.js", "app/indice.js", "app/inflar.js", "app/instalar.js", "app/interfaz.js", "app/juego.js", "app/juego_ruta.js", "app/lineas.js", "app/luz.js", "app/modo_datos.js", "app/modo_empresas.js", "app/modo_famosos.js", "app/modo_hielo.js", "app/modo_historia.js", "app/modo_inventos.js", "app/modo_medir.js", "app/modo_mundo.js", "app/modo_paleo.js", "app/modo_prueba.js", "app/modo_tierra.js", "app/modo_travesia.js", "app/modo_tsunami.js", "app/modo_vivo.js", "app/modo_volar.js", "app/modos.js", "app/mosaicos.js", "app/motor.js", "app/mundo.js", "app/olas.js", "app/paleo.js", "app/paneles.js", "app/pieza.js", "app/pintor.js", "app/planeta.js", "app/principal.js", "app/relleno.js", "app/reproductor.js", "app/satelite.js", "app/subidor.js", "app/tareas.js", "app/travesias.js", "app/trozos.js", "app/viajes.js", "app/vivo.js", "lib/three.module.min.js", "lib/tz.js", "f/geologica-latin-400.woff2", "f/geologica-latin-600.woff2", "f/geologica-latin-ext-400.woff2", "f/geologica-latin-ext-600.woff2", "f/spectral-latin-500i.woff2", "data/cities.csv", "data/empresas.json", "data/estrellas.json", "data/famosos.json", "data/fichas.json", "data/gente.json", "data/historia.json", "data/lugares.json", "data/mundo.json", "data/placas.json", "data/provincias.json", "data/sismos.json", "data/viento.json", "data/vuelos.json", "iconos/icono-180.png", "iconos/icono-192.png", "iconos/icono-512.png"];
const BASE = ["t/banderas.webp", "t/clouds.webp", "t/d3_0_0.webp", "t/d4_0_0.webp", "t/d4_0_1.webp", "t/d4_1_0.webp", "t/d4_1_1.webp", "t/d5_0_0.webp", "t/d5_0_1.webp", "t/d5_0_2.webp", "t/d5_0_3.webp", "t/d5_1_0.webp", "t/d5_1_1.webp", "t/d5_1_2.webp", "t/d5_1_3.webp", "t/d5_2_0.webp", "t/d5_2_1.webp", "t/d5_2_2.webp", "t/d5_2_3.webp", "t/d5_3_0.webp", "t/d5_3_1.webp", "t/d5_3_2.webp", "t/d5_3_3.webp", "t/hielo.jpg", "t/luna.jpg", "t/minis.webp", "t/n3_0_0.webp", "t/n5_0_1.webp", "t/n5_1_1.webp", "t/n5_1_2.webp", "t/n5_2_0.webp", "t/n5_2_1.webp", "t/n5_2_2.webp", "t/n5_3_1.webp", "t/n5_3_2.webp", "t/placas.webp", "t/r0.jpg", "t/via.jpg"];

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
