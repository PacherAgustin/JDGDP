import datos from '../datos/aldea.json';
import datosMapa from '../datos/mapa.json';
import nombres from '../datos/nombres.json';
import { Azar } from './azar';
import { buscarCamino, Grilla, Punto, suavizar } from './caminos';
import { CELDA, crearMapa, Mapa, sePuedePisar } from './mapa';

/**
 * La aldea en tiempo real, sin gráficos. Avanza de a un tick de duración fija y solo cambia por las órdenes.
 * Misma semilla y mismas órdenes en los mismos ticks: mismo resultado, a cualquier velocidad.
 */
export type Sexo = 'mujer' | 'hombre';
export type Orientacion = 'norte' | 'sur' | 'este' | 'oeste';
type Cantidades = Record<string, number>;
export interface Faena { clave: string; nombre: string; haciendo: string; material: string; habilidad: string; segundos: number; fuentes: string[] }
export interface TipoEdificio { clave: string; nombre: string; ancho: number; alto: number; orientacion: string; costo: Cantidades; segundos: number; habilidad?: string; alEmpezar?: boolean; corrimiento: number[] }
interface TipoFuente { nombre: string; unidad: string; unidades: number[]; porEscala: number; seAgota: boolean }

/** De dónde se saca un material. "indice" es su lugar en la lista del mapa. */
export interface Fuente { id: number; tipo: string; indice: number; celda: number; este: number; sur: number; queda: number; total: number }
export interface Edificio {
  id: number; clave: string; este: number; sur: number; ancho: number; alto: number; orientacion: Orientacion;
  puesto: Cantidades; avance: number; terminado: boolean;
}
export interface Accion { tipo: 'nada' | 'esperar' | 'caminar' | 'juntar' | 'dejar' | 'tomar' | 'construir'; falta: number; total: number }
export interface Aldeano {
  id: number; nombre: string; sexo: Sexo; edad: number;
  este: number; sur: number; antesEste: number; antesSur: number;
  /** Hacia dónde mira, en radianes: 0 es el sur y crece hacia el este. */
  mira: number;
  habilidades: Cantidades;
  /** Clave de una faena, "construir:<id>", o null si está libre. */
  trabajo: string | null;
  /** Fuente que se tocó a mano: empieza por ahí. */
  pedida: number | null; fuente: number | null;
  lleva: { material: string; cantidad: number } | null;
  accion: Accion; camino: Punto[]; motivo: string; andado: number;
}
export type Orden =
  | { tipo: 'trabajo'; aldeano: number; trabajo: string | null; fuente?: number }
  | { tipo: 'obra'; clave: string; aldeano: number };

export const FAENAS: Faena[] = datos.faenas;
export const MATERIALES: { clave: string; nombre: string }[] = datos.materiales;
export const HABILIDADES: Record<string, string> = datos.nombresHabilidades;
export const TIPOS_FUENTE: Record<string, TipoFuente> = datos.fuentes;
export const EDIFICIOS = datos.edificios as unknown as TipoEdificio[];
export const VELOCIDADES = datos.velocidades;
export const TICKS = datos.ticksPorSegundo;
export const CARGA_MAXIMA = datos.cargaMaxima;
export const tipoEdificio = (clave: string): TipoEdificio => EDIFICIOS.find((e) => e.clave === clave)!;
const FRENTE: Record<Orientacion, [number, number]> = { norte: [0, -1], sur: [0, 1], este: [1, 0], oeste: [-1, 0] };
const nada = (): Accion => ({ tipo: 'nada', falta: 0, total: 0 });

export class Aldea implements Grilla {
  readonly mapa: Mapa; readonly ancho: number; readonly alto: number;
  readonly celdas: Uint8Array;
  readonly fuentes: Fuente[] = []; readonly edificios: Edificio[] = []; readonly gente: Aldeano[] = [];
  readonly acopio: Cantidades = {};
  tick = 0;
  /** Todas las órdenes dadas, con su tick: alcanza para repetir la partida. */
  readonly registro: { tick: number; orden: Orden }[] = [];
  /** Cambia cada vez que se agota algo o se modifica un edificio, para que el dibujo se entere. */
  cambios = 0;
  private tapadas = new Set<number>(); private fuenteEn = new Map<number, Fuente>();

