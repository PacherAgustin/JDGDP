import datos from '../datos/juego.json';
import { seno } from './azar';
import { alcanza, type Cantidades, construccion, costoDe, cuantos, type Fuente, FUEGO, FUENTES, JUNTABLES, type Juntable, material, meter, type Mochila, pesoDe, receta, sacar, type Talable, TALAR, COLOCAR, VIDA } from './cosas';
import { entreEstaciones, frioDe } from './frio';
import { claveDe, type Cosa, GENERADOR, Mundo, zonaDe } from './mundo';
import { enElMundo, etapaDe, FRENTE, gastado, gastaPieza, hastaObra, lugarDelante, medidas, motivo, type Obra, type Orientacion, paredesDe, terminada } from './obras';
import { diaDe, ESTACIONES, estacionDe, horaDe, TICKS, TICKS_DIA, TICKS_HORA } from './reloj';

/** La partida: un personaje en el mundo. Avanza de a ticks iguales y solo cambia por órdenes, así que con las mismas órdenes da siempre lo mismo. */
export const RUMBOS = 128;
export type Sexo = 'mujer' | 'hombre';
/** "paseo" es para las pruebas de moverse: ahí no hay hambre, sed, frío ni cansancio. */
export type Modo = 'normal' | 'permanente' | 'paseo';
/** Hacia dónde ir: 0 es el norte y sigue como un reloj, en RUMBOS partes. Sin rumbo, se queda quieto. */
export interface Mover { tipo: 'mover'; rumbo: number | null; paso: 1 | 2 | 3 }
/** Hacia dónde mirar, aunque camine para otro lado. Sin rumbo, mira hacia donde va. */
export interface Mirar { tipo: 'mirar'; rumbo: number | null }
/** Usar la herramienta que tiene en la mano hacia un lado, una y otra vez hasta que llegue sin rumbo. */
export interface Usar { tipo: 'usar'; rumbo: number | null }
/** Hacer lo que ofrece "opcion" en ese momento: juntar, tomar agua, dormir... */
export interface Mano { tipo: 'mano' }
/** Tener en la mano lo de un lugar de la mochila, o nada. */
export interface Elegir { tipo: 'elegir'; lugar: number | null }
export type Orden = Mover | Mirar | Usar | Mano | Elegir
  | { tipo: 'comer'; lugar: number } | { tipo: 'dejar'; lugar: number } | { tipo: 'cambiar'; de: number; a: number }
  | { tipo: 'fabricar'; clave: string } | { tipo: 'colocar'; clave: string; orientacion: Orientacion } | { tipo: 'desarmar'; obra: number }
  | { tipo: 'guardar'; obra: number; lugar: number } | { tipo: 'sacar'; obra: number; que: string } | { tipo: 'dormir' };

export interface Persona {
  sexo: Sexo; este: number; sur: number; /** Dónde estaba en el tick anterior, para dibujar el movimiento de corrido. */ antesEste: number; antesSur: number;
  ve: number; vs: number; /** Hacia dónde mira, en radianes: 0 es el sur y crece hacia el este. */ mira: number; antesMira: number; /** Metros caminados en total. */ andado: number; /** Si va nadando: ya no hace pie. */ nada: boolean;
}
/** Cómo está el cuerpo: todo de 0 (lo peor) a 100, menos lo mojado, que va de 0 a 1. */
export interface Cuerpo { salud: number; comida: number; agua: number; calor: number; energia: number; mojado: number; /** Cuánto lo envenenó el agua sucia. Al revés que los demás: 0 es bien. */ veneno: number }
export type Necesidad = 'comida' | 'agua' | 'calor' | 'energia';
/** De qué se puede morir. */
export type Causa = Necesidad | 'veneno';
export const CAUSAS: Causa[] = ['comida', 'agua', 'calor', 'energia', 'veneno'];
export const NECESIDADES: Necesidad[] = ['comida', 'agua', 'calor', 'energia'];
/** Lo que está haciendo con las manos. Todo lleva tiempo: "falta" y "total" van en ticks. */
export interface Accion {
  que: 'juntar' | 'agarrar' | 'beber' | 'comer' | 'fabricar' | 'construir' | 'lena' | 'golpe' | 'desarmar' | 'acostarse' | 'levantarse'; falta: number; total: number;
  /** Hacia dónde trabaja. */ este: number; sur: number; /** Material, receta, construcción o lista del mundo. */ cosa?: string; zona?: string; id?: number;
}
/** Lo que se puede hacer con la mano en este momento. */
export interface Opcion { que: 'juntar' | 'agarrar' | 'beber' | 'comer' | 'construir' | 'lena' | 'dormir' | 'abrir'; icono: string; este: number; sur: number; cosa?: string; zona?: string; id?: number; /** Material que hace falta para seguir. */ falta?: string }
/** Cosas en el suelo: lo que se dejó, lo que dio un árbol o lo que se llevaba al morir. */
export interface Bulto { id: number; este: number; sur: number; cosas: Cantidades; /** Desde cuándo está: lo de un árbol, recién cuando termina de caer. */ desde: number; muerte?: boolean }
/** Algo que pasó, para el resumen: tick, qué y con qué. */
export type Hecho = [tick: number, que: string, cual?: string];
/** Lo que le pasó a una cosa del mundo: cuándo, cuánto le queda (-1 si ya no está) y los golpes que lleva. */
export type Cambio = [tick: number, queda: number, golpes?: number];
export interface Foto {
  semilla: number; generador: number; modo: Modo; tick: number; inicio: { este: number; sur: number }; persona: Persona; pide: Mover; apunta: number | null; usa: number | null;
  cuerpo: Cuerpo; mochila: Mochila; mano: number | null; accion: Accion | null; duerme: { obra: number | null } | null; obras: Obra[]; bultos: Bulto[]; siguiente: number; seco: { este: number; sur: number };
  /** Lo que el juego tiene para decir, y desde cuándo. */ nota: { tick: number; que: string } | null; danos: Partial<Record<Causa, number>>; hechos: Hecho[]; cuenta: Cantidades; /** La última vez que murió. */ murio: { tick: number; causa: Causa } | null; /** Terminó la partida. */ fin: { tick: number; causa: Causa } | null;
  /** Lo que cambió en el mundo, por zona y número de celda. */ cambios: Record<string, Record<string, Cambio>>;
}

