import { pisable, type Puesta, toqueDe } from './bordes';
import datos from '../datos/mundo.json';
import { azarEn, ruido, ruidoCapas, seno } from './azar';

/**
 * El mundo sin fin. No sabe nada de gráficos ni tiene tamaño: "este" crece hacia el este y "sur" hacia el sur, y los dos pueden ser negativos.
 * Se arma por zonas cuadradas. Cada una sale solo de la semilla y de su lugar, así que da igual en qué orden se visiten:
 * - la altura, los ríos y el bosque son cuentas que valen para cualquier punto;
 * - las cosas se proponen celda por celda y se quedan según sus vecinas, también las de las zonas de al lado. Cada una pertenece a la zona donde cae su centro.
 */
export const ZONA = 32;
/** Cambia cuando cambia cómo se arma el mundo. Va en cada partida guardada: lo cuida una prueba. */
export const GENERADOR = 3;

export interface Cosa { /** Número de su celda dentro de la zona: hay una sola por celda. */ id: number; este: number; sur: number; giro: number; escala: number; /** Cuánto ocupa su parte dura; 0 si se puede pisar. */ radio: number }
export interface Planta extends Cosa { especie: string; variante: number; /** En los arbustos, cuál de las cuatro bayas da. */ baya: number }
export interface Piedra extends Cosa { modelo: number; /** Cuántas piedras se le pueden sacar. */ da: number }
/** Una rama en el suelo. */
export interface Rama extends Cosa { modelo: number }
export interface Zona {
  zx: number; zy: number; arboles: Planta[]; arbustos: Planta[]; piedras: Piedra[]; caidos: Cosa[]; tocones: Cosa[]; juncos: Cosa[]; ramas: Rama[];
  /** Todo lo que no se puede atravesar, como círculos: este, sur y radio, de a tres. Las piedras van aparte, con su forma: ver `bordes.ts`. */ duros: Float64Array; /** Las piedras que quedan. */ cantos: Piedra[];
  /** Lo que se atraviesa: este, sur, radio y cuánto frena. De a cuatro. */ blandos: Float64Array;
}
export interface Suelo { altura: number; /** Distancia a la orilla: negativa adentro del agua. */ orilla: number; bosque: number; /** Cuánto barro hay, de 0 a 1. */ barro: number }

type Tipo = 'arboles' | 'arbustos' | 'piedras' | 'caidos' | 'tocones' | 'juncos' | 'ramas';
/** Las listas de una zona. */
export type Lista = Tipo;
/** Algo que quiere estar en un lugar. Se queda si nadie con un número de orden más bajo lo molesta. */
interface Candidato { tipo: Tipo; orden: number; grupo: number; este: number; sur: number; giro: number; escala: number; radio: number; modelo: number; especie: string; baya: number }