  constructor(readonly semilla: number, mapa?: Mapa) {
    this.mapa = mapa ?? crearMapa(semilla); this.ancho = this.mapa.ancho; this.alto = this.mapa.alto; this.celdas = this.mapa.celdas.slice();
    const az = new Azar(semilla ^ 0x5bd1e995);
    const listas: [string, number, { este: number; sur: number; escala: number }[]][] = [['arbol', CELDA.arbol, this.mapa.arboles], ['tronco', CELDA.tronco, this.mapa.caidos], ['piedra', CELDA.piedra, this.mapa.piedras]];
    for (const [tipo, celdaTipo, lista] of listas) lista.forEach((p, indice) => {
      const celda = Math.floor(p.sur) * this.ancho + Math.floor(p.este), t = TIPOS_FUENTE[tipo];
      const total = Math.round(az.entre(t.unidades[0], t.unidades[1]) + t.porEscala * p.escala * p.escala);
      if (this.celdas[celda] !== celdaTipo || this.fuenteEn.has(celda)) return; // por ejemplo, piedras dentro del río
      const f: Fuente = { id: this.fuentes.length, tipo, indice, celda, este: p.este, sur: p.sur, queda: total, total };
      this.fuentes.push(f); this.fuenteEn.set(celda, f);
    });
    for (const m of MATERIALES) this.acopio[m.clave] = 0;
    for (const e of EDIFICIOS) if (e.alEmpezar) this.fundar(e).terminado = true;
    const casa = this.edificios[0], pila = { mujer: [...nombres.mujer], hombre: [...nombres.hombre] } as Record<string, string[]>;
    datos.fundadores.forEach((f, id) => {
      const l = pila[f.sexo], este = casa.este + casa.ancho / 2 + (id ? 1.2 : -1.2), sur = casa.sur + casa.alto + 1.5;
      this.gente.push({
        id, nombre: l.splice(az.entero(l.length), 1)[0], sexo: f.sexo as Sexo, edad: f.edad, este, sur, antesEste: este, antesSur: sur, mira: 0,
        habilidades: Object.fromEntries(Object.keys(HABILIDADES).map((h) => [h, 0])), trabajo: null, pedida: null, fuente: null, lleva: null, accion: nada(), camino: [], motivo: '', andado: 0,
      });
    });
  }

  libre(celda: number): boolean { return sePuedePisar(this.celdas[celda]) && !this.tapadas.has(celda); }
  celdaDe(p: Punto): number { return Math.floor(p.sur) * this.ancho + Math.floor(p.este); }
  segundos(): number { return this.tick / TICKS; }

  /** La orden se cumple entre un tick y otro, así también se ve en pausa. */
  ordenar(o: Orden) { this.registro.push({ tick: this.tick, orden: o }); this.cumplir(o); }

  avanzar() {
    this.tick++;
    for (const a of this.gente) {
      a.antesEste = a.este; a.antesSur = a.sur;
      if (a.accion.tipo === 'caminar') this.caminar(a);
      else if (a.accion.falta > 0) { a.accion.falta--; if (a.accion.tipo === 'construir') this.construir(a); if (a.accion.falta <= 0) this.terminar(a); }
      // Cada uno decide en su propio tick, para no pensar todos a la vez.
      else if ((this.tick + a.id) % datos.decidirCada === 0) this.decidir(a);
    }
  }

  // --- Órdenes ---
  private cumplir(o: Orden) {
    const a = this.gente.find((x) => x.id === o.aldeano); if (!a) return;
    if (o.tipo === 'obra') {
      const t = EDIFICIOS.find((e) => e.clave === o.clave); if (!t) return;
      const obra = this.edificios.find((e) => e.clave === o.clave) ?? this.fundar(t);
      if (!obra.terminado) this.asignar(a, `construir:${obra.id}`, null);
      return;
    }
    const faena = FAENAS.find((f) => f.clave === o.trabajo), fuente = o.fuente === undefined ? undefined : this.fuentes[o.fuente];
    if (o.trabajo !== null && !faena) return;
    this.asignar(a, o.trabajo, fuente && faena?.fuentes.includes(fuente.tipo) && fuente.queda > 0 ? fuente.id : null);
  }
  private asignar(a: Aldeano, trabajo: string | null, fuente: number | null) {
    if (a.trabajo === trabajo && fuente === null) return;
    a.trabajo = trabajo; a.pedida = fuente; a.fuente = null; a.camino = []; a.accion = nada(); a.motivo = '';
  }