const P = datos.persona, A = datos.agua, DT = 1 / TICKS, V = VIDA, H = 1 / TICKS_HORA;
const VELOCIDAD = [0, P.despacio, P.caminar, P.correr];
const rumboAMira = (rumbo: number) => Math.PI - (rumbo / RUMBOS) * 2 * Math.PI;
const raiz = (x: number, y: number) => Math.sqrt(x * x + y * y);
const entre = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));
/** Redondeado: el arcotangente puede diferir en el último decimal entre navegadores. */
const angulo = (e: number, s: number) => Math.round(Math.atan2(e, s) * 1e6) / 1e6;
const segundos = (s: number) => Math.max(1, Math.round(s * TICKS));
const suma = (c: Cantidades, que: string, n: number) => { c[que] = (c[que] ?? 0) + n; };

export class Juego {
  tick = 0; inicio: { este: number; sur: number }; persona: Persona; pide: Mover = { tipo: 'mover', rumbo: null, paso: 2 }; /** Hacia dónde se le pidió mirar. */ apunta: number | null = null; /** Hacia dónde usa la herramienta. */ usa: number | null = null;
  cuerpo: Cuerpo = { salud: 100, comida: 80, agua: 75, calor: 100, energia: 100, mojado: 0, veneno: 0 }; mochila: Mochila = Array.from({ length: V.mochila }, () => null); mano: number | null = null; accion: Accion | null = null; duerme: { obra: number | null } | null = null;
  obras: Obra[] = []; bultos: Bulto[] = []; siguiente = 1; seco: { este: number; sur: number }; nota: { tick: number; que: string } | null = null; danos: Partial<Record<Causa, number>> = {}; hechos: Hecho[] = []; cuenta: Cantidades = {}; murio: { tick: number; causa: Causa } | null = null; fin: { tick: number; causa: Causa } | null = null;
  cambios: Record<string, Record<string, Cambio>> = {};
  readonly mundo: Mundo;
  /** Sube con cada cosa que cambia en el mundo o en lo construido. El dibujo lo mira para saber si tiene que rehacer algo. No se guarda. */ version = 0; /** Las zonas que cambiaron, con su versión. */ tocadas = new Map<string, number>();
  /** Órdenes desde que se abrió, con su tick, y cómo estaba todo antes de la primera: con eso se repite lo que pasó. */
  tramos: { foto: Foto; ordenes: { tick: number; orden: Orden }[] }[] = [];
  constructor(readonly semilla: number, sexo: Sexo, mundo?: Mundo, readonly modo: Modo = 'normal') {
    this.mundo = mundo ?? new Mundo(semilla); this.mundo.empezarDeNuevo(); this.inicio = this.mundo.inicio(); const { este, sur } = this.inicio; this.seco = { este, sur };
    this.persona = { sexo, este, sur, antesEste: este, antesSur: sur, ve: 0, vs: 0, mira: 0.785, antesMira: 0.785, andado: 0, nada: false };
  }
  get hora(): number { return horaDe(this.tick); }
  /** Lo que tiene en la mano. */
  get enMano(): string | null { return this.mano === null ? null : this.mochila[this.mano]?.que ?? null; }
  /** Qué clase de herramienta tiene en la mano, si es una. */
  get herramienta(): string | null { const q = this.enMano; return q ? material(q).herramienta ?? null : null; }
  /** Va dormido: el tiempo puede pasar más rápido. */
  get dormido(): boolean { return !!this.duerme && !this.accion; }

  ordenar(orden: Orden) {
    if (this.fin) return; const t = this.tramos[this.tramos.length - 1];
    // Se guardan pocas: las de los últimos minutos. Cada tramo empieza con una foto, así se puede tirar el más viejo.
    if (!t || t.ordenes.length >= 800) { this.tramos.push({ foto: this.foto(), ordenes: [{ tick: this.tick, orden }] }); if (this.tramos.length > 2) this.tramos.shift(); } else t.ordenes.push({ tick: this.tick, orden });
    const o = orden, m = this.mochila;
    if (o.tipo === 'mirar') { this.apunta = o.rumbo; return; }
    if (o.tipo === 'usar') { this.usa = o.rumbo; if (!this.accion || this.accion.que === 'golpe') this.apunta = o.rumbo; return; }
    if (o.tipo === 'mover') { this.pide = { ...o }; if (o.rumbo !== null && this.dormido) this.despertar(); return; }
    if (o.tipo === 'elegir') { this.mano = o.lugar !== null && m[o.lugar] ? o.lugar : null; return; }
    if (o.tipo === 'cambiar') { if (o.de < 0 || o.a < 0 || o.de >= m.length || o.a >= m.length) return; const a = m[o.de], b = m[o.a]; if (a && b && a !== b && a.que === b.que) { m[o.de] = null; const sobra = meter(m, a.que, a.n); if (sobra) m[o.de] = { que: a.que, n: sobra }; } else { m[o.de] = b; m[o.a] = a; if (this.mano === o.de) this.mano = o.a; else if (this.mano === o.a) this.mano = o.de; } return; }
    if (this.duerme) { if (o.tipo === 'mano' && this.dormido) this.despertar(); return; }
    // Con algo a medio hacer no se empieza otra cosa, pero dejar el hacha para juntar algo es enseguida.
    if (this.accion && this.accion.que !== 'golpe') return;
    if (o.tipo === 'mano') { const q = this.opcion(); if (q) this.hacer(q); }
    else if (o.tipo === 'comer') { const p = m[o.lugar]; if (p) this.comer(p.que); }
    else if (o.tipo === 'dejar') { const p = m[o.lugar]; if (p) { m[o.lugar] = null; if (this.mano === o.lugar) this.mano = null; this.tirar({ [p.que]: p.n }); } }
    else if (o.tipo === 'fabricar') { const r = receta(o.clave); if (alcanza(m, r.costo)) this.empezar('fabricar', segundos(r.segundos), this.delante(0.6), { cosa: r.clave }); }
    else if (o.tipo === 'colocar') this.colocar(o.clave, o.orientacion);
    else if (o.tipo === 'desarmar') { const x = this.obra(o.obra); if (x && this.cerca(x)) this.empezar('desarmar', segundos(3), x, { id: x.id }); }
    else if (o.tipo === 'guardar') { const x = this.obra(o.obra), p = m[o.lugar]; if (!x || !p || !this.cerca(x)) return; const cabe = this.cabeEn(x), n = Math.min(cabe, p.n); if (!n) return this.avisar('acopio lleno'); suma((x.guarda ??= {}), p.que, n); p.n -= n; if (!p.n) { m[o.lugar] = null; if (this.mano === o.lugar) this.mano = null; } this.cambio(); }
    else if (o.tipo === 'sacar') { const x = this.obra(o.obra), n = x?.guarda?.[o.que] ?? 0; if (!x || !n || !this.cerca(x)) return; const pide = Math.min(n, material(o.que).tope), sobra = meter(m, o.que, pide); if (sobra === pide) return this.avisar('mochila llena'); if (n - pide + sobra) x.guarda![o.que] = n - pide + sobra; else delete x.guarda![o.que]; this.cambio(); }
    else if (o.tipo === 'dormir') this.acostarse(null);
  }

