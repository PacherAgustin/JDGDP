import datos from '../datos/aldea.json';
import type { Aldea, Cantidades, Edificio, Etapa, Orientacion, TipoEdificio } from './aldea';
import type { Grilla } from './caminos';

/**
 * Dónde entra un edificio. Se puede poner en cualquier punto, sin cuadros: "este" y "sur" son su centro, en metros y con decimales.
 * Las celdas solo sirven para caminar: un edificio tapa las que toca.
 */
const C = datos.colocar;
export interface Huella { este: number; sur: number; ancho: number; alto: number }
export const FRENTE: Record<Orientacion, [number, number]> = { norte: [0, -1], sur: [0, 1], este: [1, 0], oeste: [-1, 0] };
export const ORIENTACIONES: Orientacion[] = ['sur', 'este', 'norte', 'oeste'];

/** Ancho de oeste a este y alto de norte a sur, según hacia dónde mira. */
export const medidas = (t: TipoEdificio, o: Orientacion) => (o === 'este' || o === 'oeste' ? { ancho: t.alto, alto: t.ancho } : { ancho: t.ancho, alto: t.alto });

/** Celdas que quedan tapadas: aquellas donde una persona parada en el medio chocaría con la pared. */
export function celdasTapadas(g: Grilla, h: Huella): number[] {
  const r: number[] = [], mx = h.ancho / 2 + C.aire, my = h.alto / 2 + C.aire;
  for (let y = Math.max(0, Math.floor(h.sur - my)); y <= Math.min(g.alto - 1, h.sur + my); y++) for (let x = Math.max(0, Math.floor(h.este - mx)); x <= Math.min(g.ancho - 1, h.este + mx); x++)
    if (Math.abs(x + 0.5 - h.este) < mx && Math.abs(y + 0.5 - h.sur) < my) r.push(y * g.ancho + x);
  return r;
}

/** Celdas desde donde se usa un edificio: la puerta primero, después el resto del frente y los costados. Por la cara trasera, solo para construirlo. */
export function puestosDe(g: Grilla, e: Huella & { orientacion: Orientacion }, soloFrente = false, porAtras = false): number[] {
  const mx = e.ancho / 2 + C.aire, my = e.alto / 2 + C.aire, [fx, fy] = FRENTE[e.orientacion], r: [celda: number, orden: number][] = [];
  for (let y = Math.max(0, Math.floor(e.sur - my - 1)); y <= Math.min(g.alto - 1, e.sur + my + 1); y++) for (let x = Math.max(0, Math.floor(e.este - mx - 1)); x <= Math.min(g.ancho - 1, e.este + mx + 1); x++) {
    const dx = x + 0.5 - e.este, dy = y + 0.5 - e.sur, enX = Math.abs(dx) < mx, enY = Math.abs(dy) < my;
    if (enX === enY || (enX ? Math.abs(dy) >= my + 1 : Math.abs(dx) >= mx + 1)) continue; // adentro, en una esquina o lejos
    const lx = enX ? 0 : Math.sign(dx), ly = enX ? Math.sign(dy) : 0, frente = lx === fx && ly === fy;
    if ((!porAtras && lx === -fx && ly === -fy) || (soloFrente && !frente)) continue;
    r.push([y * g.ancho + x, (frente ? 0 : 1000) + Math.hypot(dx - fx * mx, dy - fy * my)]);
  }
  return r.sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([c]) => c);
}

export interface Lugar { /** Por qué no se puede, o null si se puede. */ motivo: string | null; /** Fuentes que hay que sacar antes: árboles, piedras, arbustos. */ despejar: number[] }

