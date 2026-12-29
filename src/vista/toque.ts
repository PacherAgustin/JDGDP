import * as THREE from 'three';
import datos from '../datos/controles.json';
import datosMundo from '../datos/mundo.json';
import { FUENTES, material, VIDA } from '../sim/cosas';
import type { Juego, Posible, Tocado } from '../sim/juego';
import { claveDe, zonaDe } from '../sim/mundo';
import { hastaObra } from '../sim/obras';
import type { Camara } from './camara';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!;
/** Lo que alcanza el dedo: qué es, a cuántos puntos de la pantalla pasó y el punto del mundo al que se ata el menú. */
export interface Tocada { a: Tocado; lejos: number; alto: number }
export interface Renglon { a: Tocado; o: Posible; directo: boolean }

/** Qué hay bajo el dedo, de lo más justo a lo menos. "tronco": hasta qué altura se ve el tronco de un árbol; más arriba son hojas y no cuentan. */
export function bajoElDedo(j: Juego, cam: Camara, altura: (e: number, s: number) => number, x: number, y: number, ancho: number, alto: number, tronco: (p: { especie: string; variante: number; escala: number }) => number): { l: Tocada[]; suelo: { este: number; sur: number } } {
  const v = new THREE.Vector3(), px = alto / (cam.distancia * 0.536), en = (e: number, h: number, s: number): [number, number] => { v.set(e, h, s).project(cam.cam); return [((v.x + 1) / 2) * ancho, ((1 - v.y) / 2) * alto]; };
  // Por dónde pasa el dedo a cada altura: baja en diagonal hasta el suelo.
  const de = new THREE.Vector3((x / ancho) * 2 - 1, 1 - (y / alto) * 2, 0).unproject(cam.cam), dir = new THREE.Vector3(); cam.cam.getWorldDirection(dir);
  const aAltura = (h: number) => { const k = (h - de.y) / dir.y; return { este: de.x + dir.x * k, sur: de.z + dir.z * k }; }; let suelo = aAltura(0); for (let i = 0; i < 6; i++) suelo = aAltura(Math.max(0, altura(suelo.este, suelo.sur)));
  const l: Tocada[] = [], S = datos.dedo, base = (e: number, s: number) => Math.max(0, altura(e, s));
  /** Un palo parado, con su grosor: a cuántos puntos le pasó el dedo. */
  const palo = (a: Tocado, h0: number, h1: number, radio: number) => {
    const y0 = base(a.este, a.sur), p = en(a.este, y0 + h0, a.sur), q = en(a.este, y0 + h1, a.sur), dx = q[0] - p[0], dy = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.max(0, Math.hypot(x - p[0] - dx * k, y - p[1] - dy * k) - radio * px); if (d <= S) l.push({ a, lejos: d, alto: h0 + (h1 - h0) * k });
  };
  const R = 9; for (let zy = zonaDe(suelo.sur - R); zy <= zonaDe(suelo.sur + R); zy++) for (let zx = zonaDe(suelo.este - R); zx <= zonaDe(suelo.este + R); zx++) {
    const z = j.mundo.zona(zx, zy), zona = claveDe(zx, zy), cerca = (c: { este: number; sur: number }) => Math.abs(c.este - suelo.este) < R && Math.abs(c.sur - suelo.sur) < R, a = (lista: Tocado['de'], c: { id: number; este: number; sur: number }): Tocado => ({ de: lista, zona, id: c.id, este: c.este, sur: c.sur });
    for (const c of z.arboles) if (cerca(c)) palo(a('arboles', c), 0, tronco(c), c.radio);
    for (const c of z.arbustos) if (cerca(c)) palo(a('arbustos', c), 0.15, datosMundo.arbusto.alto * c.escala * 0.75, datosMundo.arbusto.copa * c.escala * 0.8);
    for (const c of z.piedras) if (cerca(c)) palo(a('piedras', c), 0, 0.2 * c.escala, 0.4 * c.escala);
    // De un tronco caído cuenta el pedazo que se tocó: ahí se sienta.
    for (const c of z.caidos) if (cerca(c)) { const q = aAltura(base(c.este, c.sur) + 0.3), y = j.mundo.lomo(c, q.este, q.sur); palo({ ...a('caidos', c), este: y.este, sur: y.sur }, 0.1, 0.35, 0.2 * c.escala); }
    for (const c of z.tocones) if (cerca(c)) palo(a('tocones', c), 0, 0.28 * c.escala, 0.3 * c.escala);
    for (const c of z.ramas) if (cerca(c)) palo(a('ramas', c), 0, 0.05, 0.35 * c.escala);
    for (const c of z.juncos) if (cerca(c)) palo(a('juncos', c), 0, 1.1 * c.escala, 0.2);
  }
  for (const b of j.bultos) palo({ de: 'bultos', id: b.id, este: b.este, sur: b.sur }, 0, 0.15, 0.3);
  for (const o of j.obras) { let d = 1e9, alto = 0; const h0 = base(o.este, o.sur); for (let h = 0; h <= 1.4; h += 0.2) { const q = aAltura(h0 + h), n = hastaObra(o, q.este, q.sur) * px; if (n < d) { d = n; alto = h; } } if (d <= S) l.push({ a: { de: 'obras', id: o.id, este: o.este, sur: o.sur }, lejos: d, alto }); }
  if (j.mundo.altura(suelo.este, suelo.sur) < -0.03) l.push({ a: { de: 'agua', este: suelo.este, sur: suelo.sur }, lejos: l.length ? datos.justo + 1 : 0, alto: 0 });
  // Tocarse a uno mismo, o el piso donde no hay nada: ahí se puede sentar.
  const p = j.persona; palo({ de: 'suelo', este: p.este, sur: p.sur }, 0.1, p.sentado ? 0.8 : 1.4, 0.18); l.sort((p, q) => p.lejos - q.lejos); if (Math.hypot(suelo.este - p.este, suelo.sur - p.sur) < VIDA.tocar.alcance && !l.some((t) => j.posibles(t.a).length)) l.push({ a: { de: 'suelo', ...suelo }, lejos: 0, alto: 0 });
  return { l, suelo };
}