  avanzar() {
    if (this.fin) return;
    const p = this.persona, o = this.pide, c = this.cuerpo; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira;
    this.trabajar(); const a = this.accion, quieto = !!this.duerme || (!!a && a.que !== 'golpe' && a.que !== 'comer'), rumbo = quieto ? null : o.rumbo;
    // El agua frena de a poco, más cuanto más hondo. Cuando ya no hace pie, nada; y vuelve a caminar un poco antes, para no ir y venir en el borde.
    const hondo = -this.mundo.altura(p.este, p.sur), hundido = Math.max(0, Math.min(1, hondo / A.hondo)); if (hondo > A.nada) p.nada = true; else if (hondo < A.hacePie) p.nada = false; if (hondo < 0.1) { this.seco.este = p.este; this.seco.sur = p.sur; }
    let qe = 0, qs = 0; const paso = o.paso === 3 && c.energia < V.energia.sinCorrer ? 2 : o.paso, corre = rumbo !== null && paso === 3;
    if (rumbo !== null) { const g = (rumbo / RUMBOS) * 2 * Math.PI; let v = p.nada ? A.nado[paso - 1] : VELOCIDAD[paso] * (1 - (1 - A.lento) * hundido); v *= this.empuje() * (a?.que === 'golpe' ? 0.35 : a ? 0.6 : 1) * (1 - (1 - P.enMaleza) * (p.nada ? 0 : this.mundo.maleza(p.este, p.sur))); if (!p.nada && this.mundo.sobreTronco(p.este, p.sur)) v *= P.sobreTronco; if (this.apunta !== null) { const c = seno(((rumbo - this.apunta) / RUMBOS) * 2 * Math.PI + Math.PI / 2); v *= P.deCostado + (c > 0 ? 1 - P.deCostado : P.deCostado - P.deEspaldas) * c; } qe = seno(g) * v; qs = -seno(g + Math.PI / 2) * v; }
    const de = qe - p.ve, ds = qs - p.vs, falta = raiz(de, ds), puede = (p.nada ? (rumbo === null ? A.desliza : A.brazada) : (rumbo === null ? P.frena : P.arranca) * (1 - 0.8 * hundido)) * DT, k = falta > puede ? puede / falta : 1;
    p.ve += de * k; p.vs += ds * k; const rapidez = raiz(p.ve, p.vs);
    if (rapidez > 1e-4) this.mover(p.ve * DT, p.vs * DT); else p.ve = p.vs = 0;
    const fe = p.este - p.antesEste, fs = p.sur - p.antesSur, anduvo = raiz(fe, fs), va = raiz(p.ve, p.vs); p.andado += anduvo;
    // Mira hacia donde trabaja o hacia donde se le pide. Si no, hacia donde quiere ir, sin esperar a frenar; al rodear algo, hacia donde de verdad va.
    let hacia: number | null = this.apunta !== null ? rumboAMira(this.apunta) : null;
    if (quieto) { hacia = null; const cama = this.obra(this.duerme?.obra ?? undefined); if (cama) { const [x, y] = FRENTE[cama.orientacion]; hacia = angulo(x, y); } else if (a && !this.duerme) { const x = a.este - p.este, y = a.sur - p.sur; if (raiz(x, y) > 0.05) hacia = angulo(x, y); } }
    else if (hacia === null && rumbo !== null) hacia = anduvo > 0.3 * rapidez * DT && fe * p.ve + fs * p.vs < 0.92 * anduvo * va ? angulo(fe, fs) : rumboAMira(rumbo);
    if (hacia !== null) { let d = hacia - p.mira; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; const tope = (p.nada ? A.gira : P.gira) * (quieto ? 0.4 : 1) * DT; p.mira += Math.max(-tope, Math.min(tope, d * (quieto ? 0.3 : 0.6))); }
    if (this.modo !== 'paseo') this.vivir(hondo, corre && anduvo > 0.02);
    this.tick++; if (this.tick % 30 === 0) this.arder(); if (this.tick % 300 === 0) this.mundo.olvidar(p.este, p.sur, 220);
  }

