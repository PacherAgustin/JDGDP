import datosMundo from '../datos/mundo.json';
import { seno } from './azar';
import { COLOCAR, construccion, sirven, type Cantidades, type Construccion, type Etapa } from './cosas';
import type { Bolsa } from './inventario';
import type { Mundo } from './mundo';

/** Lo construido. Se puede poner en cualquier punto, sin cuadros: "este" y "sur" son su centro. Tiene frente, y gira de a cuartos de vuelta. */
export type Orientacion = 'norte' | 'sur' | 'este' | 'oeste';
export interface Obra {
  id: number; clave: string; este: number; sur: number; orientacion: Orientacion; /** Piezas ya puestas: van siempre en orden. */ hechas: number;
  /** Horas de fuego que le quedan. */ lena?: number; guarda?: Cantidades; /** Bolsas y mochilas guardadas, con lo que tengan. */ bolsas?: Bolsa[]; /** Qué materiales se usaron de verdad: las recetas piden grupos, y al desarmar vuelve lo que se puso. */ uso?: Cantidades;
}
export const ORIENTACIONES: Orientacion[] = ['sur', 'este', 'norte', 'oeste'];
export const FRENTE: Record<Orientacion, [number, number]> = { norte: [0, -1], sur: [0, 1], este: [1, 0], oeste: [-1, 0] };
/** Ancho de oeste a este y alto de norte a sur, según hacia dónde mira. */
export const medidas = (t: Construccion, o: Orientacion) => (o === 'este' || o === 'oeste' ? { ancho: t.alto, alto: t.ancho } : { ancho: t.ancho, alto: t.alto });
export const totalPiezas = (t: Construccion): number => t.etapas.reduce((n, e) => n + e.piezas, 0);
export const terminada = (o: Obra): boolean => o.hechas >= totalPiezas(construccion(o.clave));
/** Etapa a la que pertenece una pieza, y qué número es dentro de ella. */
export function etapaDe(t: Construccion, pieza: number): { etapa: number; k: number } { let k = pieza, etapa = 0; while (k >= t.etapas[etapa].piezas) k -= t.etapas[etapa++].piezas; return { etapa, k }; }
/** Qué se gasta al poner una pieza, si gasta algo: un material o un grupo. Cada paso pone una sola. */
export function gastaPieza(t: Construccion, pieza: number): string | null {
  const { etapa, k } = etapaDe(t, pieza); let n = 0; for (const [m, c] of Object.entries(t.etapas[etapa].costo)) { n += c; if (k < n) return m; } return null;
}
/** Lo que ya se gastó en una obra. */
export function gastado(o: Obra): Cantidades { if (o.uso) return o.uso; const t = construccion(o.clave), r: Cantidades = {}; for (let p = 0; p < o.hechas; p++) { const g = gastaPieza(t, p); if (g) { const l = sirven(g), m = l.includes('ramas') ? 'ramas' : l[0]; r[m] = (r[m] ?? 0) + 1; } } return r; }
/** Las piezas de una etapa, agrupadas por la parte de la obra donde van. */
export function zonasDe(e: Etapa): number[][] { let k = 0; return (e.zonas ?? [[0, 0, 0, 0, e.piezas]]).map((z) => Array.from({ length: z[4] }, () => k++)); }
/** Dónde va una pieza, mirando al sur: x hacia el este y z hacia el frente, de -1 a 1. */
export function lugarEnElPiso(e: Etapa, k: number): [number, number] {
  for (const [x0, z0, x1, z1, n] of e.zonas ?? []) { if (k < n) { const q = n > 1 ? k / (n - 1) : 0; return [x0 + (x1 - x0) * q, z0 + (z1 - z0) * q]; } k -= n; }
  return [0, 0];
}
/** Al revés: cómo se ve un punto del mundo desde la obra. */
export function enLaObra(o: { este: number; sur: number; orientacion: Orientacion }, e: number, s: number): [number, number] { const [fx, fy] = FRENTE[o.orientacion], x = e - o.este, y = s - o.sur; return [x * fy - y * fx, x * fx + y * fy]; }
/** Dónde se para alguien para poner la pieza que sigue, y qué punto tiene adelante: siempre por afuera, del lado donde va la pieza. */
export function puestoDeTrabajo(o: Obra, e: number, s: number): { este: number; sur: number; paraEste: number; paraSur: number } {
  const t = construccion(o.clave), { etapa, k } = etapaDe(t, Math.min(o.hechas, totalPiezas(t) - 1)), et = t.etapas[etapa], mx = t.ancho / 2 + t.junto, mz = t.alto / 2 + t.junto; let x: number, z: number, px: number, pz: number;
  if (et.zonas) { const [u, v] = lugarEnElPiso(et, k); if (Math.abs(u) > Math.abs(v)) { x = Math.sign(u) * mx; z = (v * t.alto) / 2; px = x * 0.3; pz = z; } else { x = (u * t.ancho) / 2; z = Math.sign(v || 1) * mz; px = x; pz = z * 0.3; } }
  else { const [u, v] = enLaObra(o, e, s), l = Math.max(Math.abs(u) / mx, Math.abs(v) / mz); [x, z] = l > 1e-3 ? [u / l, v / l] : [0, mz]; px = x * 0.3; pz = z * 0.3; } // da igual de qué lado: desde donde esté
  const [a, b] = enElMundo(o, x, z), [c, d] = enElMundo(o, px, pz); return { este: a, sur: b, paraEste: c, paraSur: d };
}
/** Desde dónde se sube alguien a algo con techo: el costado que tiene más cerca, y qué punto de la cumbre le queda enfrente. */
export function puestoDeTrepar(o: Obra, e: number, s: number): { este: number; sur: number; paraEste: number; paraSur: number } {
  const t = construccion(o.clave), [u, v] = enLaObra(o, e, s), x = (u < 0 ? -1 : 1) * (t.ancho / 2 + t.junto), z = Math.max(-0.3 * t.alto, Math.min(0.3 * t.alto, v)), [a, b] = enElMundo(o, x, z), [c, d] = enElMundo(o, 0, z); return { este: a, sur: b, paraEste: c, paraSur: d };
}
/** Si el camino recto entre dos puntos pasa por encima de un rectángulo centrado en 0. */
function cruzaRect(ax: number, az: number, bx: number, bz: number, mx: number, mz: number): boolean {
  let t0 = 0, t1 = 1; for (const [p, d, m] of [[ax, bx - ax, mx], [az, bz - az, mz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= m) return false; continue; } const a = (-m - p) / d, b = (m - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } return t1 - t0 > 1e-6;
}
/** El próximo punto del camino hacia un lugar sin pasar por encima de la obra, y cuánto falta en total: dobla por las esquinas que hagan falta, para el lado más corto. */
export function rodear(o: Obra, de: [number, number], a: [number, number]): { este: number; sur: number; largo: number } {
  const t = construccion(o.clave), ex = t.ancho / 2 + t.junto + 0.01, ez = t.alto / 2 + t.junto + 0.01, /* se mide contra algo más chico que el camino: si no, al llegar a una esquina la siguiente parecería tapada y volvería para atrás */ mx = ex - 0.13, mz = ez - 0.13, [ax, az] = enLaObra(o, ...de), [bx, bz] = enLaObra(o, ...a), l = (x: number, y: number) => Math.sqrt(x * x + y * y);
  const adentro = Math.abs(ax) < mx && Math.abs(az) < mz; if (adentro || !cruzaRect(ax, az, bx, bz, mx, mz)) return { este: a[0], sur: a[1], largo: l(bx - ax, bz - az) };
  const E: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [x * ex, z * ez]); let mejor = 1e9, va = E[0];
  E.forEach((c, i) => { if (cruzaRect(ax, az, c[0], c[1], mx, mz)) return; const d0 = l(c[0] - ax, c[1] - az); if (d0 < 0.12) return; let d = cruzaRect(c[0], c[1], bx, bz, mx, mz) ? 1e8 : l(bx - c[0], bz - c[1]); for (const n of [E[(i + 1) % 4], E[(i + 3) % 4]]) if (!cruzaRect(n[0], n[1], bx, bz, mx, mz)) d = Math.min(d, l(n[0] - c[0], n[1] - c[1]) + l(bx - n[0], bz - n[1])); if (d0 + d < mejor) { mejor = d0 + d; va = c; } });
  if (mejor === 1e9) return { este: a[0], sur: a[1], largo: l(bx - ax, bz - az) }; const [e, s] = enElMundo(o, va[0], va[1]); return { este: e, sur: s, largo: Math.min(mejor, 20) };
}
/** Pasa un punto de la obra (mirando al sur) al mundo. */
export function enElMundo(o: { este: number; sur: number; orientacion: Orientacion }, x: number, z: number): [number, number] { const [fx, fy] = FRENTE[o.orientacion]; return [o.este + x * fy + z * fx, o.sur - x * fx + z * fy]; }
/** Distancia de un punto al borde del piso: 0 si está adentro. */
export function hastaObra(o: Obra, e: number, s: number): number { const m = medidas(construccion(o.clave), o.orientacion), x = Math.max(0, Math.abs(e - o.este) - m.ancho / 2), y = Math.max(0, Math.abs(s - o.sur) - m.alto / 2); return Math.sqrt(x * x + y * y); }
/** Lo que no se atraviesa de todas las obras, recién cuando están empezadas. */
export function paredesDe(obras: Obra[]): number[] { const r: number[] = []; for (const o of obras) { const t = construccion(o.clave); if (o.hechas <= t.etapas[0].piezas && t.etapas.length > 1) continue; for (const [x, z, radio] of t.paredes) { const [e, s] = enElMundo(o, x, z); r.push(e, s, radio); } } return r; }