/** Todo lo que se puede hacer ahí: con lo que se tocó y con lo que tiene al lado o escondido atrás. Una sola opción de cada clase. */
export function opcionesDe(j: Juego, tocadas: Tocada[]): Renglon[] {
  const uno = tocadas.find((t) => j.posibles(t.a).length); if (!uno) return []; const r: Renglon[] = [], P = datos.alrededor, todas = [...tocadas], ya = new Set(tocadas.map((t) => `${t.a.de}/${t.a.zona}/${t.a.id}`));
  if (uno.a.de !== 'agua' && uno.a.de !== 'suelo') {
    const { este: e, sur: s } = uno.a, al: Tocada[] = [], mira = (de: Tocado['de'], zona: string | undefined, c: { id: number; este: number; sur: number; radio?: number }) => { const d = Math.hypot(c.este - e, c.sur - s) - (c.radio ?? 0); if (d < P + (uno.a.de === 'obras' ? 0.6 : 0) && !ya.has(`${de}/${zona}/${c.id}`)) al.push({ a: { de, zona, id: c.id, este: c.este, sur: c.sur }, lejos: 100 + d, alto: 0 }); };
    for (let zy = zonaDe(s - 2); zy <= zonaDe(s + 2); zy++) for (let zx = zonaDe(e - 2); zx <= zonaDe(e + 2); zx++) { const z = j.mundo.zona(zx, zy); for (const de of ['arboles', 'arbustos', 'piedras', 'ramas', 'juncos'] as const) for (const c of z[de]) mira(de, claveDe(zx, zy), c); }
    for (const b of j.bultos) mira('bultos', undefined, b); for (const o of j.obras) if (hastaObra(o, e, s) < P && !ya.has(`obras/undefined/${o.id}`)) al.push({ a: { de: 'obras', id: o.id, este: o.este, sur: o.sur }, lejos: 100, alto: 0 });
    if (!tocadas.some((t) => t.a.de === 'agua')) for (let i = 0; i < 8; i++) { const g = i * 0.785, x = e + Math.sin(g) * P, y = s + Math.cos(g) * P; if (j.mundo.altura(x, y) < -0.03) { al.push({ a: { de: 'agua', este: x, sur: y }, lejos: 200, alto: 0 }); break; } }
    todas.push(...al.sort((p, q) => p.lejos - q.lejos));
  }
  for (const t of todas) for (const o of j.posibles(t.a)) {
    const directo = t.lejos <= datos.justo, igual = r.findIndex((x) => x.o.que === o.que && x.o.cosa === o.cosa && (o.que !== 'desarmar' && o.que !== 'construir' || x.a.id === t.a.id)); if (igual < 0) r.push({ a: t.a, o, directo }); else if (!r[igual].directo && !r[igual].o.cerca && o.cerca) r[igual] = { a: t.a, o, directo };
  }
  return r.slice(0, datos.opciones);
}
const NOMBRES: Record<Posible['que'], string> = { juntar: 'Recoger', agarrar: 'Agarrar lo del suelo', beber: 'Tomar agua', comer: 'Comer', construir: 'Seguir construyendo', lena: 'Echar leña', dormir: 'Dormir', abrir: 'Abrir', talar: 'Talar', desarmar: 'Desarmar', trepar: 'Treparse', bajar: 'Bajar', sentarse: 'Sentarse', pararse: 'Pararse' };
export const nombreDe = (o: Posible): string => (o.que === 'juntar' ? `Recoger ${FUENTES[o.cosa as 'ramas'].nombre}` : o.que === 'talar' && o.cosa === 'arbustos' ? 'Cortar el arbusto' : NOMBRES[o.que]);