  // --- El cuerpo ---
  /** Qué parte de su velocidad le queda por el peso y por cómo está. */
  empuje(): number {
    const c = this.cuerpo, w = V.peso, f = V.freno, peor = Math.min(c.comida, c.agua, c.calor); let v = 1 - (1 - w.minimo) * entre(0, (pesoDe(this.mochila) - w.libre) / (w.pleno - w.libre), 1);
    if (peor < f.desde) v *= f.minimo + ((1 - f.minimo) * peor) / f.desde; if (c.energia < V.energia.sinCorrer) v *= f.sinEnergia; return v;
  }
  /** Cuánto calor le llega de un fuego, de 0 a 1. */
  alFuego(e: number, s: number, bajoTecho = !!this.techo(e, s)): number { let k = 0; for (const o of this.obras) if (o.lena && terminada(o)) { const d = raiz(o.este - e, o.sur - s); if (d < FUEGO.alcance) k = Math.max(k, 1 - (0.4 * d) / FUEGO.alcance); else if (bajoTecho && d < FUEGO.alcanceTecho) k = Math.max(k, 0.5); } return k; }
  /** El refugio en el que está, si está en uno. */
  techo(e: number, s: number): Obra | undefined { return this.obras.find((o) => construccion(o.clave).techo && terminada(o) && hastaObra(o, e, s) <= 0); }
  /** Cuánto calor pierde (o gana, si es negativo) por hora ahí. */
  pierdeCalor(e: number, s: number): number { const t = this.techo(e, s); return frioDe(this.tick) * (t ? construccion(t.clave).pasa ?? 1 : 1) + this.cuerpo.mojado * V.calor.mojado - FUEGO.calienta * this.alFuego(e, s, !!t); }
  private vivir(hondo: number, corre: boolean) {
    const c = this.cuerpo, p = this.persona, d = this.dormido, M = V.mojado, baja = (que: 'comida' | 'agua' | 'calor' | 'energia', n: number) => { c[que] = entre(0, c[que] - n * H, 100); };
    baja('comida', V.comida.porHora * (d ? V.comida.durmiendo : 1)); baja('agua', d ? V.agua.porHora * V.agua.durmiendo : V.agua.porHora + (corre ? V.agua.corriendo : 0));
    const fuego = this.alFuego(p.este, p.sur), moja = p.nada ? 1 : hondo > M.hondo ? 0.6 : hondo > 0.05 ? M.botas : 0;
    if (moja > c.mojado) c.mojado = Math.min(moja, c.mojado + M.nadando * H); else if (!moja) c.mojado = Math.max(0, c.mojado - (fuego ? M.secaAlFuego * fuego : M.seca) * H);
    const frio = this.pierdeCalor(p.este, p.sur); baja('calor', frio > 0 ? frio : frio - V.calor.propio);
    if (d) baja('energia', -(this.duerme!.obra === null ? V.energia.enElSuelo : construccion(this.obra(this.duerme!.obra)!.clave).descanso ?? V.energia.enElSuelo));
    else baja('energia', fuego && !this.accion && this.pide.rumbo === null ? -V.energia.quietoAlFuego : V.energia.porHora + (corre ? V.energia.corriendo : 0));
    // En cero, cada cosa saca salud. Si todo anda más o menos bien, la salud vuelve sola.
    let dano = 0; for (const q of NECESIDADES) if (c[q] <= 0) { const n = V[q].dano * H; dano += n; this.danos[q] = (this.danos[q] ?? 0) + n; if (!this.hechos.some((h) => h[1] === 'cero' && h[2] === q && this.tick - h[0] < TICKS_DIA)) this.anotar('cero', q); }
    const N = V.veneno; c.veneno = Math.max(0, c.veneno - N.baja * H); if (c.veneno > N.desde) { const n = (N.dano * (c.veneno - N.desde) * H) / (100 - N.desde); dano += n; this.danos.veneno = (this.danos.veneno ?? 0) + n; if (!this.hechos.some((h) => h[1] === 'cero' && h[2] === 'veneno' && this.tick - h[0] < TICKS_DIA)) this.anotar('cero', 'veneno'); }
    if (dano) c.salud -= dano; else if (c.salud < 100 && Math.min(c.comida, c.agua, c.calor) >= V.salud.vuelveDesde) { c.salud = Math.min(100, c.salud + V.salud.vuelve * (d ? 1.6 : 1) * H); if (c.salud > 95) this.danos = {}; }
    if (d) { const e = ESTACIONES[estacionDe(this.tick)], h = this.hora, dia = h >= e.amanece && h < e.anochece; if ((c.energia >= 100 && dia) || c.salud < 25) this.despertar(); else for (const q of ['comida', 'agua', 'calor'] as const) if (c[q] < V.grave && c[q] > V.grave - 0.01 && (q !== 'calor' || frio > 0)) { this.avisar(`despierta ${q}`); this.despertar(); break; } }
    if (c.salud <= 0) this.morir();
  }
  private morir() {
    const causa = CAUSAS.reduce((a, b) => ((this.danos[b] ?? 0) > (this.danos[a] ?? 0) ? b : a)), p = this.persona; this.anotar('muerte', causa); this.accion = null; this.duerme = null; this.usa = this.apunta = null; this.pide = { tipo: 'mover', rumbo: null, paso: 2 }; suma(this.cuenta, 'muertes', 1); this.cuerpo.salud = 0;
    if (this.modo === 'permanente') { this.fin = { tick: this.tick, causa }; return; }
    // Lo que llevaba queda donde cayó, en tierra firme. Despierta en su último refugio o donde empezó.
    const cosas: Cantidades = {}; for (const x of this.mochila) if (x) suma(cosas, x.que, x.n); if (Object.keys(cosas).length) { for (const b of this.bultos) b.muerte = false; this.bultos.push({ id: this.siguiente++, ...this.seco, cosas, desde: this.tick, muerte: true }); this.cambio(); }
    this.mochila = this.mochila.map(() => null); this.mano = null; this.murio = { tick: this.tick, causa }; this.danos = {}; this.cuerpo = { ...V.alMorir, mojado: 0 };
    const casa = [...this.obras].reverse().find((o) => construccion(o.clave).techo && terminada(o)), a = casa ? this.puerta(casa) : this.lugarLibre(this.inicio.este, this.inicio.sur); Object.assign(p, { ...a, antesEste: a.este, antesSur: a.sur, ve: 0, vs: 0, nada: false }); this.seco = { ...a }; this.empezar('levantarse', segundos(1.6), a);
  }
  private puerta(o: Obra) { const t = construccion(o.clave), [e, s] = enElMundo(o, 0, t.alto / 2 + 0.6); return this.lugarLibre(e, s); }
  private lugarLibre(e: number, s: number) { for (let i = 0; i < 200; i++) { const g = i * 2.4, r = 0.25 * Math.sqrt(i), x = e + seno(g) * r, y = s + seno(g + Math.PI / 2) * r; if (this.libre(x, y) && this.mundo.altura(x, y) > 0) return { este: x, sur: y }; } return { este: e, sur: s }; }

