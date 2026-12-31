import bolsas from '../datos/bolsas.json';
import construcciones from '../datos/construcciones.json';
import fuentes from '../datos/fuentes.json';
import grupos from '../datos/grupos.json';
import materiales from '../datos/materiales.json';
import recetas from '../datos/recetas.json';
import datos from '../datos/supervivencia.json';
import { azarEn } from './azar';

/** Materiales, recetas y construcciones, como vienen de los datos. Agregar uno no toca la simulación. */
export type Cantidades = Record<string, number>;
/** En los datos van las medidas; el peso, lo que ocupa y las horas de fuego se calculan y nunca se escriben. */
export type Clase = 'salud' | 'comida' | 'herramientas' | 'materiales' | 'llevar';
interface Medido {
  clave: string; nombre: string; /** Dicho como una sola: "una vara fina". */ una: string; icono: string; detalle: string; /** Dónde se consigue, dicho corto. */ donde?: string; /** Las de un mismo tipo en distintos tamaños. */ familia?: string;
  /** Centímetros. "alto" es lo más fino que queda acostado. */ largo: number; ancho: number; alto: number; forma: 'cilindro' | 'elipsoide' | 'caja'; /** Kilos por litro. */ densidad?: number; /** Lo compuesto pesa lo que pesan sus partes. */ partes?: Cantidades;
  /** Las casillas que ocupa de verdad, acostado: una letra es una casilla ocupada y un punto, una libre. Sin esto ocupa todo su ancho y su largo. */ silueta?: string[]; /** De qué se trata, para ordenar y para el color. */ clase: Clase;
  /** No se apila. */ solo?: boolean; arde?: boolean;
  /** Cuánta hambre y cuánta sed saca cada una. */ alimento?: number; bebida?: number; /** Qué clase de herramienta es. */ herramienta?: string;
}
export interface Material extends Medido { /** Kilos de cada unidad. */ peso: number; /** Litros que ocupa. */ litros: number; /** Horas de fuego que da cada una, con poco gasto. */ lena?: number }
/** Varios materiales que sirven para lo mismo, elegidos por sus medidas. Las recetas piden un material o un grupo. */
export interface Grupo { clave: string; nombre: string; icono: string; detalle: string; donde?: string; familia?: string; largo?: [number, number]; grosor?: [number, number] }
/** Una parte de algo que se lleva puesto: casillas de ancho y de alto. "va": en qué lugar de la bolsa se dibuja. Un amarre ("ata") no tiene casillas: en cada uno se ata por afuera una sola cosa larga, mida lo que mida. */
export interface Parte { nombre: string; ancho: number; alto: number; va?: 'adentro' | 'frente' | 'izquierda' | 'derecha'; ata?: boolean }
/** Algo que se lleva puesto y guarda cosas. "vida": kilómetros que aguanta cargado con "llena" kilos o más. */
export interface TipoBolsa { clave: string; nombre: string; lugar: 'piernas' | 'hombro' | 'espalda'; fijo?: boolean; peso?: number; vida?: number; llena?: number; /** Litros que chupa mojada del todo, y qué parte del agua no deja pasar, de 0 a 1. */ agua?: number; impermeable?: number; /** Desde qué hondura se moja, en metros. */ moja?: number; partes: Parte[]; remienda?: { costo: Cantidades; segundos: number; arregla: number } }
/** Lo que se lee al elegir qué hacer: en qué grupo va, y para qué sirve, con su dibujo. */
interface Muestra { clase: string; sirve: [icono: string, texto: string][] }
export interface Receta extends Muestra { clave: string; /** Cómo se pone para hacerla: solo se dibuja. */ postura?: 'tallar' | 'tejer' | 'armar'; nombre: string; icono: string; detalle: string; da: Cantidades; costo: Cantidades; segundos: number }
/** Una parte de la obra: se hace entera antes de pasar a la que sigue. */
export interface Etapa { nombre: string; gesto: string; costo: Cantidades; piezas: number; segundos: number; /** Partes de la obra: desde [x, z] hasta [x, z], y cuántas piezas. De -1 a 1, mirando al sur. */ zonas?: number[][]; /** A cuántos metros del piso hay que treparse para poner cada pieza; 0, desde el suelo. */ sube?: number[] }
export interface Construccion extends Muestra {
  clave: string; nombre: string; icono: string; detalle: string; ancho: number; alto: number; /** A cuántos metros del borde se para quien la construye. */ junto: number; etapas: Etapa[]; /** Círculos que no se atraviesan, mirando al sur: x, z y radio. */ paredes: number[][];
  fuego?: boolean; /** Da reparo; "pasa" es qué parte del frío entra, y "descanso", cuánta energía da por hora de sueño. */ techo?: boolean; pasa?: number; descanso?: number; capacidad?: number; /** Lo que arde al terminarla: esa parte de la leña que se le puso, y nunca menos de esas horas. */ alTerminar?: { lena: number; parte: number };
}
export interface Fuente { nombre: string; da: string; unidades: number; desde?: number; porEscala?: number; hastaEscala?: number; segundos: number; repone?: number; estaciones?: number[]; /** La planta sigue a la vista aunque no le quede nada. */ queda?: boolean; /** Qué puede ser cada una, qué tan seguido y de a cuántas viene. */ tipos?: [que: string, seguido: number, n: number][] }
export type Juntable = 'ramas' | 'piedras' | 'arbustos' | 'juncos';
export type Talable = 'arboles' | 'arbustos';