/** El menú que sale al tocar algo del mundo. Queda pegado a eso mientras la vista se mueve; se cierra al elegir o al tocar otro lado. */
export class Toque {
  /** Avisa que se eligió abrir algo construido. */ alAbrir: (obra: number) => void = () => {}; private tocadas: Tocada[] = []; private renglones: Renglon[] = []; private ancla = new THREE.Vector3(); private espera = 0; private puesto = ''; private lado = 1;
  constructor(private juego: () => Juego, private cam: Camara, private altura: (e: number, s: number) => number, private tronco: Parameters<typeof bajoElDedo>[7]) {
    $('menu').addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-n]'); e.preventDefault(); const q = b && this.renglones[Number(b.dataset.n)]; if (!q || !q.o.cerca) return; const j = this.juego();
      j.ordenar({ tipo: 'hacer', que: q.o.que, a: q.a }); if (q.o.que === 'abrir' && !q.o.porque) this.alAbrir(q.a.id!); if (!q.o.porque) this.cerrar();
    });
    $('menu').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  get abierto(): boolean { return !$('menu').hidden; }
  cerrar() { $('menu').hidden = $('marca').hidden = true; this.renglones = []; this.tocadas = []; }
  /** Un toque en el mundo. */
  tocar(x: number, y: number) {
    const j = this.juego(), { l } = bajoElDedo(j, this.cam, this.altura, x, y, innerWidth, innerHeight, this.tronco), r = opcionesDe(j, l), uno = l.find((t) => j.posibles(t.a).length); if (!r.length || !uno || (this.abierto && uno.a.de === 'suelo')) return this.cerrar(); // con el menú abierto, tocar el piso lo cierra
    this.tocadas = l; this.ancla.set(uno.a.este, Math.max(0, this.altura(uno.a.este, uno.a.sur)) + uno.alto, uno.a.sur); this.puesto = ''; this.espera = 0; $('menu').hidden = $('marca').hidden = false; this.lado = x > innerWidth * 0.62 ? -1 : 1; this.actualizar(0);
  }
  /** En cada cuadro, después de mover la cámara. */
  actualizar(ms: number) {
    if (!this.abierto) return; const m = $('menu'), j = this.juego();
    if ((this.espera -= ms) <= 0) {
      this.espera = 150; this.renglones = opcionesDe(j, this.tocadas); if (!this.renglones.length) return this.cerrar();
      const html = this.renglones.map(({ o }, n) => `<button data-n="${n}" class="${!o.cerca || o.porque ? 'no' : ''}">${ico(o.icono, 26)}<span>${nombreDe(o)}</span>${o.falta ? `<i>${ico(material(o.falta).icono, 18)}</i>` : ''}</button>`).join(''); if (html !== this.puesto) m.innerHTML = this.puesto = html;
    }
    const v = V.copy(this.ancla).project(this.cam.cam), x = ((v.x + 1) / 2) * innerWidth, y = ((1 - v.y) / 2) * innerHeight; if (x < -30 || y < -30 || x > innerWidth + 30 || y > innerHeight + 30) return this.cerrar();
    const w = m.offsetWidth, h = m.offsetHeight, borde = 8, izq = $('abrir').getBoundingClientRect().height ? 50 : borde, tx = this.lado > 0 ? x + 30 : x - 30 - w; $('marca').style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    m.style.transform = `translate(${Math.round(Math.max(izq, Math.min(innerWidth - w - izq, tx)))}px, ${Math.round(Math.max(borde, Math.min(innerHeight - h - borde, y - h / 2)))}px)`;
  }
}
const V = new THREE.Vector3();
