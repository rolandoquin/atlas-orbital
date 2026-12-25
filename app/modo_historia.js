// Máquina del tiempo: las fronteras del mundo desde 3400 a. C. hasta hoy, en movimiento.
import { Capa } from './capa.js';
import { Trazos } from './lineas.js';
import { encargar } from './pintor.js';
import { HITOS, CAPITULOS, anio } from './historia_datos.js';
import { esc, ico } from './interfaz.js';
import { lim, num, DEG, RAD } from './geo.js';

// Tramos de la barra: los siglos recientes ocupan más lugar porque pasan más cosas
const TR = [[0, -3400], [.09, -1300], [.17, -500], [.34, 500], [.53, 1450], [.80, 1900], [1, 2024]];
const deP = p => { for (let i = 1; i < TR.length; i++) if (p <= TR[i][0]) { const [a, x] = TR[i - 1], [b, y] = TR[i]; return x + (y - x) * (p - a) / (b - a); } return 2024; };
const aP = y => { for (let i = 1; i < TR.length; i++) if (y <= TR[i][1]) { const [a, x] = TR[i - 1], [b, z] = TR[i]; return a + (b - a) * (y - x) / (z - x); } return 1; };

export function historia(A, G) {
  const { motor, camara: C } = A; let e, capa, L = [], y = -3400, anda = true, vel = 1, cap = CAPITULOS[0], hecho = null, rot = [], K = 0, pide = false, tarda = .5, hito = null, visto = 0, sel = null, lleva = 0, viva = true, tR = 0;
  const largo = () => cap.a - cap.de, todo = () => cap === CAPITULOS[0], ritmo = () => { const q = todo() ? (deP(Math.min(1, aP(y) + .002)) - deP(aP(y))) / .002 : largo(); return q / cap.s * vel; }; // años por segundo
  const pon = (n, mano) => { y = lim(n, cap.de, cap.a); const v = Math.floor(y + .001), z = v === 0 ? 1 : v; if (z !== visto) { visto = z; e.querySelector('h2').textContent = anio(z); } if (!mano) e.querySelector('input').value = (todo() ? aP(y) : (y - cap.de) / largo()) * 1000; };
  const texto = () => {                                    // el momento más reciente, mientras siga fresco
    if (sel) return; const v = ritmo(), dura = anda ? Math.max(v * 5.2, todo() ? 1 : 0) : Math.max(largo() * .02, 3); let h = null; for (const x of HITOS) if (x[0] <= y + .5 && y - x[0] <= dura && (!h || x[0] >= h[0]) && (todo() || cerca(x))) h = x;
    if (h === hito) return; hito = h; const p = e.querySelector('.txt'); p.innerHTML = h ? `<b style="color:var(--tinta)">${anio(h[0]).replace(/\.$/, '')}.</b> ${esc(h[1])}` : 'Tocá un territorio para saber qué era.'; A.marcar(h && h[2] != null ? { lat: h[2], lon: h[3] } : null); A.hoja.encuadrar();
    if (h && h[4] && todo() && anda && performance.now() - lleva > 9000 && !C.P.size && C.ran > 1.2) { const d = Math.cos((h[3] - C.lon) * RAD); if (d < .8 || Math.abs(h[2] - C.lat) > 40) C.volar({ lat: lim(h[2], -35, 45), lon: h[3], ran: C.ran, dur: 2.6, recto: true }); }
  };
  const cerca = x => { if (cap.lat == null || x[2] == null) return true; const a = Math.sin(x[2] * RAD) * Math.sin(cap.lat * RAD) + Math.cos(x[2] * RAD) * Math.cos(cap.lat * RAD) * Math.cos((x[3] - cap.lon) * RAD); return a > Math.cos(Math.min(1.35, cap.ran * .72)); };
  const pinta = async () => {
    pide = true; const v = anda ? ritmo() * Math.min(1.2, tarda) : 0, q = Math.round(lim(y + v, cap.de, cap.a)), t0 = performance.now(), d = anda ? lim(tarda * .8, .16, .5) : .3; if (hecho === q) { pide = false; return; }
    try { await capa.pinta('historia', { ano: q === 0 ? 1 : q }, { dura: d, alSubir: r => { K ^= 1; L[K][0].ponerListo(r.pr); L[K][1].ponerListo(r.se); rot = r.rot; tR = 0; hecho = q; tarda = tarda * .6 + (performance.now() - t0) / 1000 * .4 + d * .1; listo(); } }); } catch (x) { if (viva) throw x; } finally { pide = false; }
  };
  let listo = () => {};
  const nombres = () => {                                  // solo los que entran en su territorio a esta distancia
    const k = motor.h / (DEG * C.altura * 2 * Math.tan(C.cam.fov * RAD / 2)), o = []; for (const r of rot) { const px = r.s * k; if (px < (r.n.length * 4.2 + 14) * (r.j ? .8 : .36) || px > motor.h * 2.2) continue; const pri = 900 + Math.min(300, px), esc = lim(.78 + px / 700, .78, 1.3); o.push({ id: r.id, n: r.n, lat: r.lat, lon: r.lon, est: 'pais', esc, pri }); r.e.forEach(([x, y], i) => o.push({ id: r.id + '|' + i, n: r.n, lat: y, lon: x, est: 'pais', esc, pri: pri - 25 - i })); } A.rot.fijas = o; A.rot.t = Math.min(A.rot.t, .05);
  };
  const boton = () => { const b = e.querySelector('.pp'); b.innerHTML = ico(anda ? 'pausa' : 'play'); b.setAttribute('aria-label', anda ? 'Pausar' : 'Reproducir'); };
  const elegir = async l => {
    sel = l; const p = e.querySelector('.txt'), ex = e.querySelector('.mas2'); ex.hidden = true; ex.replaceChildren(); if (!l) { hito = undefined; texto(); return; } const q = Math.round(y) || 1; A.marcar(l); let r = null; try { r = await encargar('quien', { lat: l.lat, lon: l.lon, ano: q }); } catch { } if (sel !== l) return;
    const hoy = A.mundo.paisEn(l.lat, l.lon)?.p, donde = hoy ? ` Hoy es ${esc(hoy.n)}.` : ''; if (!r && !hoy) { sel = null; hito = undefined; texto(); return; }
    p.innerHTML = r ? `<b style="color:var(--tinta)">${esc(r.n)}</b><br>${r.a <= -3400 && r.b >= 2024 ? '' : `En el mapa ${r.b >= 2024 ? 'desde ' + anio(r.a) : 'de ' + anio(r.a) + ' a ' + anio(r.b)}. `}${r.A ? `Tenía unos ${num(r.A > 1e5 ? Math.round(r.A / 1e4) * 1e4 : r.A)} km² en ${anio(q)}.` : ''}${donde}` : `<b style="color:var(--tinta)">Sin un Estado registrado en ${anio(q)}</b><br>Vivía gente en casi todas partes, pero esta base de datos no marca un gobierno en este punto.${donde}`;
    const b = [`<a href="https://es.wikipedia.org/w/index.php?search=${encodeURIComponent(r ? r.n : 'Historia de ' + (hoy?.n || ''))}" target="_blank" rel="noopener">${ico('fuera')}Buscar en Wikipedia</a>`]; if (A.puedePreguntar) b.unshift('<button data-que>Preguntale a Claude qué pasaba acá</button>'); ex.innerHTML = b.join(''); ex.hidden = false; ex.onclick = v => { if (v.target.closest('[data-que]')) preguntar(l, q, r, hoy, ex); }; A.hoja.encuadrar();
  };
  const preguntar = async (l, q, r, hoy, ex) => {
    if (anda) { anda = false; boton(); } const p = e.querySelector('.txt'); ex.hidden = true; p.textContent = 'Claude está pensando…';
    try { const s = await window.claude.use('sample'), { text } = await s(`Alguien usa un mapa histórico y tocó el punto ${l.lat.toFixed(1)}, ${l.lon.toFixed(1)}${hoy ? ' (hoy ' + hoy.n + ')' : ''} en el año ${anio(q)}.${r ? ' El mapa marca ahí: ' + r.n + '.' : ''} Contale en español rioplatense, en un párrafo de 60 a 80 palabras, cómo se vivía y qué pasaba en ese lugar por esos años. Si no se sabe o no estás seguro, decilo. Sin títulos, listas ni markdown.`, { onText: ({ text }) => { if (sel === l) p.textContent = text; } }); if (sel === l) { p.textContent = text; const m = document.createElement('small'); m.textContent = ' Lo escribió Claude y puede tener errores.'; p.append(m); } } catch (x) { if (sel === l) p.textContent = 'Claude no pudo responder ahora. Probá de nuevo en un rato.'; } A.hoja.encuadrar();
  };
  const abre = c => { cap = c; sel = null; hito = undefined; e.querySelector('.mas2').hidden = true; e.querySelectorAll('.caps button').forEach((b, i) => { const s = CAPITULOS[i] === c; b.classList.toggle('si', s); if (s) b.parentElement.scrollLeft = b.offsetLeft - 60; }); const o = e.querySelectorAll('.esct span'); o[0].textContent = anio(c.de); o[1].textContent = c.a === 2024 ? 'Hoy' : anio(c.a); pon(c.de); anda = !motor.quieto; boton(); texto(); if (c.lat != null) C.volar({ lat: c.lat, lon: c.lon, ran: Math.min(c.ran * (motor.w < 600 ? 1.35 : 1), C.entero) }); else if (C.ran < 1.6 || C.ran > C.entero * 1.02) C.volar({ lat: lim(C.lat, 10, 35), lon: C.lon, ran: C.entero }); };
  return {
    titulo: 'Máquina del tiempo', async entrar({ i = 0 } = {}) {
      G.hud('<h2>Máquina del tiempo</h2><p class="txt">Abriendo 5.400 años de mapas…</p>'); capa = new Capa(A); capa.max = .92; for (let k = 0; k < 2; k++) { L.push([new Trazos(A.planeta, { color: [1, 1, 1, .9], ancho: 1.6, orden: 4 }), new Trazos(A.planeta, { color: [1, 1, 1, .4], ancho: 1, orden: 4 })]); for (const t of L[k]) A.escena.add(t.malla); }
      A.sinNubes = A.sinProvincias = A.sinFronteras = A.sinNombres = A.sinLuces = true; A.aplicar(); motor.forzarDia = 1; motor.aire = .55; G.estilo({ uGris: .55, uBrillo: .68, uAmb: .05 });
      cap = CAPITULOS[i] || cap; y = cap.de; visto = 0; const p0 = new Promise(r => { listo = r; }); hecho = null; anda = false; const q = capa.pinta('historia', { ano: Math.round(y) }, { dura: .5, alSubir: r => { K ^= 1; L[K][0].ponerListo(r.pr); L[K][1].ponerListo(r.se); rot = r.rot; hecho = Math.round(y); listo(); } }); await Promise.race([p0, q.then(() => {})]); listo = () => {}; if (G.activo !== this) return;
      e = G.hud(`<h2 class="grande"></h2><p class="txt"></p><div class="chips mas2" hidden></div><div class="ctl"><button class="pp"></button><div class="barra"><input type="range" min="0" max="1000" step="any" aria-label="Año"><div class="esct"><span></span><span></span></div></div><button class="vel" aria-label="Velocidad">1×</button></div><div class="chips caps">${CAPITULOS.map(c => `<button>${esc(c.n)}</button>`).join('')}</div>`);
      e.querySelector('.pp').onclick = () => { if (!anda && y >= cap.a - .01) { pon(cap.de); hito = undefined; } anda = !anda; if (anda && sel) { elegir(null); } boton(); }; e.querySelector('.vel').onclick = v => { vel = vel === 1 ? 2 : vel === 2 ? .5 : 1; v.target.textContent = (vel === .5 ? '½' : vel) + '×'; };
      const r = e.querySelector('input'); r.oninput = () => { if (anda) { anda = false; boton(); } if (sel) { sel = null; e.querySelector('.mas2').hidden = true; } hito = undefined; const x = r.value / 1000; pon(todo() ? deP(x) : cap.de + largo() * x, true); texto(); };
      e.querySelector('.caps').onclick = v => { const b = v.target.closest('button'); if (b) abre(CAPITULOS[[...b.parentElement.children].indexOf(b)]); }; this.toca = () => { lleva = performance.now(); }; C.al('inicio', this.toca); abre(cap);
    },
    paso(dt) {
      for (const [k, par] of L.entries()) { const m = k === K ? capa.mezcla : 1 - capa.mezcla, f = lim(capa.fuerza, 0, 1); par.forEach((t, i) => { t.alDia(motor.w, motor.h, motor.pxAct, motor.reloj); t.u.uColor.value.w = (i ? .34 : .92) * m * f * (i ? 1 : .55 + .45 * (1 - lim((C.altura - .6) / 3, 0, 1))); t.u.uAncho.value = (i ? 1 : 1.15 + .7 * (1 - lim((C.altura - .2) / 2.8, 0, 1))) * motor.pxAct; t.malla.visible = t.u.uColor.value.w > .01 && t.geo.instanceCount > 0; }); }
      if (!e) return; if (anda) { pon(y + ritmo() * dt); if (y >= cap.a) { anda = false; boton(); } texto(); } if (!pide && capa.libre) pinta().catch(() => {}); tR -= dt; if (tR <= 0) { tR = .25; nombres(); }
    },
    tap(l) { if (!e) return; if (anda && l) { anda = false; boton(); } elegir(l); },
    salir() { viva = false; capa && capa.fin(); A.rot.fijas = []; A.marcar(null); C.quita('inicio', this.toca); for (const p of L) for (const t of p) { A.escena.remove(t.malla); t.geo.dispose(); t.malla.material.dispose(); } L = []; }
  };
}