  // --- Decisiones ---
  private decidir(a: Aldeano) {
    a.motivo = '';
    const obra = this.obraDe(a);
    if (obra) return this.decidirObra(a, obra);
    const f = FAENAS.find((x) => x.clave === a.trabajo);
    if (!f) { if (a.lleva) this.irADejar(a); else a.accion = nada(); return; }
    if (a.lleva && (a.lleva.material !== f.material || a.lleva.cantidad >= CARGA_MAXIMA)) return this.irADejar(a);
    if (a.pedida !== null && this.fuentes[a.pedida].queda > 0) { a.fuente = a.pedida; a.pedida = null; }
    if (a.fuente !== null && this.fuentes[a.fuente].queda > 0) {
      if (this.ir(a, (c) => this.alLado(c, this.fuentes[a.fuente!].celda))) return this.juntarSiLlego(a, f);
      a.fuente = null;
    }
    // La fuente más cercana caminando que nadie esté usando.
    const usadas = new Set(this.gente.filter((x) => x !== a).map((x) => x.fuente));
    let hallada: Fuente | null = null;
    const sirve = (c: number) => { for (const v of this.vecinas(c)) { const x = this.fuenteEn.get(v); if (x && x.queda > 0 && f.fuentes.includes(x.tipo) && !usadas.has(x.id)) { hallada = x; return true; } } return false; };
    if (this.ir(a, sirve) && hallada) { a.fuente = (hallada as Fuente).id; return this.juntarSiLlego(a, f); }
    if (a.lleva) return this.irADejar(a);
    a.accion = { tipo: 'esperar', falta: 0, total: 0 }; a.motivo = `No hay ${f.material} a la que pueda llegar`;
  }
  private juntarSiLlego(a: Aldeano, f: Faena) {
    if (a.accion.tipo === 'caminar') return;
    const x = this.fuentes[a.fuente!]; this.mirar(a, x.este, x.sur); this.empezar(a, 'juntar', f.segundos / this.rapidez(a, f.habilidad));
  }
  private decidirObra(a: Aldeano, obra: Edificio) {
    const t = tipoEdificio(obra.clave);
    if (obra.terminado) { a.trabajo = null; return; }
    const falta = this.falta(obra);
    if (a.lleva) {
      if (!falta[a.lleva.material]) return this.irADejar(a);
      if (this.irA(a, obra) && (a.accion as Accion).tipo !== 'caminar') { this.mirarEdificio(a, obra); this.empezar(a, 'dejar', datos.segundosDejar); }
      return;
    }
    const quedan = Object.keys(falta);
    if (!quedan.length) {
      if (this.irA(a, obra) && (a.accion as Accion).tipo !== 'caminar') { this.mirarEdificio(a, obra); this.empezar(a, 'construir', 1); }
      return;
    }
    // Lo que ya trae otra persona no hace falta ir a buscarlo.
    const enCamino = (m: string) => this.gente.reduce((n, x) => n + (x !== a && x.trabajo === a.trabajo && x.lleva?.material === m ? x.lleva.cantidad : 0), 0);
    const m = quedan.find((k) => falta[k] > enCamino(k) && this.acopio[k] > 0);
    if (m) { if (this.irA(a, this.edificios[0]) && (a.accion as Accion).tipo !== 'caminar') { this.mirarEdificio(a, this.edificios[0]); this.empezar(a, 'tomar', datos.segundosDejar); } return; }
    a.accion = { tipo: 'esperar', falta: 0, total: 0 };
    a.motivo = `${t.nombre}: falta ${quedan.map((k) => `${Math.max(0, falta[k] - enCamino(k))} de ${k}`).filter((x) => !x.startsWith('0')).join(' y ') || 'que lleguen los materiales'}`;
  }

