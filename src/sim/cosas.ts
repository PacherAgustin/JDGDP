import construcciones from '../datos/construcciones.json';
import fuentes from '../datos/fuentes.json';
import materiales from '../datos/materiales.json';
import recetas from '../datos/recetas.json';
import datos from '../datos/supervivencia.json';

/** Materiales, recetas y construcciones, como vienen de los datos. Agregar uno no toca la simulación. */
export type Cantidades = Record<string, number>;
export interface Material {
  clave: string; nombre: string; icono: string; detalle: string; /** Kilos de cada unidad. */ peso: number; /** Cuántas entran en un lugar de la mochila. */ tope: number;
  /** Cuánta hambre y cuánta sed saca cada una. */ alimento?: number; bebida?: number; /** Horas de fuego que da cada una, con poco gasto. */ lena?: number; /** Qué clase de herramienta es. */ herramienta?: string;
}
export interface Receta { clave: string; nombre: string; icono: string; detalle: string; da: Cantidades; costo: Cantidades; segundos: number }
/** Una parte de la obra: se hace entera antes de pasar a la que sigue. */
export interface Etapa { nombre: string; gesto: string; costo: Cantidades; piezas: number; segundos: number; /** Partes de la obra: desde [x, z] hasta [x, z], y cuántas piezas. De -1 a 1, mirando al sur. */ zonas?: number[][]; /** A cuántos metros del piso hay que treparse para poner cada pieza; 0, desde el suelo. */ sube?: number[] }
export interface Construccion {
  clave: string; nombre: string; icono: string; detalle: string; ancho: number; alto: number; /** A cuántos metros del borde se para quien la construye. */ junto: number; etapas: Etapa[]; /** Círculos que no se atraviesan, mirando al sur: x, z y radio. */ paredes: number[][];
  fuego?: boolean; /** Da reparo; "pasa" es qué parte del frío entra, y "descanso", cuánta energía da por hora de sueño. */ techo?: boolean; pasa?: number; descanso?: number; capacidad?: number; alTerminar?: { lena?: number };
}
export interface Fuente { nombre: string; da: string; unidades: number; desde?: number; porEscala?: number; hastaEscala?: number; segundos: number; repone?: number; estaciones?: number[]; /** La planta sigue a la vista aunque no le quede nada. */ queda?: boolean }
export type Juntable = 'ramas' | 'piedras' | 'arbustos' | 'juncos';
export type Talable = 'arboles' | 'arbustos';

export const VIDA = datos;
export const MATERIALES = materiales as Material[], RECETAS = recetas as unknown as Receta[], CONSTRUCCIONES = construcciones.tipos as unknown as Construccion[], COLOCAR = construcciones.colocar, FUEGO = construcciones.fuego;
export const FUENTES = fuentes as unknown as Record<Juntable, Fuente>, TALAR = fuentes.talar as unknown as Record<Talable, { golpes: number; golpesPorEscala: number; da: Cantidades; porEscala: Cantidades }>;
export const JUNTABLES: Juntable[] = ['ramas', 'piedras', 'arbustos', 'juncos'];
const porClave = <T extends { clave: string }>(l: T[]) => new Map(l.map((x) => [x.clave, x]));
const M = porClave(MATERIALES), R = porClave(RECETAS), C = porClave(CONSTRUCCIONES);
const buscar = <T>(m: Map<string, T>, clave: string): T => { const x = m.get(clave); if (!x) throw new Error(`No existe "${clave}"`); return x; };
export const material = (clave: string): Material => buscar(M, clave);
export const receta = (clave: string): Receta => buscar(R, clave);
export const construccion = (clave: string): Construccion => buscar(C, clave);
/** Lo que gasta la obra entera. */
export function costoDe(t: Construccion): Cantidades { const r: Cantidades = {}; for (const e of t.etapas) for (const [m, n] of Object.entries(e.costo)) r[m] = (r[m] ?? 0) + n; return r; }

// --- La mochila: lugares con pilas ---
export interface Pila { que: string; n: number }
export type Mochila = (Pila | null)[];
export const cuantos = (m: Mochila, que: string): number => m.reduce((s, p) => s + (p?.que === que ? p.n : 0), 0);
export const pesoDe = (m: Mochila): number => m.reduce((s, p) => s + (p ? material(p.que).peso * p.n : 0), 0);
export const alcanza = (m: Mochila, costo: Cantidades): boolean => Object.entries(costo).every(([q, n]) => cuantos(m, q) >= n);
/** Mete lo que entra, primero en las pilas empezadas. Devuelve lo que no entró. */
export function meter(m: Mochila, que: string, n: number): number {
  const { tope } = material(que);
  for (const p of m) if (n > 0 && p?.que === que && p.n < tope) { const k = Math.min(n, tope - p.n); p.n += k; n -= k; }
  for (let i = 0; i < m.length && n > 0; i++) if (!m[i]) { const k = Math.min(n, tope); m[i] = { que, n: k }; n -= k; }
  return n;
}
/** Saca de las pilas más chicas primero, así se vacían lugares. Devuelve cuánto sacó. */
export function sacar(m: Mochila, que: string, n: number): number {
  let falta = n;
  while (falta > 0) { let i = -1; for (let k = 0; k < m.length; k++) { const p = m[k]; if (p?.que === que && (i < 0 || p.n < m[i]!.n)) i = k; } if (i < 0) break; const p = m[i]!, k = Math.min(falta, p.n); p.n -= k; falta -= k; if (!p.n) m[i] = null; }
  return n - falta;
}
/** Lo que falta para pagar algo. */
export const loQueFalta = (m: Mochila, costo: Cantidades): Cantidades => Object.fromEntries(Object.entries(costo).map(([q, n]) => [q, n - cuantos(m, q)] as const).filter(([, n]) => n > 0));
/** Cuánto da algo de ese tamaño en su mejor época. */
export const unidadesDe = (f: Fuente, escala: number): number => f.unidades + Math.floor(Math.max(0, escala - (f.desde ?? 0)) * (f.porEscala ?? 0));