  // --- Lo que hace con las manos ---
  private empezar(que: Accion['que'], ticks: number, a: { este: number; sur: number }, mas: Partial<Accion> = {}) { this.accion = { que, falta: ticks, total: ticks, este: a.este, sur: a.sur, ...mas }; }
  private delante(d: number) { const { este, sur, mira } = this.persona; return { este: este + seno(mira) * d, sur: sur + seno(mira + Math.PI / 2) * d }; }
  avisar(que: string) { this.nota = { tick: this.tick, que }; }
  private anotar(que: string, cual?: string) { this.hechos.push(cual === undefined ? [this.tick, que] : [this.tick, que, cual]); if (this.hechos.length > 60) this.hechos.splice(20, 1); }
  private primera(que: string, cual: string) { if (!this.hechos.some((h) => h[1] === que && h[2] === cual)) this.anotar(que, cual); }
  private cambio(zona?: string) { this.version++; if (zona) this.tocadas.set(zona, this.version); }
  obra(id: number | undefined): Obra | undefined { return this.obras.find((o) => o.id === id); }
  cerca(o: Obra): boolean { return hastaObra(o, this.persona.este, this.persona.sur) < V.alcance; }
  cabeEn(o: Obra): number { return Math.max(0, (construccion(o.clave).capacidad ?? 0) - Object.values(o.guarda ?? {}).reduce((a, b) => a + b, 0)); }