const entre01 = (x: number) => Math.max(0, Math.min(1, x));
const suave = (a: number, b: number, x: number) => { const t = entre01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const claveDe = (zx: number, zy: number): string => `${zx},${zy}`;
export const zonaDe = (metros: number): number => Math.floor(metros / ZONA);

/** Hasta dónde se mide la orilla. Más lejos da igual cuánto falta para el río. */
export const LEJOS_DEL_RIO = 36;
/** Cada cuántos metros hay un punto del río, y cuántos se guardan juntos. */
const PASO_RIO = 2, TRAMO = 64, VENTANA = Math.ceil(LEJOS_DEL_RIO / PASO_RIO);
/** Lo más corrido que puede estar el río, a lo ancho, para que un punto quede a menos de LEJOS_DEL_RIO. */
const DE_COSTADO = LEJOS_DEL_RIO * 2.4;
/** Celdas de más que se miran alrededor de una zona: nada molesta a otra cosa desde más lejos. */
const MARGEN = 6;
/** Lugar que se deja entre dos cosas duras para que una persona pase. */
const PASO_LIBRE = 0.68;
/** Medio largo de un tronco caído de tamaño 1, y el radio de sus partes. */
const LARGO_CAIDO = 2.1;
/** El tronco caído como se pisa, con escala 1: medio largo, medio ancho y altura de arriba. Sale de medir el modelo. */
const TRONCO = { largo: 2.34, ancho: 0.18, alto: 0.335 };

/** A qué altura queda lo cortado de un tocón de tamaño 1. */
export const ASIENTO_TOCON = 0.26;
const COPAS: Record<string, number> = Object.fromEntries([...datos.especies, datos.arbusto].map((e) => [e.clave, e.copa]));
/** Hasta dónde llega la copa de una planta, en metros. */
export const copaDe = (p: Planta): number => COPAS[p.especie] * p.escala;

export class Mundo {
  private zonas = new Map<string, Zona>(); private charcas = new Map<number, Float64Array | null>(); private rios = new Map<string, Float64Array>(); private s: Suelo = { altura: 0, orilla: 0, bosque: 0, barro: 0 };
  constructor(readonly semilla: number) {}

  // --- El río ---
  /** Los ríos corren de norte a sur, uno cada tantos metros, y dan vueltas todos en un mismo vaivén para no cruzarse nunca. Lugar, medio ancho y cuánto es vado, de a tres. */
  private tramoDeRio(k: number, t: number): Float64Array {
    const clave = `${k},${t}`; let d = this.rios.get(clave); if (d) return d;
    if (this.rios.size > 90) this.rios.clear();
    const { rio, vados } = datos, az = azarEn(this.semilla + 71, k, 0), corre = az.entre(-1, 1) * rio.corrimiento, f1 = az.entre(0, 6.28), f2 = az.entre(0, 6.28); d = new Float64Array(TRAMO * 3);
    for (let i = 0; i < TRAMO; i++) {
      const s = (t * TRAMO + i) * PASO_RIO, x = k * rio.separacion + corre + (ruido(this.semilla + 70, s / 430, 0.5) - 0.5) * rio.vaiven + (ruido(this.semilla + 72 + k * 31, s / 150, 0.5) - 0.5) * 44 + seno(s * 0.055 + f1) * rio.curva * 0.55 + seno(s * 0.023 + f2) * rio.curva * 0.7;
      let vado = 0; const v = Math.floor(s / vados.cada);
      for (const j of [v - 1, v, v + 1]) { const c = (j + azarEn(this.semilla + 73, k, j).entre(0.2, 0.8)) * vados.cada; vado = Math.max(vado, 1 - suave(vados.medio, vados.medio + vados.borde, Math.abs(s - c))); }
      d.set([x, rio.ancho + (ruido(this.semilla + 5 + k * 13, 3.3, s * 0.07) - 0.5) * 2 * rio.variacion + vado * vados.ensancha, vado], i * 3);
    }
    this.rios.set(clave, d); return d;
  }
  /** Si el agua de ahí es de un ojo de agua, que brota limpia. La del río y la de los charcos envenena. */
  aguaLimpia(e: number, s: number): boolean {
    const C = datos.charcas, m = C.ojo[1] * 3; for (let gy = Math.floor((s - m) / C.cada); gy <= Math.floor((s + m) / C.cada); gy++) for (let gx = Math.floor((e - m) / C.cada); gx <= Math.floor((e + m) / C.cada); gx++) { const c = this.charca(gx, gy); if (!c || c[9] === 1) continue; for (let i = 0; i < 9; i += 3) { const x = e - c[i], y = s - c[i + 1], r = c[i + 2] + 1; if (x * x + y * y < r * r) return true; } }
    return false;
  }
  /** Si está lejos del río: el agua quieta de un charco. */
  aguaQuieta(e: number, s: number): boolean { return this.rioEn(e, s) > 3; }
  private ultimoVado = 0;
  // --- Charcos y ojos de agua ---
  /** El agua quieta de un cuadro grande, si hay: tres círculos pegados (este, sur y radio) y cuánto es vado. Junta agua donde el terreno es bajo, y solo lejos del río. */
  private charca(gx: number, gy: number): Float64Array | null {
    const clave = (gx + 1048576) * 2097152 + gy + 1048576, hecha = this.charcas.get(clave); if (hecha !== undefined) return hecha;
    if (this.charcas.size > 400) this.charcas.clear();
    const C = datos.charcas, az = azarEn(this.semilla + 44, gx, gy), hay = az.sig() < C.hay, e = (gx + az.entre(0.12, 0.88)) * C.cada, s = (gy + az.entre(0.12, 0.88)) * C.cada, ojo = az.sig() < C.ojos; let r: Float64Array | null = null;
    if (hay && ruidoCapas(this.semilla + 9, e * 0.0085, s * 0.0085, 2) < C.bajo && this.rioEn(e, s) >= LEJOS_DEL_RIO) {
      const [a, b] = ojo ? C.ojo : C.charco, radio = az.entre(a, b), g = az.entre(0, 6.283); r = new Float64Array(10); r.set([e, s, radio, 0, 0, 0, 0, 0, 0, ojo ? C.vadoOjo : 1]);
      for (const k of [1, 2]) { const q = g + (k - 1) * az.entre(1.9, 3.6), l = radio * az.entre(0.55, 0.95); r.set([e + seno(q + 1.5708) * l, s + seno(q) * l, radio * az.entre(0.5, 0.8)], k * 3); }
    }
    this.charcas.set(clave, r); return r;
  }
  /** Distancia a la orilla más cercana, sea de un río o de un charco, y en "ultimoVado" cuánto es vado ahí. */
  private orillaEn(e: number, s: number): number {
    const d = this.rioEn(e, s), C = datos.charcas, m = LEJOS_DEL_RIO + C.ojo[1] * 1.8; let mejor = LEJOS_DEL_RIO, vado = 0;
    for (let gy = Math.floor((s - m) / C.cada); gy <= Math.floor((s + m) / C.cada); gy++) for (let gx = Math.floor((e - m) / C.cada); gx <= Math.floor((e + m) / C.cada); gx++) {
      const c = this.charca(gx, gy); if (!c || Math.abs(c[0] - e) > m || Math.abs(c[1] - s) > m) continue;
      for (let i = 0; i < 9; i += 3) { const x = e - c[i], y = s - c[i + 1], q = Math.sqrt(x * x + y * y) - c[i + 2]; if (q < mejor) { mejor = q; vado = c[9]; } }
    }
    if (mejor >= LEJOS_DEL_RIO) return d;
    mejor += (ruidoCapas(this.semilla + 6, e * 0.35, s * 0.35, 2) - 0.5) * 0.9 * suave(LEJOS_DEL_RIO, LEJOS_DEL_RIO - 8, mejor); if (mejor >= d) return d;
    this.ultimoVado = vado; return mejor;
  }
  /** Distancia a la orilla del río más cercano, y en "ultimoVado" cuánto es vado ahí. */
  private rioEn(e: number, s: number): number {
    const { separacion, corrimiento, vaiven } = datos.rio, n0 = Math.floor(s / PASO_RIO), alcance = corrimiento + vaiven / 2 + 22 + 14 + DE_COSTADO; let mejor = LEJOS_DEL_RIO; this.ultimoVado = 0;
    for (let k = Math.ceil((e - alcance) / separacion); k <= Math.floor((e + alcance) / separacion); k++) {
      if (azarEn(this.semilla + 74, k, 0).sig() < datos.rio.faltan) continue; // algunos no existen: así no quedan todos a la misma distancia
      const t0 = Math.floor(n0 / TRAMO), en = this.tramoDeRio(k, t0)[(n0 - t0 * TRAMO) * 3]; if (Math.abs(e - en) > DE_COSTADO) continue;
      let t = Math.floor((n0 - VENTANA) / TRAMO), d = this.tramoDeRio(k, t), i = n0 - VENTANA - t * TRAMO, ax = d[i * 3], am = d[i * 3 + 1], av = d[i * 3 + 2];
      for (let n = n0 - VENTANA; n < n0 + VENTANA; n++) {
        if (++i === TRAMO) { i = 0; d = this.tramoDeRio(k, ++t); }
        const bx = d[i * 3], bm = d[i * 3 + 1], bv = d[i * 3 + 2], dx = bx - ax, px = e - ax, py = s - n * PASO_RIO, q = entre01((px * dx + py * PASO_RIO) / (dx * dx + PASO_RIO * PASO_RIO)), x = px - dx * q, y = py - PASO_RIO * q, r = Math.sqrt(x * x + y * y) - (am + (bm - am) * q);
        if (r < mejor) { mejor = r; this.ultimoVado = av + (bv - av) * q; }
        ax = bx; am = bm; av = bv;
      }
    }
    return mejor >= LEJOS_DEL_RIO ? LEJOS_DEL_RIO : mejor + (ruidoCapas(this.semilla + 6, e * 0.35, s * 0.35, 2) - 0.5) * 0.9 * suave(LEJOS_DEL_RIO, LEJOS_DEL_RIO - 8, mejor);
  }

  // --- El suelo en cualquier punto ---
  /** Bosques cerrados de un lado y praderas vacías del otro: cambia cada unos doscientos metros. */
  private espesura(e: number, s: number): number { return ruidoCapas(this.semilla + 20, e * 0.0052, s * 0.0052, 2); }
  private bosqueEn(e: number, s: number, orilla: number): number {
    const b = datos.bosque, u = b.umbral + (0.5 - this.espesura(e, s)) * b.contraste;
    return entre01(suave(u - 0.07, u + 0.09, ruidoCapas(this.semilla + 3, e * b.escala, s * b.escala, 3)) * suave(1.2, 5, orilla));
  }
  private alturaEn(e: number, s: number, d: number, vado: number): number {
    const { relieve: r, rio, vados } = datos, S = this.semilla;
    // En capas, de lo grande a lo chico: lomas, colinas, ondas y detalle. Cerca del río el terreno baja hasta su valle.
    const lomas = suave(0.34, 0.74, ruidoCapas(S + 9, e * 0.0085, s * 0.0085, 2)) * r.lomas * suave(5, LEJOS_DEL_RIO, d), colinas = ruidoCapas(S + 10, e * 0.021, s * 0.021, 2) * r.colinas * suave(2, 26, d);
    const tierra = Math.max(0.2, 0.42 + lomas + colinas + (ruidoCapas(S + 1, e * 0.045, s * 0.045, 2) - 0.3) * 2 * r.suave * suave(0, 14, d) + (ruidoCapas(S + 2, e * 0.3, s * 0.3, 2) - 0.5) * r.detalle * suave(0, 5, d));
    if (d > 2.2) return tierra;
    const hondo = rio.profundidad + (vados.hondo - rio.profundidad) * vado, fondo = -hondo * suave(0.4, -3.4, d) - 0.12 * (1 - vado * 0.5);
    return fondo + (tierra - fondo) * suave(-0.7, 2.2, d);
  }
  /** Altura, orilla y bosque de un punto, con una sola cuenta. El resultado se pisa en la llamada siguiente. */
  suelo(e: number, s: number): Suelo { const d = this.orillaEn(e, s), v = this.ultimoVado; this.s.orilla = d; this.s.altura = this.alturaEn(e, s, d, v); this.s.bosque = this.bosqueEn(e, s, d); this.s.barro = this.barroEn(e, s, d, v); return this.s; }
  /** Manchones de barro en las orillas bajas de los ríos y los charcos. En los vados y entre un manchón y otro hay pasto o piedritas. */
  private barroEn(e: number, s: number, d: number, vado: number): number { const B = datos.barro; if (d > B.lejos + 1 || d < -B.adentro) return 0; const r = ruidoCapas(this.semilla + 57, e * B.escala, s * B.escala, 2); return suave(B.umbral, B.umbral + 0.14, r) * suave(-B.adentro, 0, d) * suave(B.lejos, B.lejos * 0.45, d + (ruido(this.semilla + 58, e * 0.7, s * 0.7) - 0.5) * 1.4) * (1 - vado); }
  /** Cuánto barro hay en ese punto, de 0 a 1. Es el mismo que se ve. */
  barro(e: number, s: number): number { const d = this.orillaEn(e, s); return this.barroEn(e, s, d, this.ultimoVado); }
  /** Qué tan blando está justo ahí, para cada pie: no hay dos pisadas iguales. */
  blando(e: number, s: number, pie: 0 | 1): number { return ruido(this.semilla + 59 + pie, e * 1.3, s * 1.3); }
  altura(e: number, s: number): number { const d = this.orillaEn(e, s); return this.alturaEn(e, s, d, this.ultimoVado); }
  orilla(e: number, s: number): number { return this.orillaEn(e, s); }
  bosque(e: number, s: number): number { return this.bosqueEn(e, s, this.orillaEn(e, s)); }
  /** De 0 a 1, cuánto se puede cruzar el río por ahí caminando. Lejos del río da 0. */
  vado(e: number, s: number): number { this.orillaEn(e, s); return this.ultimoVado; }

  // --- Las zonas ---
  /** La zona, armada en el momento si todavía no estaba. */
  zona(zx: number, zy: number): Zona { const g = this.armar(zx, zy); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
  tiene(zx: number, zy: number): boolean { return this.zonas.has(claveDe(zx, zy)); }
  /** Lo mismo, de a partes: cada parte es un trabajo corto, para repartirlo entre cuadros. */
  *armar(zx: number, zy: number): Generator<void, Zona> {
    const clave = claveDe(zx, zy), hecha = this.zonas.get(clave); if (hecha) return hecha;
    const x0 = zx * ZONA, y0 = zy * ZONA, l: Candidato[] = []; yield* this.proponer(x0 - MARGEN, y0 - MARGEN, x0 + ZONA + MARGEN, y0 + ZONA + MARGEN, l);
    // Para no comparar todos con todos, cada uno se anota en su celda.
    const ancho = ZONA + 2 * MARGEN, celdas: Candidato[][] = Array.from({ length: ancho * ancho }, () => []), celda = (c: Candidato) => (Math.floor(c.sur) - y0 + MARGEN) * ancho + Math.floor(c.este) - x0 + MARGEN;
    for (const c of l) celdas[celda(c)].push(c);
    const z: Zona = { zx, zy, arboles: [], arbustos: [], piedras: [], caidos: [], tocones: [], juncos: [], ramas: [], duros: new Float64Array(0), blandos: new Float64Array(0), cantos: [] }, duros: number[] = [], blandos: number[] = [];
    let n = 0;
    for (const c of l) {
      const cx = Math.floor(c.este) - x0, cy = Math.floor(c.sur) - y0; if (cx < 0 || cy < 0 || cx >= ZONA || cy >= ZONA) continue;
      if (++n % 60 === 0) yield;
      const lejos = Math.min(MARGEN, Math.ceil(alcance(c) + 2.4)); let queda = true;
      for (let y = cy - lejos; queda && y <= cy + lejos; y++) for (let x = cx - lejos; queda && x <= cx + lejos; x++) for (const o of celdas[(y + MARGEN) * ancho + x + MARGEN]) if (o !== c && o.orden < c.orden && molesta(o, c)) { queda = false; break; }
      if (!queda) continue;
      const cosa: Cosa = { id: cy * ZONA + cx, este: c.este, sur: c.sur, giro: c.giro, escala: c.escala, radio: c.radio };
      if (c.tipo === 'arboles' || c.tipo === 'arbustos') z[c.tipo].push({ ...cosa, especie: c.especie, variante: c.modelo, baya: c.baya });
      else if (c.tipo === 'piedras') { const { unidades: [a, b], porEscala } = datos.piedras; z.piedras.push({ ...cosa, modelo: c.modelo, da: a + (Math.floor(c.orden * 1e6) % (b - a + 1)) + Math.floor(Math.max(0, c.escala - 0.5) * porEscala) }); }
      else if (c.tipo === 'ramas') z.ramas.push({ ...cosa, modelo: c.modelo });
      else z[c.tipo].push(cosa);
      if (c.tipo === 'caidos') continue; // se pasa por arriba: ver "troncos"
      if (c.tipo === 'arbustos') blandos.push(c.este, c.sur, datos.arbusto.copa * c.escala, 1);
      else if (c.tipo === 'piedras') z.cantos.push(z.piedras[z.piedras.length - 1]);
      else if (c.radio) duros.push(c.este, c.sur, c.radio);
    }
    z.duros = Float64Array.from(duros); z.blandos = Float64Array.from(blandos); const f = this.faltan.get(clave); if (f) this.despejar(z, f); this.zonas.set(clave, z); return z;
  }
  // --- Lo que cambió ---
  /** Lo que se taló, por zona: el número de su celda. Lo anota el juego; al rehacer la zona, ya sale sin eso. */
  private faltan = new Map<string, Set<number>>(); /** Lo construido que no se puede atravesar, por zona. */ private puestos = new Map<string, number[]>();
  /** Deja de estorbar, ahora y cuando la zona se vuelva a armar. */
  quitar(clave: string, id: number) { let f = this.faltan.get(clave); if (!f) this.faltan.set(clave, (f = new Set())); f.add(id); const z = this.zonas.get(clave); if (z) this.despejar(z, f); }
  private despejar(z: Zona, f: Set<number>) {
    const x0 = z.zx * ZONA, y0 = z.zy * ZONA, sin = (l: Float64Array, de: number) => { const r: number[] = []; for (let i = 0; i < l.length; i += de) if (!f.has((Math.floor(l[i + 1]) - y0) * ZONA + Math.floor(l[i]) - x0)) for (let k = 0; k < de; k++) r.push(l[i + k]); return Float64Array.from(r); };
    z.duros = sin(z.duros, 3); z.blandos = sin(z.blandos, 4); z.cantos = z.cantos.filter((c) => !f.has(c.id));
  }
  /** Vuelve a como sale de la semilla y pone lo construido: círculos de este, sur y radio. */
  empezarDeNuevo() { if (this.faltan.size) this.zonas.clear(); this.faltan.clear(); this.puestos.clear(); }
  construido(circulos: number[]) { this.puestos.clear(); for (let i = 0; i < circulos.length; i += 3) { const k = claveDe(zonaDe(circulos[i]), zonaDe(circulos[i + 1])); let l = this.puestos.get(k); if (!l) this.puestos.set(k, (l = [])); l.push(circulos[i], circulos[i + 1], circulos[i + 2]); } }

  /** Olvida lo que quedó lejos: si se vuelve, sale igual. */
  olvidar(este: number, sur: number, radio: number) { for (const [k, z] of this.zonas) if (Math.abs((z.zx + 0.5) * ZONA - este) > radio || Math.abs((z.zy + 0.5) * ZONA - sur) > radio) this.zonas.delete(k); }
  get enMemoria(): number { return this.zonas.size; }

  /** Todo lo que podría haber en un rectángulo. Lo que propone cada lugar no depende del rectángulo pedido. */
  private *proponer(x0: number, y0: number, x1: number, y1: number, l: Candidato[]): Generator<void> {
    const { bosque: B, piedras: P, matas: M, juncos: J, ramas: R0 } = datos, S = this.semilla;
    const poner = (c: Omit<Candidato, 'baya' | 'grupo' | 'especie'> & Partial<Candidato>) => { if (c.este >= x0 && c.sur >= y0 && c.este < x1 && c.sur < y1) l.push({ baya: 0, grupo: 0, especie: '', ...c }); };
    const piedra = (rango: number, este: number, sur: number, escala: number, az: ReturnType<typeof azarEn>, grupo = 0) => poner({ tipo: 'piedras', orden: rango + az.sig(), grupo, este, sur, giro: az.entre(0, 6.283), escala, radio: escala > 0.5 ? escala * 0.4 : 0, modelo: az.entero(7) });
    // Piedras en grupos: una grande y varias chicas alrededor. Se miran también los cuadros de al lado, por si su grupo llega hasta acá.
    for (let gy = Math.floor((y0 - 4) / P.cada); gy <= Math.floor((y1 + 4) / P.cada); gy++) for (let gx = Math.floor((x0 - 4) / P.cada); gx <= Math.floor((x1 + 4) / P.cada); gx++) {
      const az = azarEn(S + 41, gx, gy); if (az.sig() > P.hay) continue;
      const e = (gx + az.sig()) * P.cada, s = (gy + az.sig()) * P.cada, grande = az.entre(P.grande[0], P.grande[1]), n = P.porGrupo[0] + az.entero(P.porGrupo[1] - P.porGrupo[0] + 1); if (this.orillaEn(e, s) < 3.5) continue;
      const grupo = (gx * 7919 + gy) * 2 + 1; piedra(0, e, s, grande, az, grupo);
      for (let i = 0; i < n; i++) { const g = az.entre(0, 6.283), r = grande * 0.42 + az.sig() * az.sig() * 2.6 + 0.25; piedra(1, e + seno(g + 1.5708) * r, s + seno(g) * r, az.entre(P.chica[0], P.chica[1]), az, grupo); }
    }
    yield;
    // Arbustos en manchones: nacen de las bayas que caen, así que son más en el medio y todos de la misma planta.
    const R = M.radio[1] + 1;
    for (let gy = Math.floor((y0 - R) / M.cada); gy <= Math.floor((y1 + R) / M.cada); gy++) for (let gx = Math.floor((x0 - R) / M.cada); gx <= Math.floor((x1 + R) / M.cada); gx++) {
      const m = this.mata(gx, gy); if (!m) continue; const { az, e, s, radio, n, baya } = m, x = datos.arbusto;
      for (let i = 0; i < n; i++) {
        const g = az.entre(0, 6.283), r = i ? radio * az.sig() ** 2 * 0.75 + radio * 0.25 * az.sig() + 0.6 : 0, este = e + seno(g + 1.5708) * r, sur = s + seno(g) * r, escala = az.entre(x.escala[0], x.escala[1]) * (i ? 1 : 1.1), giro = az.entre(0, 6.283), orden = 5 + az.sig();
        const d = this.orillaEn(este, sur); if (d < 2.6 || this.bosqueEn(este, sur, d) > M.bosqueMaximo) continue;
        poner({ tipo: 'arbustos', orden, este, sur, giro, escala, radio: x.tronco * escala, especie: x.clave, modelo: baya >> 1, baya });
      }
    }
    // El resto, celda por celda.
    for (let y = y0; y < y1; y++) {
      if ((y - y0) % 4 === 0) yield;
      for (let x = x0; x < x1; x++) {
        const az = azarEn(S + 43, x, y), e = x + az.entre(0.3, 0.7), s = y + az.entre(0.3, 0.7), t = az.sig(), u = az.sig(), d = this.orillaEn(e, s), v = this.ultimoVado;
        if (d < 2.4) {
          if (d < -1.8) continue; // el medio del río queda libre
          if (d > 0.05 && d < 1.7 && v < 0.4 && ruido(S + 12, e * 0.05 + 40, s * 0.11) > J.umbral && t < J.densidad) { poner({ tipo: 'juncos', orden: 6 + u, este: e, sur: s, giro: az.entre(0, 6.283), escala: az.entre(0.8, 1.2), radio: 0, modelo: 0 }); continue; }
          // En los vados no hay piedras que tapen el paso, pero sí muchas chicas.
          if (d < 1.4 && t < P.enOrilla * (0.35 + 1.3 * ruido(S + 13, e * 0.09, s * 0.09)) * (v > 0.4 ? 1.6 : 1)) piedra(4, e, s, v > 0.2 ? az.entre(0.22, 0.48) : az.entre(P.orilla[0], P.orilla[1]), az);
          continue;
        }
        const b = this.bosqueEn(e, s, d), claro = suave(0.4, 0.56, this.espesura(e, s));
        if (t < b * B.densidad + B.sueltos * claro) { const p = this.especie(e, s, d, az), n = datos.especies[p]; const escala = az.entre(n.escala[0], n.escala[1]); poner({ tipo: 'arboles', orden: 3 + u, este: e, sur: s, giro: az.entre(0, 6.283), escala, radio: n.tronco * escala, especie: n.clave, modelo: az.entero(n.variantes) });
          // Lo que se le cayó: una rama a uno o dos pasos del tronco.
          if (az.sig() < R0.porArbol) { const g = az.entre(0, 6.283), l = az.entre(R0.lejos[0], R0.lejos[1]), re = e + seno(g + 1.5708) * l, rs = s + seno(g) * l; if (this.orillaEn(re, rs) > 0.6) poner({ tipo: 'ramas', orden: 8 + az.sig(), este: re, sur: rs, giro: az.entre(0, 6.283), escala: az.entre(0.85, 1.15), radio: 0, modelo: az.entero(3) }); } }
        else if (b > 0.15 && b < 0.95 && u < datos.caidos) poner({ tipo: 'caidos', orden: 2 + az.sig(), este: e, sur: s, giro: az.entre(0, 6.283), escala: az.entre(0.8, 1.25), radio: LARGO_CAIDO, modelo: 0 });
        else if (b > 0.15 && u < datos.caidos + datos.tocones) { const escala = az.entre(0.8, 1.3); poner({ tipo: 'tocones', orden: 2 + az.sig(), este: e, sur: s, giro: az.entre(0, 6.283), escala, radio: 0.36 * escala, modelo: 0 }); }
        else if (u > 1 - P.sueltas) piedra(4, e, s, az.entre(P.suelta[0], P.suelta[1]), az);
      }
    }
  }
  /** El manchón de arbustos de un cuadro grande, si hay. */
  private mata(gx: number, gy: number) {
    const M = datos.matas, az = azarEn(this.semilla + 42, gx, gy); if (az.sig() > M.hay) return null;
    const e = (gx + az.sig()) * M.cada, s = (gy + az.sig()) * M.cada, k = az.sig(), d = this.orillaEn(e, s); if (d < 3 || this.bosqueEn(e, s, d) > M.bosqueMaximo) return null;
    return { az, e, s, radio: M.radio[0] + k * (M.radio[1] - M.radio[0]), n: Math.round(M.porMata[0] + k * (M.porMata[1] - M.porMata[0])), baya: az.entero(4) };
  }
  private especie(e: number, s: number, orilla: number, az: ReturnType<typeof azarEn>): number {
    const cerca = suave(16, 4, orilla), lomas = ruidoCapas(this.semilla + 4, e * 0.028, s * 0.028, 2), pesos = datos.especies.map((x) => x.peso * (x.cercaDelRio ? 0.25 + 4 * cerca : 1) * (x.enLomas ? 5 * suave(0.42, 0.62, lomas) + 0.12 : 1.3 - lomas));
    let t = az.sig() * pesos.reduce((a, b) => a + b, 0), i = 0; while (i < pesos.length - 1 && (t -= pesos[i]) > 0) i++; return i;
  }

  /** Dónde empieza la partida: un claro cerca del río, con bayas y árboles a pocos pasos. Se busca en espiral desde el medio. */
  inicio(): { este: number; sur: number } {
    const I = datos.inicio; let mejor = { este: 0, sur: 0 }, nota = -1;
    for (let i = 0; i < 6000; i++) {
      const r = 9 * Math.sqrt(i), g = i * 2.399963, e = Math.round(seno(g + 1.5708) * r) + 0.5, s = Math.round(seno(g) * r) + 0.5, d = this.rioEn(e, s); if (d < I.alRio[0] || d > I.alRio[1] || this.orillaEn(e, s) < I.alRio[0]) continue;
      let limpio = true, arboles = 0; for (let k = 0; k < 16; k++) { const a = k * 0.3927, c = seno(a + 1.5708), q = seno(a); if (k % 2 && this.bosque(e + c * I.claro, s + q * I.claro) > 0.15) { limpio = false; break; } if (this.bosque(e + c * I.arboles * 0.75, s + q * I.arboles * 0.75) > 0.5) arboles++; }
      if (!limpio || this.cercaDeAlgo(e, s, 1.2)) continue;
      const h = this.altura(e, s); for (let k = 0; k < 8; k++) if (Math.abs(this.altura(e + seno(k * 0.785 + 1.5708) * I.claro, s + seno(k * 0.785) * I.claro) - h) > I.desnivel) { limpio = false; break; } if (!limpio) continue;
      let matas = 0; const G = datos.matas.cada; for (let y = Math.floor((s - I.matas) / G); y <= Math.floor((s + I.matas) / G); y++) for (let x = Math.floor((e - I.matas) / G); x <= Math.floor((e + I.matas) / G); x++) { const m = this.mata(x, y); if (m && (m.e - e) ** 2 + (m.s - s) ** 2 < I.matas ** 2) matas++; }
      const puntos = Math.min(matas, 2) * 2 + Math.min(arboles, 4); if (puntos > nota) { nota = puntos; mejor = { este: e, sur: s }; } if (nota >= 7) break;
    }
    return mejor;
  }
  /** Recorre lo que se atraviesa. "frena" es 0 para las piedras chicas. */
  blandos(e: number, s: number, radio: number, hacer: (este: number, sur: number, r: number, frena: number) => void) {
    const m = radio + 1.2; for (let zy = zonaDe(s - m); zy <= zonaDe(s + m); zy++) for (let zx = zonaDe(e - m); zx <= zonaDe(e + m); zx++) { const l = this.zona(zx, zy).blandos; for (let i = 0; i < l.length; i += 4) { const x = l[i] - e, y = l[i + 1] - s, r = l[i + 2] + radio; if (x * x + y * y < r * r) hacer(l[i], l[i + 1], l[i + 2], l[i + 3]); } }
  }
  /** Cuánta planta hay que apartar para estar ahí: 0 en lo abierto, 1 en el medio de un arbusto. */
  maleza(e: number, s: number): number { let k = 0; this.blandos(e, s, 0.12, (x, y, r, frena) => { const d = Math.sqrt((x - e) * (x - e) + (y - s) * (y - s)) / (r + 0.12); k = Math.max(k, frena * Math.min(1, (1 - d) * 1.6)); }); return k; }
  /**
   * Los troncos caídos que están a menos de "margen" de un punto. Se pasan por arriba.
   * "cruza" es la distancia al medio del tronco, con signo, hacia el lado (ne, ns); "ancho", medio ancho; "arriba", la altura del lomo ahí; "queda", cuánto falta para la punta.
   */
  troncos(e: number, s: number, margen: number, hacer: (cruza: number, ne: number, ns: number, ancho: number, arriba: number, queda: number) => void) {
    const m = TRONCO.largo * 1.25 + margen;
    for (let zy = zonaDe(s - m); zy <= zonaDe(s + m); zy++) for (let zx = zonaDe(e - m); zx <= zonaDe(e + m); zx++) for (const c of this.zona(zx, zy).caidos) {
      const x = e - c.este, y = s - c.sur, ae = seno(c.giro + Math.PI / 2), as = -seno(c.giro), queda = TRONCO.largo * c.escala - Math.abs(x * ae + y * as), cruza = -x * as + y * ae, ancho = TRONCO.ancho * c.escala; if (queda < 0 || Math.abs(cruza) > ancho + margen) continue;
      const d = 0.5 * c.escala, h = (a: number, b: number) => this.altura(c.este + a, c.sur + b), k = x * ae + y * as; // está acostado sobre la pendiente
      hacer(cruza, -as, ae, ancho, h(0, 0) + TRONCO.alto * c.escala + (((h(d, 0) - h(-d, 0)) * ae + (h(0, d) - h(0, -d)) * as) / (2 * d)) * k, queda);
    }
  }
  /** El punto del lomo de un tronco caído más cercano a otro, sin llegar a las puntas; y hacia dónde queda un costado. */
  lomo(c: Cosa, e: number, s: number): { este: number; sur: number; ne: number; ns: number; alto: number } {
    const ae = seno(c.giro + Math.PI / 2), as = -seno(c.giro), m = TRONCO.largo * c.escala - 0.35, k = Math.max(-m, Math.min(m, (e - c.este) * ae + (s - c.sur) * as)), d = 0.5 * c.escala, h = (a: number, b: number) => this.altura(c.este + a, c.sur + b);
    return { este: c.este + ae * k, sur: c.sur + as * k, ne: -as, ns: ae, alto: h(0, 0) + TRONCO.alto * c.escala + (((h(d, 0) - h(-d, 0)) * ae + (h(0, d) - h(0, -d)) * as) / (2 * d)) * k };
  }
  sobreTronco(e: number, s: number): boolean { let si = false; this.troncos(e, s, 0.2, () => { si = true; }); return si; }
  /** Si hay algo duro a menos de cierta distancia de su borde. */
  cercaDeAlgo(e: number, s: number, radio: number, angosto = 0, chicas = true): boolean { let hay = false; this.duros(e, s, radio, () => { hay = true; }, 0, angosto, chicas); return hay; }
  /** Recorre lo duro que está a menos de "radio" de un punto, en las zonas que hagan falta. */
  duros(e: number, s: number, radio: number, hacer: (este: number, sur: number, r: number, /** La piedra a la que toca: el círculo es solo el lado más cercano. */ de?: Puesta) => void, /** Desde qué tamaño cuentan las piedras. */ piedras = 0, /** Cuánto más cerca de las piedras bajas se puede pasar: solo hay que cuidar las piernas. */ angosto = 0, /** Si cuentan las piedras chicas, que se pasan por arriba. */ chicas = true) {
    const m = radio + 2.2; // lo más grande que hay, de su centro a su borde
    for (let zy = zonaDe(s - m); zy <= zonaDe(s + m); zy++) for (let zx = zonaDe(e - m); zx <= zonaDe(e + m); zx++) {
      const ver = (l: ArrayLike<number>) => { for (let i = 0; i < l.length; i += 3) { const x = l[i] - e, y = l[i + 1] - s, r = l[i + 2] + radio; if (x * x + y * y < r * r) hacer(l[i], l[i + 1], l[i + 2]); } };
      const z = this.zona(zx, zy); ver(z.duros); for (const c of z.cantos) if (c.escala >= piedras && (chicas || !pisable(c))) toqueDe(c, e, s, radio, hacer, c.escala < datos.piedraPasable ? angosto : 0); if (this.puestos.size) { const p = this.puestos.get(claveDe(zx, zy)); if (p) ver(p); }
    }
  }
}

const alcance = (c: Candidato): number => (c.tipo === 'caidos' ? LARGO_CAIDO * c.escala + 0.3 : c.radio);
/** Si dos cosas no pueden estar tan cerca. */
function molesta(a: Candidato, b: Candidato): boolean {
  const x = a.este - b.este, y = a.sur - b.sur, d2 = x * x + y * y; if (Math.floor(a.este) === Math.floor(b.este) && Math.floor(a.sur) === Math.floor(b.sur)) return true;
  // Las piedras de un mismo grupo se pueden tocar.
  const d = a.grupo && a.grupo === b.grupo ? (a.escala + b.escala) * 0.33 : a.tipo === 'arboles' && b.tipo === 'arboles' ? datos.bosque.separados : a.radio && b.radio ? alcance(a) + alcance(b) + PASO_LIBRE : Math.max(alcance(a), alcance(b)) + 0.25;
  return d2 < d * d;
}