  // --- Acciones ---
  private terminar(a: Aldeano) {
    const tipo = a.accion.tipo, obra = this.obraDe(a); a.accion = nada();
    if (tipo === 'juntar') {
      const f = FAENAS.find((x) => x.clave === a.trabajo)!, x = this.fuentes[a.fuente!];
      if (x.queda <= 0) return;
      x.queda--; a.lleva = { material: f.material, cantidad: (a.lleva?.cantidad ?? 0) + 1 }; this.aprender(a, f.habilidad);
      if (TIPOS_FUENTE[x.tipo].seAgota) { this.cambios++; if (!x.queda) this.celdas[x.celda] = CELDA.pasto; }
      if (!x.queda) { a.fuente = null; this.fuenteEn.delete(x.celda); }
      this.decidir(a);
    } else if (tipo === 'dejar' && a.lleva) {
      const { material, cantidad } = a.lleva, falta = obra ? this.falta(obra)[material] ?? 0 : 0;
      if (obra && falta) {
        const pone = Math.min(falta, cantidad); obra.puesto[material] = (obra.puesto[material] ?? 0) + pone;
        a.lleva = cantidad > pone ? { material, cantidad: cantidad - pone } : null;
      } else { this.acopio[material] += cantidad; a.lleva = null; } // recién acá se suma al total
      this.cambios++;
    } else if (tipo === 'tomar' && obra) {
      const falta = this.falta(obra), m = Object.keys(falta).find((k) => this.acopio[k] > 0);
      if (m) { const c = Math.min(CARGA_MAXIMA, falta[m], this.acopio[m]); this.acopio[m] -= c; a.lleva = { material: m, cantidad: c }; this.cambios++; }
    }
  }
  /** Construir avanza en cada tick, así dos personas terminan antes. */
  private construir(a: Aldeano) {
    const obra = this.obraDe(a); if (!obra || obra.terminado) { a.accion = nada(); return; }
    const t = tipoEdificio(obra.clave), antes = Math.floor(obra.avance * 8);
    obra.avance = Math.min(1, obra.avance + this.rapidez(a, t.habilidad ?? '') / (t.segundos * TICKS));
    if (a.accion.falta <= 0 && t.habilidad) this.aprender(a, t.habilidad);
    if (obra.avance >= 1) { obra.terminado = true; for (const x of this.gente) if (x.trabajo === `construir:${obra.id}`) { x.trabajo = null; x.accion = nada(); x.camino = []; } }
    if (obra.terminado || Math.floor(obra.avance * 8) !== antes) this.cambios++;
  }
  private caminar(a: Aldeano) {
    const carga = a.lleva ? a.lleva.cantidad / CARGA_MAXIMA : 0;
    let paso = (datos.caminar * (1 - (1 - datos.ritmoCargado) * carga)) / TICKS;
    while (paso > 0 && a.camino.length) {
      const p = a.camino[0], dx = p.este - a.este, dy = p.sur - a.sur, d = Math.hypot(dx, dy);
      if (d > 1e-6) a.mira = Math.atan2(dx, dy);
      if (d <= paso) { a.este = p.este; a.sur = p.sur; a.camino.shift(); paso -= d; a.andado += d; }
      else { a.este += (dx / d) * paso; a.sur += (dy / d) * paso; a.andado += paso; paso = 0; }
    }
    if (!a.camino.length) { a.accion = nada(); this.decidir(a); }
  }