export function evaluarLugar(a: Aldea, t: TipoEdificio, este: number, sur: number, orientacion: Orientacion): Lugar {
  const h = { este, sur, orientacion, ...medidas(t, orientacion) }, mx = h.ancho / 2, my = h.alto / 2, no = (motivo: string): Lugar => ({ motivo, despejar: [] });
  if (este - mx < C.borde || sur - my < C.borde || este + mx > a.ancho - C.borde || sur + my > a.alto - C.borde) return no('Se sale del mapa');
  // Agua y pendiente se miden en todo el piso, no por celda. Montañas y cañones quedan excluidos solos por la pendiente.
  let abajo = 1e9, arriba = -1e9;
  const nx = Math.ceil((h.ancho + 0.4) / 0.6), ny = Math.ceil((h.alto + 0.4) / 0.6);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const e = este - mx - 0.2 + ((h.ancho + 0.4) * i) / nx, s = sur - my - 0.2 + ((h.alto + 0.4) * j) / ny;
    if (a.mapa.orilla(e, s) < C.agua) return no('Ahí hay agua');
    const y = a.mapa.altura(e, s); abajo = Math.min(abajo, y); arriba = Math.max(arriba, y);
  }
  if (arriba - abajo > C.desnivel) return no('El terreno es muy empinado');
  for (const o of a.edificios) if (Math.abs(o.este - este) < (o.ancho + h.ancho) / 2 + C.entreEdificios && Math.abs(o.sur - sur) < (o.alto + h.alto) / 2 + C.entreEdificios) return no('Está muy cerca de otro edificio');

  // Lo que hay en el piso, y también en la entrada.
  const [fx, fy] = FRENTE[orientacion], despejar: number[] = [];
  for (const f of a.fuentes) {
    if (f.fuera || f.tipo === 'pesquero') continue; // los peces están en el agua: no estorban
    const m = f.tipo === 'arbol' ? C.despejaArbol : C.despejaResto, dx = f.este - este, dy = f.sur - sur;
    const piso = Math.abs(dx) < mx + m && Math.abs(dy) < my + m;
    const entrada = Math.abs(dx - fx * (mx + 0.7)) < (fx ? 0.7 : 0.8) && Math.abs(dy - fy * (my + 0.7)) < (fy ? 0.7 : 0.8);
    if (piso || (entrada && f.tipo !== 'junco' && f.tipo !== 'arbusto')) despejar.push(f.id);
  }
  // Con el edificio puesto y el lugar despejado, todo tiene que seguir comunicado: cada entrada y cada persona.
  const tapa = new Set(celdasTapadas(a, h)), saca = new Set(despejar.map((id) => a.fuentes[id].celda));
  for (const o of a.edificios) if (!o.firme) { for (const c of celdasTapadas(a, o)) tapa.add(c); for (const id of o.despejar) saca.add(a.fuentes[id].celda); }
  const pasa = (c: number) => !tapa.has(c) && (a.libre(c) || saca.has(c)), visto = new Uint8Array(a.ancho * a.alto);
  const fila = a.edificios.flatMap((o) => (o.terminado && !!a.tipo(o).capacidad ? puestosDe(a, o, true) : [])).filter(pasa).slice(0, 1);
  for (const c of fila) visto[c] = 1;
  for (let i = 0; i < fila.length; i++) {
    const c = fila[i], x = c % a.ancho;
    for (const v of [x > 0 ? c - 1 : -1, x < a.ancho - 1 ? c + 1 : -1, c - a.ancho, c + a.ancho]) if (v >= 0 && v < visto.length && !visto[v] && pasa(v)) { visto[v] = 1; fila.push(v); }
  }
  if (a.edificios.some((o) => !puestosDe(a, o, true).some((c) => visto[c]))) return no('Taparía la entrada de otro edificio');
  if (!puestosDe(a, h, true).some((c) => visto[c])) return no('No se puede llegar a la entrada');
  if (a.gente.some((g) => !tapa.has(a.celdaDe(g)) && !visto[a.celdaDe(g)])) return no('Dejaría a alguien encerrado');
  return { motivo: null, despejar };
}

// --- La obra, pieza por pieza ---
/** Etapa a la que pertenece una pieza, y qué número es dentro de ella. */
export function etapaDe(t: TipoEdificio, pieza: number): { etapa: number; k: number } {
  let k = pieza, etapa = 0; while (k >= t.etapas[etapa].piezas) k -= t.etapas[etapa++].piezas;
  return { etapa, k };
}
export const totalPiezas = (t: TipoEdificio): number => t.etapas.reduce((n, e) => n + e.piezas, 0);
/** Lo que pide la obra desde el principio hasta una etapa, incluida. */
export function costoHasta(t: TipoEdificio, etapa: number): Cantidades {
  const r: Cantidades = {}; for (const e of t.etapas.slice(0, etapa + 1)) for (const [m, n] of Object.entries(e.costo)) r[m] = (r[m] ?? 0) + n;
  return r;
}
/** Las piezas de una etapa, agrupadas por la parte de la obra donde van. Dentro de cada grupo van en orden, de abajo hacia arriba. */
export function zonasDe(e: Etapa): number[][] {
  if (e.anillo) return Array.from({ length: e.piezas }, (_, k) => [k]);
  let k = 0; return (e.zonas ?? [[0, 0, 0, 0, e.piezas]]).map((z) => Array.from({ length: z[4] }, () => k++));
}
/** Dónde va una pieza, mirando al sur: x hacia el este y z hacia el frente, de -1 a 1. */
export function lugarEnElPiso(e: Etapa, k: number): [number, number] {
  if (e.anillo) { const g = (k / e.piezas) * 2 * Math.PI, c = Math.cos(g), s = Math.sin(g), m = Math.max(Math.abs(c), Math.abs(s)); return [c / m, s / m]; }
  for (const [x0, z0, x1, z1, n] of e.zonas ?? []) { if (k < n) { const q = n > 1 ? k / (n - 1) : 0; return [x0 + (x1 - x0) * q, z0 + (z1 - z0) * q]; } k -= n; }
  return [0, 0];
}
/** Lo mismo, en el mapa. */
export function lugarDePieza(t: TipoEdificio, e: Edificio, pieza: number): { este: number; sur: number } {
  const { etapa, k } = etapaDe(t, pieza), [u, v] = lugarEnElPiso(t.etapas[etapa], k), x = (u * t.ancho) / 2, z = (v * t.alto) / 2, [fx, fy] = FRENTE[e.orientacion];
  return { este: e.este + x * fy + z * fx, sur: e.sur - x * fx + z * fy };
}
/** Lo que ya trajeron y todavía no se usó. */
export function sinUsar(t: TipoEdificio, e: Edificio): Cantidades {
  const r = { ...e.puesto }, faltan = new Set(e.faltan); let p = 0;
  for (const et of t.etapas) { let hechas = 0; for (let k = 0; k < et.piezas; k++) if (!faltan.has(p++)) hechas++; for (const [m, n] of Object.entries(et.costo)) if (r[m]) r[m] = Math.max(0, r[m] - Math.round((n * hechas) / et.piezas)); }
  return r;
}