  /** Cuánto se le puede sacar a una cosa del mundo ahora. -1 si ya no está. */
  quedan(lista: Juntable, zona: string, c: Cosa): number {
    const f: Fuente = FUENTES[lista], x = this.cambios[zona]?.[c.id]; if (x && x[1] < 0) return -1; if (f.hastaEscala && c.escala >= f.hastaEscala) return 0;
    const llena = this.llena(lista, c);
    return !x || (f.repone && this.tick - x[0] >= f.repone * TICKS_DIA) ? llena : Math.min(x[1], llena);
  }
  /** Cuánto da cuando está entera, en esta época. */
  llena(lista: Juntable, c: Cosa): number { const f: Fuente = FUENTES[lista]; return Math.round((f.unidades + Math.floor(Math.max(0, c.escala - (f.desde ?? 0)) * (f.porEscala ?? 0))) * (f.estaciones ? entreEstaciones(this.tick, (e) => f.estaciones![e]) : 1)); }
  private anotarCambio(zona: string, id: number, c: Cambio) { (this.cambios[zona] ??= {})[id] = c; if (c[1] < 0) this.mundo.quitar(zona, id); this.cambio(zona); }
  private zonasCerca(e: number, s: number, r: number, hacer: (clave: string, z: ReturnType<Mundo['zona']>) => void) { for (let zy = zonaDe(s - r); zy <= zonaDe(s + r); zy++) for (let zx = zonaDe(e - r); zx <= zonaDe(e + r); zx++) hacer(claveDe(zx, zy), this.mundo.zona(zx, zy)); }
  /** Lo que se puede hacer acá con la mano: lo más cercano, y mejor si está adelante. */
  opcion(): Opcion | null {
    const p = this.persona, c = this.cuerpo; if (p.nada || this.duerme || this.fin) return null; const fe = seno(p.mira), fs = seno(p.mira + Math.PI / 2); let mejor: Opcion | null = null, nota = 1e9;
    const ver = (d: number, o: Opcion) => { const x = o.este - p.este, y = o.sur - p.sur, l = raiz(x, y), n = d - (l > 0.05 ? (0.55 * (x * fe + y * fs)) / l : 0.55); if (n < nota) { nota = n; mejor = o; } };
    const tope = V.alcance;
    this.zonasCerca(p.este, p.sur, tope + 0.8, (zona, z) => {
      for (const l of JUNTABLES) for (const x of z[l]) { const d = raiz(x.este - p.este, x.sur - p.sur) - (l === 'arbustos' ? 0.6 * x.escala : 0); if (d < tope && this.quedan(l, zona, x) > 0) ver(Math.max(0, d), { que: 'juntar', icono: l === 'arbustos' ? 'bayas' : 'mano', este: x.este, sur: x.sur, cosa: l, zona, id: x.id }); }
    });
    for (const b of this.bultos) { const d = raiz(b.este - p.este, b.sur - p.sur); if (d < tope + 0.2 && b.desde <= this.tick) ver(d - 0.3, { que: 'agarrar', icono: 'mano', este: b.este, sur: b.sur, id: b.id }); }
    for (const o of this.obras) {
      const d = hastaObra(o, p.este, p.sur); if (d >= tope) continue; const t = construccion(o.clave), a = { este: o.este, sur: o.sur, id: o.id };
      if (!terminada(o)) { const m = gastaPieza(t, o.hechas); const hay = !m || cuantos(this.mochila, m) > 0; ver(hay ? d - 0.4 : d + 1.5, { que: 'construir', icono: 'martillo', ...(hay ? {} : { falta: m! }), ...a }); }
      else if (t.fuego) { const m = this.conQueArde(); if (m && (o.lena ?? 0) <= FUEGO.lenaMaxima - material(m).lena!) ver(d + 0.2, { que: 'lena', icono: 'lena', cosa: m, ...a }); }
      else if (t.capacidad) ver(d, { que: 'abrir', icono: 'acopio', ...a });
      else if (t.techo && this.conSueno()) ver(d, { que: 'dormir', icono: 'dormir', ...a });
    }
    if (c.agua < 96) for (let i = 0; i < 8; i++) { const g = p.mira + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.785, e = p.este + seno(g) * 0.9, s = p.sur + seno(g + Math.PI / 2) * 0.9; if (this.mundo.altura(e, s) < -0.03) { ver(c.agua < V.aviso ? 0.3 : 0.9, { que: 'beber', icono: this.mundo.aguaLimpia(e, s) ? 'beber' : 'turbia', este: e, sur: s }); break; } }
    if (!mejor) { const q = this.enMano; if (q && material(q).alimento && c.comida < 97) return { que: 'comer', icono: 'comer', este: p.este, sur: p.sur, cosa: q }; }
    return mejor;
  }
  private conSueno() { const e = ESTACIONES[estacionDe(this.tick)], h = this.hora; return this.cuerpo.energia < V.energia.despierto || h < e.amanece || h > e.anochece - 1; }
  /** Con qué alimentaría el fuego: lo de la mano primero. */
  private conQueArde(): string | null { const q = this.enMano; if (q && material(q).lena) return q; return this.mochila.find((x) => x && material(x.que).lena)?.que ?? null; }
  private hacer(o: Opcion) {
    const a = { este: o.este, sur: o.sur };
    if (o.que === 'juntar') { const f = FUENTES[o.cosa as Juntable]; if (!this.entra(f.da)) return this.avisar('mochila llena'); this.empezar('juntar', segundos(f.segundos), a, { cosa: o.cosa, zona: o.zona, id: o.id }); }
    else if (o.que === 'agarrar') { const b = this.bultos.find((x) => x.id === o.id)!; if (!Object.keys(b.cosas).some((q) => this.entra(q))) return this.avisar('mochila llena'); this.empezar('agarrar', segundos(0.8), a, { id: o.id }); }
    else if (o.que === 'beber') this.empezar('beber', segundos(V.agua.segundosTrago), a);
    else if (o.que === 'comer') this.comer(o.cosa!);
    else if (o.que === 'lena') this.empezar('lena', segundos(0.7), a, { id: o.id, cosa: o.cosa });
    else if (o.que === 'construir') this.ponerPieza(this.obra(o.id)!);
    else if (o.que === 'dormir') this.acostarse(this.obra(o.id)!);
  }
  private entra(que: string): boolean { const { tope } = material(que); return this.mochila.some((x) => !x || (x.que === que && x.n < tope)); }
  private comer(que: string) { if (!material(que).alimento || !cuantos(this.mochila, que)) return; if (this.cuerpo.comida >= 98) return this.avisar('sin hambre'); this.empezar('comer', segundos(V.comer), this.delante(0.5), { cosa: que }); }
  private acostarse(o: Obra | null) { if (this.persona.nada || this.mundo.altura(this.persona.este, this.persona.sur) < 0.05) return; if (!this.conSueno()) return this.avisar('sin sueño'); this.duerme = { obra: o?.id ?? null }; this.empezar('acostarse', segundos(1.6), o ?? this.persona); }
  private despertar() { const o = this.obra(this.duerme?.obra ?? undefined); this.empezar('levantarse', segundos(1.2), o ? this.puerta(o) : this.persona); }
  /** Deja cosas en el suelo, al lado. */
  private tirar(cosas: Cantidades, a = this.delante(0.55), desde = this.tick) {
    const lugar = this.mundo.altura(a.este, a.sur) > 0.02 ? a : this.seco; let b = this.bultos.find((x) => !x.muerte && x.desde <= this.tick && raiz(x.este - lugar.este, x.sur - lugar.sur) < 0.9); if (!b) this.bultos.push((b = { id: this.siguiente++, este: lugar.este, sur: lugar.sur, cosas: {}, desde }));
    for (const [q, n] of Object.entries(cosas)) if (n > 0) suma(b.cosas, q, n); this.cambio();
  }
  /** Avanza lo que está haciendo y, si termina una parte, sigue con la próxima. Con el joystick en movimiento, termina la parte corta y se va; lo largo lo deja. */
  private trabajar() {
    const p = this.persona, a = this.accion;
    if (!a) { if (this.usa !== null && this.herramienta && !p.nada && !this.duerme) { this.apunta = this.usa; this.empezar('golpe', segundos(V.hacha.segundos), this.delante(0.8)); } return; }
    const seVa = this.pide.rumbo !== null; if (seVa && a.total > TICKS * 1.4 && a.total - a.falta > 8 && a.que !== 'golpe' && a.que !== 'levantarse' && a.que !== 'comer') { this.accion = null; this.duerme = null; return; }
    if (a.que === 'acostarse' || a.que === 'levantarse') { const k = 1 / a.falta; p.este += (a.este - p.este) * k; p.sur += (a.sur - p.sur) * k; }
    a.falta--; if (a.que === 'golpe') { if (a.falta === Math.round(a.total * (1 - V.hacha.pega))) this.pegar(); if (a.falta <= 0) { this.accion = null; if (this.usa === null) this.apunta = null; } return; }
    if (a.falta > 0) return; this.accion = null; const m = this.mochila, c = this.cuerpo;
    if (a.que === 'juntar') {
      const l = a.cosa as Juntable, f: Fuente = FUENTES[l], [zx, zy] = a.zona!.split(',').map(Number), x = this.mundo.zona(zx, zy)[l].find((q) => q.id === a.id); if (!x) return; const n = this.quedan(l, a.zona!, x); if (n <= 0) return;
      if (meter(m, f.da, 1)) return this.avisar('mochila llena'); suma(this.cuenta, f.da, 1); this.primera('junta', f.da); const g = this.cambios[a.zona!]?.[a.id!]?.[2];
      this.anotarCambio(a.zona!, a.id!, n === 1 && !f.repone ? [this.tick, -1] : g ? [this.tick, n - 1, g] : [this.tick, n - 1]);
      if (n > 1 && !seVa) { if (this.entra(f.da)) this.empezar('juntar', a.total, a, { cosa: l, zona: a.zona, id: a.id }); else this.avisar('mochila llena'); }
    } else if (a.que === 'agarrar') {
      const b = this.bultos.find((x) => x.id === a.id); if (!b) return; let sobra = false; for (const [q, n] of Object.entries(b.cosas)) { const s = meter(m, q, n); if (s) { b.cosas[q] = s; sobra = true; } else delete b.cosas[q]; }
      if (sobra) this.avisar('mochila llena'); else this.bultos.splice(this.bultos.indexOf(b), 1); this.cambio();
    } else if (a.que === 'beber') { c.agua = Math.min(100, c.agua + V.agua.trago); if (!this.mundo.aguaLimpia(a.este, a.sur)) c.veneno = Math.min(100, c.veneno + V.veneno.trago); if (c.agua < 99 && !seVa) this.empezar('beber', a.total, a); }
    else if (a.que === 'comer') { const x = material(a.cosa!); if (!sacar(m, x.clave, 1)) return; c.comida = Math.min(100, c.comida + (x.alimento ?? 0)); c.agua = Math.min(100, c.agua + (x.bebida ?? 0)); suma(this.cuenta, 'comidas', 1); this.soltarSiVacio(); }
    else if (a.que === 'fabricar') { const r = receta(a.cosa!); if (!alcanza(m, r.costo)) return; for (const [q, n] of Object.entries(r.costo)) sacar(m, q, n); for (const [q, n] of Object.entries(r.da)) { const s = meter(m, q, n); if (s) this.tirar({ [q]: s }); const i = m.findIndex((x) => x?.que === q); if (material(q).herramienta && i >= 0) this.mano = i; } this.primera('fabrica', r.clave); this.soltarSiVacio(); }
    else if (a.que === 'lena') { const o = this.obra(a.id), x = material(a.cosa!); if (!o || !sacar(m, x.clave, 1)) return; o.lena = Math.min(FUEGO.lenaMaxima, (o.lena ?? 0) + x.lena!); this.soltarSiVacio(); this.cambio(); }
    else if (a.que === 'construir') this.piezaPuesta(this.obra(a.id), seVa);
    else if (a.que === 'desarmar') { const o = this.obra(a.id); if (!o) return; const cosas: Cantidades = {}; for (const [q, n] of Object.entries(gastado(o))) suma(cosas, q, Math.floor(n * COLOCAR.devuelve)); for (const [q, n] of Object.entries(o.guarda ?? {})) suma(cosas, q, n); this.obras.splice(this.obras.indexOf(o), 1); this.mundo.construido(paredesDe(this.obras)); this.cambio(); if (Object.values(cosas).some((n) => n > 0)) this.tirar(cosas, { este: o.este, sur: o.sur }); }
    else if (a.que === 'levantarse') this.duerme = null;
    else if (a.que === 'acostarse') { suma(this.cuenta, 'suenos', 1); if (this.modo === 'paseo') this.duerme = null; }
  }
  private soltarSiVacio() { if (this.mano !== null && !this.mochila[this.mano]) this.mano = null; }
  /** Un hachazo: le pega a lo que quede más cerca adelante. */
  private pegar() {
    const p = this.persona, K = V.hacha, fe = seno(p.mira), fs = seno(p.mira + Math.PI / 2); let mejor: { l: Talable; x: Cosa; zona: string; d: number } | null = null; this.cuerpo.energia = Math.max(0, this.cuerpo.energia - V.energia.golpe);
    this.zonasCerca(p.este, p.sur, K.alcance + 1.5, (zona, z) => { for (const l of ['arboles', 'arbustos'] as const) for (const x of z[l]) { const e = x.este - p.este, s = x.sur - p.sur, c = raiz(e, s), d = c - x.radio; if (d > K.alcance || (this.cambios[zona]?.[x.id]?.[1] ?? 0) < 0 || (c > 0.05 && (e * fe + s * fs) / c < seno(Math.PI / 2 + K.abre))) continue; if (!mejor || d < mejor.d) mejor = { l, x, zona, d }; } });
    if (!mejor) return; const { l, x, zona } = mejor as { l: Talable; x: Cosa; zona: string }, t = TALAR[l], antes = this.cambios[zona]?.[x.id], golpes = (antes?.[2] ?? 0) + 1;
    if (golpes < t.golpes + Math.floor(t.golpesPorEscala * x.escala)) { this.anotarCambio(zona, x.id, [antes?.[0] ?? this.tick - 100 * TICKS_DIA, antes?.[1] ?? 0, golpes]); return; }
    // Cae para el lado contrario a quien lo cortó, y lo que da queda en el suelo.
    const c = raiz(x.este - p.este, x.sur - p.sur) || 1, da: Cantidades = {}; for (const [q, n] of Object.entries(t.da)) suma(da, q, n + Math.floor((t.porEscala[q] ?? 0) * x.escala)); this.anotarCambio(zona, x.id, [this.tick, -1]); suma(this.cuenta, l, 1); this.primera('tala', l);
    const largo = l === 'arboles' ? 1.1 : 0; this.tirar(da, { este: x.este + ((x.este - p.este) / c) * largo, sur: x.sur + ((x.sur - p.sur) / c) * largo }, this.tick + (l === 'arboles' ? segundos(2.4) : 0));
  }