  // --- Ayudas ---
  /** Empieza a caminar hacia la meta. Falso si no hay cómo llegar; si ya está ahí, no se mueve. */
  private ir(a: Aldeano, meta: (celda: number) => boolean): boolean {
    const c = buscarCamino(this, this.celdaDe(a), meta); if (!c) return false;
    if (c.length) { a.camino = suavizar(this, a, c); a.accion = { tipo: 'caminar', falta: 0, total: 0 }; } else a.accion = nada();
    return true;
  }
  /** Va a un lugar libre junto al edificio. Si están todos ocupados, comparte. */
  private irA(a: Aldeano, e: Edificio): boolean {
    const ocupadas = new Set(this.gente.filter((x) => x !== a).map((x) => this.celdaDe(x.camino.length ? x.camino[x.camino.length - 1] : x)));
    const todos = this.puestos(e), libres = todos.filter((c) => !ocupadas.has(c));
    return (libres.length > 0 && this.ir(a, (c) => libres.includes(c))) || this.ir(a, (c) => todos.includes(c));
  }
  private irADejar(a: Aldeano) {
    const casa = this.edificios[0];
    if (!this.irA(a, casa)) { a.motivo = 'No puede llegar al acopio'; a.accion = { tipo: 'esperar', falta: 0, total: 0 }; return; }
    if ((a.accion as Accion).tipo !== 'caminar') { this.mirarEdificio(a, casa); this.empezar(a, 'dejar', datos.segundosDejar); }
  }
  private empezar(a: Aldeano, tipo: Accion['tipo'], segundos: number) { const t = Math.max(1, Math.round(segundos * TICKS)); a.accion = { tipo, falta: t, total: t }; }
  private mirar(a: Aldeano, este: number, sur: number) { a.mira = Math.atan2(este - a.este, sur - a.sur); }
  private mirarEdificio(a: Aldeano, e: Edificio) { this.mirar(a, e.este + e.ancho / 2, e.sur + e.alto / 2); }
  rapidez(a: Aldeano, habilidad: string): number { return 1 + ((datos.habilidad.rapidezMaxima - 1) * (a.habilidades[habilidad] ?? 0)) / datos.habilidad.maxima; }
  private aprender(a: Aldeano, h: string) { a.habilidades[h] = Math.min(datos.habilidad.maxima, a.habilidades[h] + datos.habilidad.porUnidad); }
  obraDe(a: Aldeano): Edificio | undefined { return a.trabajo?.startsWith('construir:') ? this.edificios.find((e) => `construir:${e.id}` === a.trabajo) : undefined; }
  falta(e: Edificio): Cantidades {
    const r: Cantidades = {}; for (const [m, n] of Object.entries(tipoEdificio(e.clave).costo)) if ((e.puesto[m] ?? 0) < n) r[m] = n - (e.puesto[m] ?? 0);
    return r;
  }
  private vecinas(c: number): number[] {
    const x = c % this.ancho, y = (c - x) / this.ancho, r: number[] = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && x + i >= 0 && y + j >= 0 && x + i < this.ancho && y + j < this.alto) r.push((y + j) * this.ancho + x + i);
    return r;
  }
  private alLado(a: number, b: number): boolean { return Math.abs((a % this.ancho) - (b % this.ancho)) <= 1 && Math.abs(Math.floor(a / this.ancho) - Math.floor(b / this.ancho)) <= 1 && a !== b; }
  /** Celdas desde donde se usa un edificio: el frente primero y después los costados. Por la cara trasera, nunca. */
  puestos(e: Edificio): number[] {
    const [fx, fy] = FRENTE[e.orientacion], r: number[] = [], lados: number[] = [];
    for (let y = -1; y <= e.alto; y++) for (let x = -1; x <= e.ancho; x++) {
      const bordeX = x < 0 ? -1 : x >= e.ancho ? 1 : 0, bordeY = y < 0 ? -1 : y >= e.alto ? 1 : 0;
      if ((bordeX && bordeY) || (!bordeX && !bordeY)) continue;
      const c = (e.sur + y) * this.ancho + e.este + x;
      if (bordeX === fx && bordeY === fy) r.push(c); else if (bordeX !== -fx || bordeY !== -fy) lados.push(c);
    }
    return [...r, ...lados];
  }
  private fundar(t: TipoEdificio): Edificio {
    const base = this.edificios[0], x0 = base ? base.este + t.corrimiento[0] : datosMapa.claro.este - 2, y0 = base ? base.sur + t.corrimiento[1] : datosMapa.claro.sur - 2;
    const gente = new Set(this.gente.map((a) => this.celdaDe(a)));
    // El lugar libre más cercano al previsto, con una celda de aire alrededor.
    for (let r = 0; r < 20; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      let sirve = true;
      for (let y = -1; y <= t.alto && sirve; y++) for (let x = -1; x <= t.ancho && sirve; x++) {
        const cx = x0 + i + x, cy = y0 + j + y, c = cy * this.ancho + cx, adentro = x >= 0 && y >= 0 && x < t.ancho && y < t.alto;
        sirve = cx > 0 && cy > 0 && cx < this.ancho - 1 && cy < this.alto - 1 && this.libre(c) && !(adentro && gente.has(c));
      }
      if (!sirve) continue;
      const e: Edificio = { id: this.edificios.length, clave: t.clave, este: x0 + i, sur: y0 + j, ancho: t.ancho, alto: t.alto, orientacion: t.orientacion as Orientacion, puesto: {}, avance: 0, terminado: false };
      for (let y = 0; y < t.alto; y++) for (let x = 0; x < t.ancho; x++) this.tapadas.add((e.sur + y) * this.ancho + e.este + x);
      // Quien iba caminando vuelve a pensar su camino.
      for (const a of this.gente) if (a.accion.tipo === 'caminar') { a.camino = []; a.accion = nada(); }
      this.edificios.push(e); this.cambios++;
      return e;
    }
    throw new Error(`No hay lugar para ${t.nombre}`);
  }
  /** Lo que está haciendo, en palabras. */
  describir(a: Aldeano): string {
    if (a.motivo) return a.motivo;
    const f = FAENAS.find((x) => x.clave === a.trabajo), obra = this.obraDe(a), t = a.accion.tipo;
    if (t === 'construir' || (obra && !a.lleva && !Object.keys(this.falta(obra)).length)) return `Construye: ${tipoEdificio(obra!.clave).nombre.toLowerCase()}`;
    if (t === 'tomar' || (obra && !a.lleva)) return 'Busca materiales';
    if (obra) return `Lleva ${a.lleva!.material} a la obra`;
    if (t === 'juntar') return f!.haciendo;
    if (a.lleva && t !== 'nada' && a.fuente === null) return `Lleva ${a.lleva.material} al acopio`;
    if (a.lleva && a.lleva.cantidad >= CARGA_MAXIMA) return `Lleva ${a.lleva.material} al acopio`;
    return f ? `Va a juntar ${f.material}` : 'Libre';
  }
}