/** Dónde quedaría una obra puesta delante de alguien que está en un punto y mira hacia un lado. */
export function lugarDelante(clave: string, orientacion: Orientacion, este: number, sur: number, mira: number): { este: number; sur: number } {
  const m = medidas(construccion(clave), orientacion), x = seno(mira), y = seno(mira + Math.PI / 2), borde = Math.min(m.ancho / 2 / Math.max(1e-3, Math.abs(x)), m.alto / 2 / Math.max(1e-3, Math.abs(y))), d = borde + COLOCAR.adelante;
  return { este: Math.round((este + x * d) * 10) / 10, sur: Math.round((sur + y * d) * 10) / 10 };
}
/** Por qué no entra ahí, o null si entra. */
export function motivo(mundo: Mundo, obras: Obra[], clave: string, orientacion: Orientacion, este: number, sur: number, quien: { este: number; sur: number }): string | null {
  const m = medidas(construccion(clave), orientacion), mx = m.ancho / 2, my = m.alto / 2; let abajo = 1e9, arriba = -1e9;
  const nx = Math.ceil((m.ancho + 0.4) / 0.6), ny = Math.ceil((m.alto + 0.4) / 0.6);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = mundo.suelo(este - mx - 0.2 + ((m.ancho + 0.4) * i) / nx, sur - my - 0.2 + ((m.alto + 0.4) * j) / ny); if (u.orilla < COLOCAR.agua) return 'Muy cerca del agua'; abajo = Math.min(abajo, u.altura); arriba = Math.max(arriba, u.altura); }
  if (arriba - abajo > COLOCAR.desnivel) return 'Muy empinado';
  for (const o of obras) { const q = medidas(construccion(o.clave), o.orientacion); if (Math.abs(o.este - este) < (q.ancho + m.ancho) / 2 + 0.3 && Math.abs(o.sur - sur) < (q.alto + m.alto) / 2 + 0.3) return 'Ya hay algo ahí'; }
  let choca = ''; const toca = (e: number, s: number, r: number) => Math.max(0, Math.abs(e - este) - mx) ** 2 + Math.max(0, Math.abs(s - sur) - my) ** 2 < r * r, lejos = Math.sqrt(mx * mx + my * my) + COLOCAR.aire;
  mundo.duros(este, sur, lejos, (e, s, r, de) => { if (toca(e, s, r + COLOCAR.aire * (de ? 1.3 : 0.5))) choca = 'Hay un árbol o una piedra'; }, datosMundo.piedraPasable); mundo.blandos(este, sur, lejos, (e, s, r, frena) => { if (frena && toca(e, s, r * 0.6)) choca = 'Hay un arbusto'; });
  mundo.troncos(este, sur, lejos, (cruza, ne, ns) => { if (toca(este - cruza * ne, sur - cruza * ns, 0.3)) choca = 'Hay un tronco caído'; });
  if (choca) return choca;
  return toca(quien.este, quien.sur, 0.3) ? 'Estás parado ahí' : null;
}