  // --- Construir ---
  /** Dónde quedaría esa construcción si se colocara ahora, y por qué no se puede, si no se puede. */
  probarLugar(clave: string, orientacion: Orientacion): { este: number; sur: number; motivo: string | null } { const p = this.persona, l = lugarDelante(clave, orientacion, p.este, p.sur, p.mira); return { ...l, motivo: motivo(this.mundo, this.obras, clave, orientacion, l.este, l.sur, p) }; }
  private colocar(clave: string, orientacion: Orientacion) {
    const t = construccion(clave), l = this.probarLugar(clave, orientacion); if (l.motivo) return this.avisar(l.motivo); if (!Object.keys(costoDe(t)).some((q) => cuantos(this.mochila, q))) return this.avisar('faltan materiales');
    const o: Obra = { id: this.siguiente++, clave, este: l.este, sur: l.sur, orientacion, hechas: 0 }, m = medidas(t, orientacion); this.obras.push(o);
    // Lo suelto que había en el piso queda debajo.
    this.zonasCerca(l.este, l.sur, 3, (zona, z) => { for (const q of ['ramas', 'piedras', 'juncos'] as const) for (const x of z[q]) if (x.radio === 0 || x.escala < 0.8) if (Math.abs(x.este - l.este) < m.ancho / 2 + 0.15 && Math.abs(x.sur - l.sur) < m.alto / 2 + 0.15) this.anotarCambio(zona, x.id, [this.tick, -1]); });
    this.cambio(); this.ponerPieza(o);
  }
  private ponerPieza(o: Obra) {
    const t = construccion(o.clave), q = gastaPieza(t, o.hechas); if (q && !cuantos(this.mochila, q)) return this.avisar('faltan materiales');
    const e = t.etapas[etapaDe(t, o.hechas).etapa]; this.empezar('construir', segundos(e.segundos), o, { id: o.id, cosa: e.gesto });
  }
  private piezaPuesta(o: Obra | undefined, seVa: boolean) {
    if (!o) return; const t = construccion(o.clave), q = gastaPieza(t, o.hechas); if (q && !sacar(this.mochila, q, 1)) return this.avisar('faltan materiales'); this.soltarSiVacio(); o.hechas++; this.cambio();
    if (o.hechas > 1 || t.etapas.length === 1) { this.mundo.construido(paredesDe(this.obras)); this.salirDeAdentro(); }
    if (!terminada(o)) { if (!seVa) this.ponerPieza(o); return; }
    if (t.alTerminar?.lena) o.lena = t.alTerminar.lena; suma(this.cuenta, 'construye', 1); this.primera('construye', t.clave);
  }
  /** Si lo que se acaba de levantar lo toca, da un paso al costado. */
  private salirDeAdentro() { const p = this.persona; if (this.libre(p.este, p.sur)) return; const q = this.empujar(p.este, p.sur), a = this.libre(q.e, q.s) ? { este: q.e, sur: q.s } : this.lugarLibre(p.este, p.sur); p.este = a.este; p.sur = a.sur; }
  /** El fuego gasta leña de corrido, haya o no alguien cerca, y más con frío. */
  private arder() { let cambia = false; for (const o of this.obras) if (o.lena) { const antes = Math.ceil(o.lena); o.lena = Math.max(0, o.lena - 30 * H * (FUEGO.gastoMinimo + (FUEGO.gastoPleno - FUEGO.gastoMinimo) * Math.min(1, frioDe(this.tick) / FUEGO.frioPleno))); if (Math.ceil(o.lena) !== antes) cambia = true; } if (cambia) this.cambio(); }
  get dias(): number { return diaDe(this.tick) + 1; }