export const VIDA = datos;
const FORMA = { cilindro: Math.PI / 4, elipsoide: Math.PI / 6, caja: 1 }, medidos = materiales as unknown as Medido[];
const pesoDeUna = (m: Medido): number => (m.partes ? Object.entries(m.partes).reduce((s, [q, n]) => s + n * pesoDeUna(medidos.find((x) => x.clave === q)!), 0) : (FORMA[m.forma] * m.largo * m.ancho * m.alto * (m.densidad ?? 1)) / 1000);
/** Lo que se lleva puesto y la barra. */
export const BOLSAS = bolsas.tipos as unknown as TipoBolsa[], LLEVAR = bolsas;
export const MATERIALES: Material[] = medidos.map((m) => { const peso = Math.round(pesoDeUna(m) * 1e4) / 1e4; return { ...m, peso, litros: (m.largo * m.ancho * m.alto) / 1000, ...(m.arde ? { lena: Math.round(peso * construcciones.fuego.horasPorKilo * 1e4) / 1e4 } : {}) }; });
export const GRUPOS = grupos as unknown as Grupo[];
export const RECETAS = recetas as unknown as Receta[], CONSTRUCCIONES = construcciones.tipos as unknown as Construccion[], COLOCAR = construcciones.colocar, FUEGO = construcciones.fuego;
export const FUENTES = fuentes as unknown as Record<Juntable, Fuente>, TALAR = fuentes.talar as unknown as Record<Talable, { golpes: number; golpesPorEscala: number; da: Cantidades; porEscala: Cantidades }>;
export const JUNTABLES: Juntable[] = ['ramas', 'piedras', 'arbustos', 'juncos'];
const porClave = <T extends { clave: string }>(l: T[]) => new Map(l.map((x) => [x.clave, x]));
const M = porClave(MATERIALES), R = porClave(RECETAS), C = porClave(CONSTRUCCIONES), G = porClave(GRUPOS), B = porClave(BOLSAS);
const buscar = <T>(m: Map<string, T>, clave: string): T => { const x = m.get(clave); if (!x) throw new Error(`No existe "${clave}"`); return x; };
export const material = (clave: string): Material => buscar(M, clave);
/** Lo que se lleva puesto con esa clave, si es algo de eso. */
export const tipoBolsa = (clave: string): TipoBolsa => buscar(B, clave);
export const esBolsa = (clave: string): boolean => B.has(clave);
const en = (x: number, r?: [number, number]) => !r || (x >= r[0] && x <= r[1]);
const SIRVEN = new Map(GRUPOS.map((g) => [g.clave, MATERIALES.filter((m) => (!g.familia || m.familia === g.familia) && en(m.largo, g.largo) && en(m.ancho, g.grosor)).sort((a, b) => a.peso - b.peso).map((m) => m.clave)]));
/** Los materiales que sirven para algo que se pide, del más liviano al más pesado. Un material solo sirve para sí mismo. */
export const sirven = (clave: string): string[] => SIRVEN.get(clave) ?? [material(clave).clave];
/** Un material o un grupo, para mostrarlo. */
export const cosaPedida = (clave: string): { nombre: string; icono: string; detalle: string; donde?: string } => G.get(clave) ?? material(clave);
export const receta = (clave: string): Receta => buscar(R, clave);
export const construccion = (clave: string): Construccion => buscar(C, clave);
/** Lo que gasta la obra entera. */
export function costoDe(t: Construccion): Cantidades { const r: Cantidades = {}; for (const e of t.etapas) for (const [m, n] of Object.entries(e.costo)) r[m] = (r[m] ?? 0) + n; return r; }

/** Cuánto da algo de ese tamaño en su mejor época. */
export const unidadesDe = (f: Fuente, escala: number): number => f.unidades + Math.floor(Math.max(0, escala - (f.desde ?? 0)) * (f.porEscala ?? 0));
/** Qué es y cuántas hay en algo del mundo que se junta. De qué tipo es cada rama sale solo de su lugar. */
export function loQueDa(semilla: number, lista: Juntable, c: { este: number; sur: number }): { que: string; n: number | null } {
  const f = FUENTES[lista]; if (!f.tipos) return { que: f.da, n: null }; let x = azarEn(semilla + 911, Math.round(c.este * 50), Math.round(c.sur * 50)).sig() * f.tipos.reduce((s, t) => s + t[1], 0);
  for (const [que, p, n] of f.tipos) if ((x -= p) < 0) return { que, n }; const [que, , n] = f.tipos[f.tipos.length - 1]; return { que, n };
}
/** Lo que da un árbol o un arbusto cortado, según su tamaño. */
export const loQueTala = (l: Talable, escala: number): Cantidades => Object.fromEntries(Object.entries(TALAR[l].da).map(([q, n]) => [q, Math.floor(n + (TALAR[l].porEscala[q] ?? 0) * escala)] as const).filter(([, n]) => n > 0));
/** Cuántas de esas se echan juntas al fuego: las finas, de a un puñado. */
export const punado = (que: string): number => Math.max(1, Math.floor(FUEGO.punado / material(que).peso));