  /** Si se puede estar parado ahí: afuera de todo lo duro. En el agua sí: se camina o se nada. */
  libre(e: number, s: number): boolean { return !this.mundo.cercaDeAlgo(e, s, P.radio - 0.004); }
  /** Corre un punto hasta que no toque nada duro. Devuelve hacia dónde lo empujaron, si lo empujaron. */
  private empujar(e: number, s: number): { e: number; s: number; ne: number; ns: number } {
    const r = { e, s, ne: 0, ns: 0 }, cerca: number[] = []; this.mundo.duros(e, s, P.radio + 0.5, (x, y, radio) => cerca.push(x, y, radio));
    for (let v = 0; v < 5; v++) {
      let toco = false;
      for (let i = 0; i < cerca.length; i += 3) { const x = r.e - cerca[i], y = r.s - cerca[i + 1], d = raiz(x, y), m = cerca[i + 2] + P.radio; if (d >= m || d < 1e-9) continue; toco = true; r.e = cerca[i] + (x / d) * m; r.s = cerca[i + 1] + (y / d) * m; r.ne += x / d; r.ns += y / d; }
      if (!toco) break;
    }
    return r;
  }
  /** Avanza sin atravesar nada. Contra un árbol o una roca no se frena de golpe: se desliza por el costado. */
  private mover(de: number, ds: number) {
    const p = this.persona, largo = raiz(de, ds), ir = (e: number, s: number) => { p.este = e; p.sur = s; };
    const q = this.empujar(p.este + de, p.sur + ds), util = (e: number, s: number) => ((e - p.este) * de + (s - p.sur) * ds) / largo;
    if (this.libre(q.e, q.s)) {
      if (util(q.e, q.s) > largo * 0.6) return ir(q.e, q.s);
      // De frente contra algo redondo: lo rodea por el lado que quede más a mano.
      const n = raiz(q.ne, q.ns); if (n > 1e-6) { const ne = q.ne / n, ns = q.ns / n, lado = de * -ns + ds * ne >= 0 ? 1 : -1, t = this.empujar(p.este - ns * lado * largo * 0.75, p.sur + ne * lado * largo * 0.75); if (this.libre(t.e, t.s) && util(t.e, t.s) > -largo * 0.05) return ir(t.e, t.s); }
      return ir(q.e, q.s);
    }
    for (const g of [0.3, 0.6, 0.9, 1.2, 1.45]) for (const lado of [1, -1]) {
      const c = seno(g + Math.PI / 2), n = seno(g) * lado, k = Math.max(0.3, c), t = this.empujar(p.este + (de * c - ds * n) * k, p.sur + (de * n + ds * c) * k); if (this.libre(t.e, t.s) && util(t.e, t.s) > 0) return ir(t.e, t.s);
    }
    p.ve *= 0.5; p.vs *= 0.5;
  }

  foto(): Foto {
    const { semilla, modo, tick, inicio, persona, pide, apunta, usa, cuerpo, mochila, mano, accion, duerme, obras, bultos, siguiente, seco, nota, danos, hechos, cuenta, murio, fin, cambios } = this;
    return JSON.parse(JSON.stringify({ semilla, generador: GENERADOR, modo, tick, inicio, persona, pide, apunta, usa, cuerpo, mochila, mano, accion, duerme, obras, bultos, siguiente, seco, nota, danos, hechos, cuenta, murio, fin, cambios } satisfies Foto)) as Foto;
  }
  static deFoto(f: Foto, mundo?: Mundo): Juego {
    if (f.generador !== GENERADOR) throw new OtroMundo('El mundo de esta partida se armaba de otra manera');
    const j = Object.create(Juego.prototype) as Juego, m = mundo ?? new Mundo(f.semilla); Object.assign(j, { ...(JSON.parse(JSON.stringify(f)) as Foto), mundo: m, tramos: [], version: 0, tocadas: new Map() });
    m.empezarDeNuevo(); for (const [zona, l] of Object.entries(j.cambios)) for (const [id, c] of Object.entries(l)) if (c[1] < 0) m.quitar(zona, Number(id)); m.construido(paredesDe(j.obras)); return j;
  }
}
/** La partida es de antes de un cambio del mundo: no se puede seguir. */
export class OtroMundo extends Error {}
