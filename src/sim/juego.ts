import datos from '../datos/juego.json';
import { pisar, type Senderos } from './senderos';
import GESTOS from '../datos/gestos.json';
import datosMundo from '../datos/mundo.json';
import { seno } from './azar';
import { alToque, altoDe, hastaElBorde, pisable, type Puesta, toqueDe } from './bordes';
import { type Cantidades, construccion, costoDe, type Fuente, FUEGO, FUENTES, JUNTABLES, type Juntable, loQueDa, loQueTala, material, punado, receta, sirven, type Talable, TALAR, tipoBolsa, COLOCAR, unidadesDe, VIDA } from './cosas';
import { type A as Destino, type Bolsa, copiar, cualUsa, cuantos, type De, dividir, girar, type Inventario, inventarioNuevo, meter, meterBolsa, mojar, mover, noEntra, ordenar, pesoDe, type Pila, pilaEn, pilas, ponerse, sacar, quitarse, sacarse, soltar, trajinar } from './inventario';
import { CAUSAS, type Causa, type Cuerpo, cuerpoAlMorir, cuerpoNuevo, pierdeCalor, siente, tomarSucia, vivir } from './cuerpo';
import { entreEstaciones, frioDe } from './frio';
import { ASIENTO_TOCON, copaDe, claveDe, type Cosa, GENERADOR, Mundo, type Piedra, zonaDe } from './mundo';
import { enElMundo, enLaObra, etapaDe, FRENTE, gastado, gastaPieza, hastaObra, lugarDelante, medidas, motivo, type Obra, type Orientacion, paredesDe, puestoDeTrabajo, puestoDeTrepar, rodear, terminada } from './obras';
import { andarSucio, asolear, durmioAfuera, POSTURA, QUEMA, trabajoSucio } from './piel';
import { type Arriba, deLaObra, deLaPiedra, subidaDeTrabajo, techoEn } from './relieve';
import { buscarRuta, derecho, type Punto } from './ruta';
import { diaDe, ESTACIONES, estacionDe, horaDe, TICKS, TICKS_DIA, TICKS_HORA } from './reloj';

/** La partida: un personaje en el mundo. Avanza de a ticks iguales y solo cambia por órdenes, así que con las mismas órdenes da siempre lo mismo. */
export const RUMBOS = 128;
export type Sexo = 'mujer' | 'hombre';
/** "paseo" es para las pruebas de moverse: ahí no hay hambre, sed, frío ni cansancio. */
export type Modo = 'normal' | 'permanente' | 'paseo';
/** Hacia dónde ir: 0 es el norte y sigue como un reloj, en RUMBOS partes. Sin rumbo, se queda quieto. */
/** "paso": 1 camina, 2 trota y 3 esprinta. "fuerza": cuánto se alejó el joystick, de 0 a FUERZAS; dentro de cada paso, más lejos es más rápido. */
export interface Mover { tipo: 'mover'; rumbo: number | null; paso: 1 | 2 | 3; fuerza: number }
export const FUERZAS = 8;
/** Hacia dónde mirar, aunque camine para otro lado. Sin rumbo, mira hacia donde va. */
export interface Mirar { tipo: 'mirar'; rumbo: number | null }
/** Usar la herramienta que tiene en la mano hacia un lado, una y otra vez hasta que llegue sin rumbo. */
export interface Usar { tipo: 'usar'; rumbo: number | null }
/** Un salto, hacia donde vaya. */
export interface Saltar { tipo: 'saltar' }
/** Se agacha, o se para si ya estaba agachado. */ export interface Agachar { tipo: 'agachar' }
/** Hacer lo que ofrece "opcion" en ese momento: juntar, tomar agua, dormir... En la pantalla está de reserva: ver `controles.json`. */
export interface Mano { tipo: 'mano' }
/** Tener en la mano lo de un lugar de la barra, o nada. */
export interface Elegir { tipo: 'elegir'; lugar: number | null }
/** Algo del mundo que se tocó: de qué lista es y cuál. Del agua, solo dónde. */
export interface Tocado { de: Juntable | Talable | Sentadero | 'bultos' | 'obras' | 'agua'; zona?: string; id?: number; este: number; sur: number }
/** Lo que solo sirve para sentarse. */
export type Sentadero = 'caidos' | 'tocones';
/** Hacer una de las cosas que ofrece "posibles" con algo que se tocó. */
export interface Hacer { tipo: 'hacer'; que: Opcion['que']; a: Tocado; /** Al juntar: cuando termina con eso, sigue con todos los iguales que haya cerca. */ todos?: boolean }
/** Comer o tomar lo que tiene en la mano o al lado. Con "sigue", hasta quedar satisfecho, que se acabe o que llegue uno con "que" en null. */
export interface Consumir { tipo: 'consumir'; que: 'comer' | 'beber' | null; sigue?: boolean }
/** Lo que se comería o tomaría ahora, y de dónde sale. */
export interface Bocado { que: 'comer' | 'beber'; de: 'mano' | 'agua' | 'bultos' | 'obras' | Juntable; icono: string; este: number; sur: number; cosa?: string; zona?: string; id?: number }
/** Alrededor de dónde está juntando todo, y a lo que no pudo llegar. */
export interface Todos { este: number; sur: number; no: string[] }
export type Orden = Mover | Mirar | Usar | Saltar | Agachar | Mano | Hacer | Consumir | Elegir
  | { tipo: 'comer'; lugar: De } | /** Sin "n", la pila entera. */ { tipo: 'dejar'; lugar: De; n?: number } | { tipo: 'cambiar'; de: De; a: Destino; n?: number }
  | /** Cómo se llama. */ { tipo: 'nombrar'; nombre: string } | { tipo: 'rotar'; lugar: De } | /** Parte un montón en dos. */ { tipo: 'dividir'; lugar: De } | { tipo: 'ordenar' } | { tipo: 'ponerse'; lugar: De } | /** Van con el número de la bolsa puesta. */ { tipo: 'sacarse'; bolsa: number; /** A dónde va: sin nada, a la barra. */ a?: Destino | 'suelo' } | { tipo: 'remendar'; bolsa: number }
  | { tipo: 'fabricar'; clave: string } | { tipo: 'colocar'; clave: string; orientacion: Orientacion } | { tipo: 'desarmar'; obra: number }
  | { tipo: 'guardar'; obra: number; lugar: De } | { tipo: 'sacar'; obra: number; que: string } | { tipo: 'dormir' } | { tipo: 'gesto'; cual: Gesto } | /** Vuelve a empezar después de morir. */ { tipo: 'reaparecer' };
/** Lo que hace con el cuerpo sin tocar nada del mundo: lo del círculo de gestos. La lista está en `gestos.json`. */
export type Gesto = 'sentarse' | 'acostarse' | 'dormir' | 'pararse';

export interface Persona {
  sexo: Sexo; este: number; sur: number; /** Dónde estaba en el tick anterior, para dibujar el movimiento de corrido. */ antesEste: number; antesSur: number;
  ve: number; vs: number; /** Hacia dónde mira, en radianes: 0 es el sur y crece hacia el este. */ mira: number; antesMira: number; /** Metros caminados en total. */ andado: number; /** Si va nadando: ya no hace pie. */ nada: boolean; /** Cuánto se aparta de donde quiere ir para rodear algo, en radianes: cambia de a poco. */ desvia: number;
  /** Metros que tiene los pies por encima del suelo: 0 si está parado en él. */ alto: number; antesAlto: number; /** Metros por segundo hacia arriba, mientras está en el aire. */ sube: number; /** Está en el aire: saltó o se dejó caer. */ vuela: boolean; /** Ticks que le faltan para despegar: se está agachando. */ prepara: number;
  /** Arriba de qué está parado, si no es el suelo. */ sobre: Sobre | null;
  /** Hacia dónde se está corriendo, si lo que construyó lo dejó adentro de una pared. */ sale?: [number, number];
  /** Está saltando por una piedra: cuál, para qué lado, qué tan alta es y a cuántos metros la tenía; y ya en el aire, con qué velocidad va a caer. */ salva?: { zona: string; id: number; hacia: number; alto: number; largo: number; cae?: number };
  /** Anda agachado. */ agachado?: boolean;
  /** Está sentado, y dónde. */ sentado?: Asiento;
  /** Salió de nadar con el pelo empapado y todavía no se lo sacudió: los ticks que lleva pudiendo sacudirse (sin esprintar ni usar las manos) y desde que salió. */ chorrea?: { quieto: number; hace: number };
}
/** Un lugar para sentarse. "este" y "sur" es donde quedan los pies; "mira", para dónde queda de frente; "atras", a cuánto detrás de los pies está el asiento, y "alto", a qué altura de verdad. */
export interface Asiento { de: 'suelo' | Sentadero | 'piedras'; zona?: string; id?: number; este: number; sur: number; mira: number; atras: number; alto: number }
export interface Sobre { de: 'piedras' | 'obras'; zona?: string; id: number }
export { CAUSAS, type Causa, type Cuerpo, NECESIDADES, type Necesidad } from './cuerpo';
/** Lo que está haciendo con las manos. Todo lleva tiempo: "falta" y "total" van en ticks. */
export interface Accion { /** Hace cuántos ticks que se está dando vuelta para empezar. */ gira?: number; 
  que: 'ir' | 'juntar' | 'agarrar' | 'beber' | 'comer' | 'fabricar' | 'construir' | 'lena' | 'golpe' | 'desarmar' | 'acostarse' | 'levantarse' | 'trepar' | 'bajar' | 'sentarse' | 'pararse'; falta: number; total: number;
  /** Ya frenó y eligió dónde sentarse. */ freno?: boolean; /** Hacia dónde trabaja. */ este: number; sur: number; /** Material, receta, construcción o lista del mundo. */ cosa?: string; zona?: string; id?: number;
  /** Mientras se acerca, los ticks que le quedan para llegar: todavía no empezó. Y a qué distancia de eso se para. */ va?: number; cerca?: number;
  /** El joystick ya estaba en movimiento cuando se lo pidió: eso no lo interrumpe. */ sigue?: boolean; /** El material que ya tiene en la mano. */ lleva?: string; /** El material que está usando, cuando se pide un grupo. */ con?: string; /** La bolsa que está remendando. */ remienda?: number; /** Lo que le falta arrimarse cuando empieza a treparse corriendo, y en cuántos ticks lo hace. */ envion?: [number, number, number]; /** Se sube apurado, porque venía corriendo: cuánto, de 0 a 1. */ prisa?: number; /** Lo más cerca que estuvo de llegar, y los ticks que lleva sin acercarse más. */ mejor?: number; sin?: number; /** Por dónde va hasta lo que se eligió, y qué hace al llegar. */ ruta?: Punto[]; luego?: { que: Opcion['que']; a: Tocado; todos?: boolean };
  /** Junta todos los que haya cerca. */ todos?: Todos; /** Lo que agarra va a la boca y no a la mochila; y tomando agua, es un solo trago. */ bocado?: boolean; /** Lo que come no salió de la mochila. */ suelta?: boolean;
  /** Baja de un salto, y cuántos lleva: si cayó en otra piedra, sigue bajando. */ brinca?: number; brincos?: number; /** Trepando o bajando: de dónde a dónde, este, sur y altura de verdad. */ desde?: [number, number, number]; hasta?: [number, number, number];
  /** Dónde se está sentando; y parándose, lo que se le pidió y hace apenas se para. */ asiento?: Asiento; orden?: Orden; /** Pasa de sentado a acostado, o al revés, sin pararse. */ pasa?: boolean;
}
/** Está acostado: en qué construcción, o en el suelo. "despierto": acostado nada más, sin dormir; "mira": para dónde quedan los pies. */
export interface Echado { obra: number | null; despierto?: boolean; mira?: number }
/** Lo que se puede hacer con la mano en este momento. */
export interface Opcion { que: 'juntar' | 'agarrar' | 'beber' | 'comer' | 'construir' | 'lena' | 'dormir' | 'abrir' | 'desarmar' | 'trepar' | 'bajar' | 'sentarse' | 'pararse'; icono: string; este: number; sur: number; cosa?: string; zona?: string; id?: number; /** Material que hace falta para seguir. */ falta?: string; /** Dónde quedaría sentado. */ asiento?: Asiento }
/** Lo que se le puede hacer a algo que se tocó. "cerca": si está a una distancia que camina solo. "porque": lo que lo impide, si algo lo impide. */
export interface Posible extends Opcion { cerca: boolean; /** Qué material daría, si es algo para juntar. */ da?: string; porque?: string }
/** Cosas en el suelo: lo que se dejó, lo que dio un árbol o lo que se llevaba al morir. */
export interface Bulto { id: number; este: number; sur: number; cosas: Cantidades; /** Bolsas y mochilas, con lo que tengan adentro. */ bolsas?: Bolsa[]; /** Desde cuándo está: lo de un árbol, recién cuando termina de caer. */ desde: number; muerte?: boolean }
/** Algo que pasó, para el resumen: tick, qué y con qué. */
export type Hecho = [tick: number, que: string, cual?: string];
/** Lo que le pasó a una cosa del mundo: cuándo, cuánto le queda (-1 si ya no está) y los golpes que lleva. */
export type Cambio = [tick: number, queda: number, golpes?: number];
export interface Foto {
  /** Cómo le puso quien juega. */ nombre: string;
  semilla: number; generador: number; modo: Modo; tick: number; inicio: { este: number; sur: number }; persona: Persona; pide: Mover; apunta: number | null; usa: number | null; consume?: 'comer' | 'beber' | null;
  cuerpo: Cuerpo; inv: Inventario; mano: number | null; accion: Accion | null; duerme: Echado | null; obras: Obra[]; bultos: Bulto[]; siguiente: number; seco: { este: number; sur: number };
  /** Lo que el juego tiene para decir, y desde cuándo. */ nota: { tick: number; que: string } | null; danos: Partial<Record<Causa, number>>; hechos: Hecho[]; cuenta: Cantidades; /** La última vez que murió; "yace", si todavía no reapareció. */ murio: { tick: number; causa: Causa; yace?: boolean } | null; /** El último lugar donde durmió que no es el suelo: ahí reaparece. */ cama?: number | null; /** Terminó la partida. */ fin: { tick: number; causa: Causa } | null;
  /** Lo que cambió en el mundo, por zona y número de celda. */ cambios: Record<string, Record<string, Cambio>>; senderos: Senderos;
}

const P = datos.persona, A = datos.agua, J = datos.salto, T = datos.trepar, S = VIDA.sentarse, DT = 1 / TICKS, V = VIDA, H = 1 / TICKS_HORA;
const G = datos.agachado, VELOCIDAD = [P.caminar, P.trotar, P.esprintar], AGACHADO = [G.caminar, G.trotar, G.esprintar], entreDos = ([a, b]: number[], k: number) => a + ((b - a) * k) / FUERZAS;
/** Qué parte de la velocidad queda al ir hacia un lado mirando para otro. "de" es el coseno del ángulo: 1 de frente, 0 de costado y -1 para atrás. */
const deLado = (de: number, costado: number, espalda: number) => costado + (de > 0 ? 1 - costado : costado - espalda) * de;
/** Cómo cambia la velocidad en una cuesta: "sube" son los metros que sube por cada metro que avanza. */
export function enCuesta(sube: number): number { const C = datos.cuesta; if (sube >= 0) return 1 / (1 + C.subida * sube); const b = -sube; return b < C.comoda ? 1 + ((C.empuja - 1) * b) / C.comoda : C.empuja / (1 + C.bajada * (b - C.comoda)); }
const rumboAMira = (rumbo: number) => Math.PI - (rumbo / RUMBOS) * 2 * Math.PI;
/** Hasta dónde llega un arbusto de tamaño 1. */
const COPA = datosMundo.arbusto.copa;
const raiz = (x: number, y: number) => Math.sqrt(x * x + y * y);
const entre = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));
/** Redondeado: el arcotangente puede diferir en el último decimal entre navegadores. */
const angulo = (e: number, s: number) => Math.round(Math.atan2(e, s) * 1e6) / 1e6;
/** Sube de 0 a 1 entre dos momentos, arrancando y frenando de a poco. */
const suave = (x: number, a: number, b: number) => { const t = entre(0, (x - a) / (b - a), 1); return t * t * (3 - 2 * t); };
const segundos = (s: number) => Math.max(1, Math.round(s * TICKS));
const suma = (c: Cantidades, que: string, n: number) => { c[que] = (c[que] ?? 0) + n; };

/** Con los pies en la tierra. */
const EN_EL_SUELO = { alto: 0, antesAlto: 0, sube: 0, vuela: false, prepara: 0, sobre: null };

/** Acostándose de parado o levantándose: hasta dónde es estar sentado, de 0 a 1. Lo demás es echarse para atrás. */ export const SENTADO = 0.42;
/** Entrando o saliendo de un refugio: cuánto está en cuclillas, por dónde va, cuánto se acostó, y si todavía mira para adentro. "k" de 0 a 1. */
export function avance(a: Accion, parte = 0): { cuclillas: number; va: number; tumba: number; mira: boolean } {
  const k = entre(0, 1 - (a.falta - parte) / a.total, 1), R = V.refugio; if (a.que === 'levantarse') return { cuclillas: 1 - suave(k, R.sale[2], 1), va: suave(k, R.sale[0], R.sale[1]), tumba: 1 - entre(0, k / R.sale[0], 1), mira: false };
  return { cuclillas: suave(k, 0, R.pasos[0]), va: suave(k, R.pasos[0] * 0.8, R.pasos[1]), tumba: entre(0, (k - R.pasos[2]) / (1 - R.pasos[2]), 1), mira: k < R.pasos[1] };
}
export class Juego {
  tick = 0; inicio: { este: number; sur: number }; persona: Persona; pide: Mover = { tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }; /** Hacia dónde se le pidió mirar. */ apunta: number | null = null; /** Hacia dónde usa la herramienta. */ usa: number | null = null; /** Lo que sigue comiendo o tomando mientras se mantiene apretado el botón. */ consume: 'comer' | 'beber' | null = null;
  cuerpo: Cuerpo = cuerpoNuevo(); /** Lo que lleva encima: ver `inventario.ts`. */ inv: Inventario = inventarioNuevo(); mano: number | null = null; accion: Accion | null = null; duerme: Echado | null = null;
  nombre = ''; obras: Obra[] = []; bultos: Bulto[] = []; siguiente = 1; seco: { este: number; sur: number }; nota: { tick: number; que: string } | null = null; danos: Partial<Record<Causa, number>> = {}; hechos: Hecho[] = []; cuenta: Cantidades = {}; murio: { tick: number; causa: Causa; yace?: boolean } | null = null; cama: number | null = null; fin: { tick: number; causa: Causa } | null = null;
  cambios: Record<string, Record<string, Cambio>> = {}; /** Por dónde pasó más: ver `senderos.ts`. */ senderos: Senderos = [];
  readonly mundo: Mundo;
  /** Sube con cada cosa que cambia en el mundo o en lo construido. El dibujo lo mira para saber si tiene que rehacer algo. No se guarda. */ version = 0; /** Las zonas que cambiaron, con su versión. */ tocadas = new Map<string, number>();
  /** Órdenes desde que se abrió, con su tick, y cómo estaba todo antes de la primera: con eso se repite lo que pasó. */
  tramos: { foto: Foto; ordenes: { tick: number; orden: Orden }[] }[] = [];
  constructor(readonly semilla: number, sexo: Sexo, mundo?: Mundo, readonly modo: Modo = 'normal') {
    this.mundo = mundo ?? new Mundo(semilla); this.mundo.empezarDeNuevo(); this.inicio = this.mundo.inicio(); const { este, sur } = this.inicio; this.seco = { este, sur };
    this.persona = { sexo, este, sur, antesEste: este, antesSur: sur, ve: 0, vs: 0, mira: 0.785, antesMira: 0.785, andado: 0, nada: false, desvia: 0, ...EN_EL_SUELO };
  }
  get hora(): number { return horaDe(this.tick); }
  /** Lo que tiene en la mano. */
  get enMano(): string | null { return this.mano === null ? null : this.inv.barra[this.mano]?.que ?? null; }
  /** Qué clase de herramienta tiene en la mano, si es una. */
  get herramienta(): string | null { const q = this.enMano; return q ? material(q).herramienta ?? null : null; }
  /** Va dormido: el tiempo puede pasar más rápido. */
  get dormido(): boolean { return !!this.duerme && !this.duerme.despierto && !this.accion && !this.muerto; }
  /** Está acostado en el suelo, despierto. */
  get echado(): boolean { return !!this.duerme?.despierto && !this.accion && !this.muerto; }

  /** Está muerto: cuándo y de qué. */
  get muerto(): { tick: number; causa: Causa } | null { return this.fin ?? (this.murio?.yace ? this.murio : null); }
  /** Ya terminó de caer: el tiempo está parado hasta que reaparezca. */
  get yace(): boolean { const m = this.muerto; return !!m && this.tick - m.tick >= segundos(V.muerte.cartel); }

  ordenar(orden: Orden) {
    if (this.fin || (this.muerto && (orden.tipo !== 'reaparecer' || !this.yace))) return; const t = this.tramos[this.tramos.length - 1];
    // Se guardan pocas: las de los últimos minutos. Cada tramo empieza con una foto, así se puede tirar el más viejo.
    if (!t || t.ordenes.length >= 800) { this.tramos.push({ foto: this.foto(), ordenes: [{ tick: this.tick, orden }] }); if (this.tramos.length > 2) this.tramos.shift(); } else t.ordenes.push({ tick: this.tick, orden });
    this.cumplir(orden);
  }
  private cumplir(o: Orden) {
    const inv = this.inv, m = inv.barra; if (o.tipo === 'reaparecer') return this.reaparecer();
    if (o.tipo === 'mirar') { this.apunta = o.rumbo; return; }
    if (o.tipo === 'usar') { this.usa = o.rumbo; const a = this.accion; if (o.rumbo === null) { if (a?.que !== 'golpe') this.apunta = null; /* el golpe que ya salió termina para ese lado */ return; } if (a?.que === 'ir') this.accion = null; if (!this.accion || a?.que === 'golpe') this.apunta = o.rumbo; if (!this.accion) this.golpear(); /* ya mismo: un toque corto también es un golpe */ return; }
    if (o.tipo === 'mover') { this.pide = { ...o }; if (o.rumbo !== null && (this.dormido || this.echado)) this.despertar(); return; }
    if (o.tipo === 'elegir') { this.mano = o.lugar !== null && m[o.lugar] ? o.lugar : null; return; }
    if (o.tipo === 'cambiar') {
      const q = this.enMano, desde = this.mano, no = mover(inv, o.de, o.a, o.n); if (no && no !== 'es ahí') return this.avisar(no); if (desde === null || no) return;
      // Lo de la mano sigue en la mano si se cambió de lugar en la barra.
      if (o.de === desde && typeof o.a === 'number' && !m[desde]) this.mano = o.a; else if (typeof o.a === 'number' && typeof o.de === 'number' && inv.barra[o.a]?.que === q && inv.barra[desde]?.que !== q) this.mano = o.a; else if (o.a === desde && typeof o.de === 'number' && inv.barra[o.de]?.que === q && inv.barra[desde]?.que !== q) this.mano = o.de; return this.soltarSiVacio();
    }
    // Con la mochila abierta el juego espera: soltar algo vale también con otra cosa a medio hacer.
    if (o.tipo === 'dejar') { if (this.accion?.remienda !== undefined) return; const p = soltar(inv, o.lugar, o.n); if (p) { this.soltarSiVacio(); this.tirarPilas([p]); } return; }
    if (o.tipo === 'nombrar') { this.nombre = o.nombre.replace(/\s+/g, ' ').trim().slice(0, 20); return; }
    if (o.tipo === 'sacarse' && o.a === 'suelo') { if (this.accion?.remienda !== undefined) return; const p = quitarse(inv, o.bolsa); if (p) this.tirarPilas([p]); else this.avisar('no se saca'); return; }
    if (o.tipo === 'rotar' || o.tipo === 'dividir' || o.tipo === 'ordenar' || o.tipo === 'ponerse' || o.tipo === 'sacarse') { if (this.accion?.remienda !== undefined) return; const no = o.tipo === 'rotar' ? girar(inv, o.lugar) : o.tipo === 'dividir' ? dividir(inv, o.lugar) : o.tipo === 'ordenar' ? ordenar(inv) : o.tipo === 'ponerse' ? ponerse(inv, o.lugar) : sacarse(inv, o.bolsa, o.a as Destino | undefined); if (no) this.avisar(no); this.soltarSiVacio(); return; }
    if (o.tipo === 'consumir') return this.alimentarse(o); if (o.tipo === 'gesto') return this.gesticular(o);
    if (this.echado) { if (o.tipo === 'hacer') return this.elegida(o); if (o.tipo === 'dormir') return this.gesticular({ tipo: 'gesto', cual: 'dormir' }); if (o.tipo !== 'guardar' && o.tipo !== 'sacar') return this.despertar(o.tipo === 'mano' || o.tipo === 'saltar' ? undefined : o); }
    else if (this.duerme) { if (o.tipo === 'mano' && this.dormido) this.despertar(); return; }
    if (o.tipo === 'saltar') return this.saltar(); if (this.persona.vuela || this.persona.prepara) return; if (o.tipo === 'agachar') return this.agacharse(o);
    // Con algo a medio hacer no se empieza otra cosa, pero dejar el hacha para juntar algo es enseguida.
    if (o.tipo === 'hacer') return this.elegida(o);
    if (this.accion && this.accion.que !== 'golpe') return; if (this.persona.sentado && (['mano', 'fabricar', 'remendar', 'colocar', 'desarmar'].includes(o.tipo) || (o.tipo === 'dormir' && this.persona.sentado.de !== 'suelo'))) return this.pararse(o); // sentado se puede comer y ordenar la mochila
    if (o.tipo === 'mano') { const q = this.opcion(); if (q) this.hacer(q); }
    else if (o.tipo === 'comer') { const p = pilaEn(inv, o.lugar); if (p) this.comer(p.que); }
    else if (o.tipo === 'fabricar') { const r = receta(o.clave); if (this.alcanza(r.costo)) this.empezar('fabricar', segundos(r.segundos), this.delante(0.6), { cosa: r.clave }); else this.avisar('faltan materiales'); }
    else if (o.tipo === 'remendar') { const b = inv.puestas.find((x) => x.id === o.bolsa), r = b && tipoBolsa(b.clave).remienda; if (!r || !b.uso) return; if (!this.alcanza(r.costo)) return this.avisar('faltan materiales'); this.empezar('fabricar', segundos(r.segundos), this.delante(0.6), { cosa: b.clave, remienda: b.id }); }
    else if (o.tipo === 'colocar') this.colocar(o.clave, o.orientacion);
    else if (o.tipo === 'desarmar') { const x = this.obra(o.obra); if (x && this.cerca(x)) this.empezar('desarmar', segundos(3), x, { id: x.id }); }
    else if (o.tipo === 'guardar') { const x = this.obra(o.obra), p = pilaEn(inv, o.lugar); if (!x || !p || !this.cerca(x)) return; const n = Math.min(this.cabeEn(x), p.n); if (!n) return this.avisar('acopio lleno'); const q = soltar(inv, o.lugar, n)!; if (q.bolsa) (x.bolsas ??= []).push(q.bolsa); else suma((x.guarda ??= {}), q.que, n); this.soltarSiVacio(); this.cambio(); }
    else if (o.tipo === 'sacar') {
      const x = this.obra(o.obra); if (!x || !this.cerca(x)) return; const i = x.bolsas?.findIndex((b) => b.clave === o.que) ?? -1; if (i >= 0) { if (!meterBolsa(inv, x.bolsas![i])) return this.avisar(noEntra(inv, o.que) ?? 'mochila llena'); x.bolsas!.splice(i, 1); if (!x.bolsas!.length) delete x.bolsas; return this.cambio(); }
      const n = x.guarda?.[o.que] ?? 0, pide = Math.min(n, 10); if (!n) return; const sobra = meter(inv, o.que, pide); if (sobra === pide) return this.avisar(noEntra(inv, o.que) ?? 'mochila llena'); if (n - pide + sobra) x.guarda![o.que] = n - pide + sobra; else delete x.guarda![o.que]; this.cambio();
    }
    else if (o.tipo === 'dormir') { if (this.persona.nada || this.mundo.altura(this.persona.este, this.persona.sur) < 0.05) return; if (this.persona.alto) return this.avisar('primero bajate'); if (!this.conSueno()) return this.avisar('sin sueño'); this.tenderse(o, true); }
  }

  /** La velocidad que intenta llevar, hacia dónde va respecto de su frente y cuánto barro pisa: de ahí sale cuánto le cuesta. */ private ritmo = 0; private torcido = 1; private embarrado = 0;
  avanzar() {
    if (this.muerto) return this.caer();
    const p = this.persona, o = this.pide, c = this.cuerpo; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira; p.antesAlto = p.alto; if (p.prepara && !--p.prepara) this.despegar();
    this.trabajar(); this.verArriba(); const a = this.accion; if (a?.que === 'sentarse' && a.asiento?.de === 'piedras') { const c = this.laCosa('piedras', a.asiento.zona!, a.asiento.id!) as Piedra | undefined; if (c) { this.pasan ??= []; this.pasanPiedras.push(c); } } /* se arrima a la piedra en la que se va a sentar */ const quieto = !!this.duerme || !!p.sentado || (!!a && a.que !== 'golpe' && a.que !== 'comer'), rumbo = quieto ? null : o.rumbo, pasos = a?.que === 'ir' ? this.andando(a) : a?.va ? this.camino(a) : a?.que === 'golpe' && rumbo === null ? this.acomodarse(a) : null;
    // El agua frena de a poco, más cuanto más hondo. Cuando ya no hace pie, nada; y vuelve a caminar un poco antes, para no ir y venir en el borde.
    if (p.nada && p.alto) p.alto = Math.max(0, p.alto - 2.5 * DT); const hondo = -this.mundo.altura(p.este, p.sur) - (p.nada ? 0 : p.alto), arriba = p.alto > 0.2, hundido = Math.max(0, Math.min(1, hondo / A.hondo)); if (hondo > A.nada) p.nada = true; else if (hondo < A.hacePie) p.nada = false; if (p.agachado && (p.nada || hondo > G.hondo)) delete p.agachado; if (hondo < 0.1 && !p.vuela && !p.sobre) { this.seco.este = p.este; this.seco.sur = p.sur; }
    let qe = 0, qs = 0; const paso = o.paso > 1 && (c.jadea || c.energia < V.energia.sinCorrer || p.sobre) ? 1 : o.paso, maleza = p.nada || arriba ? 0 : this.mundo.maleza(p.este, p.sur);
    if (rumbo !== null) { const g = (rumbo / RUMBOS) * 2 * Math.PI; const s0 = seno(g), s1 = -seno(g + Math.PI / 2), barro = p.nada || arriba ? 0 : this.mundo.barro(p.este, p.sur), de = this.apunta === null ? 1 : seno(((rumbo - this.apunta) / RUMBOS) * 2 * Math.PI + Math.PI / 2);
      // Lo que intenta: según el paso y cuánto se alejó el joystick. El esprint afloja cuando se acaba el aire. Todo lo demás se lo saca el camino.
      const van = p.nada ? A.nado : this.agachado ? AGACHADO : VELOCIDAD; let v = entreDos(van[paso - 1], o.fuerza); if (paso === 3 && !p.nada) v = van[1][1] + (v - van[1][1]) * Math.min(1, c.aliento / P.afloja); this.ritmo = v; this.torcido = de; this.embarrado = barro;
      v *= p.nada ? 1 - A.carga * this.carga : (1 - (1 - A.lento) * hundido) * (1 - (1 - P.enBarro) * barro) * (p.sobre ? (p.sobre.de === 'obras' ? T.enTecho / (1 + T.empinado * Math.max(0, this.pendienteDelTecho(s0, s1) - 0.3)) : T.despacio) : hundido > 0.3 || p.vuela ? 1 : enCuesta(this.mundo.altura(p.este + s0 * 0.5, p.sur + s1 * 0.5) - this.mundo.altura(p.este - s0 * 0.5, p.sur - s1 * 0.5)));
      v *= this.empuje() * (a?.que === 'golpe' ? 0.35 : a ? 0.6 : 1) * (1 - (1 - P.enMaleza) * maleza); if (!p.nada && !arriba && this.mundo.sobreTronco(p.este, p.sur)) v *= P.sobreTronco; v *= p.nada ? deLado(de, A.deCostado, A.deEspaldas) : paso > 1 ? deLado(de, P.correrDeCostado, P.correrDeEspaldas) : deLado(de, P.deCostado, P.deEspaldas); qe = s0 * v; qs = s1 * v; }
    else if (pasos) {
      let v = P.caminar[0] + (P.esprintar[0] - P.caminar[0]) * (a?.prisa ?? 0); this.embarrado = 0; if (a?.que === 'ir') { const barro = this.mundo.barro(p.este, p.sur); this.embarrado = barro; v = P.caminar[1] * (1 - (1 - A.lento) * hundido) * (1 - (1 - P.enBarro) * barro) * (hundido > 0.3 ? 1 : enCuesta(this.mundo.altura(p.este + pasos.e * 0.5, p.sur + pasos.s * 0.5) - this.mundo.altura(p.este - pasos.e * 0.5, p.sur - pasos.s * 0.5))) * (this.mundo.sobreTronco(p.este, p.sur) ? P.sobreTronco : 1); }
      v = Math.min(pasos.v, v * this.empuje() * (1 - (1 - P.enMaleza) * maleza)); qe = pasos.e * v; qs = pasos.s * v; this.ritmo = pasos.v; this.torcido = 1; } else { this.ritmo = raiz(p.ve, p.vs); this.torcido = 1; this.embarrado = 0; }
    if (p.vuela && (rumbo === null || p.salva)) { qe = p.ve; qs = p.vs; }
    const de = qe - p.ve, ds = qs - p.vs, falta = raiz(de, ds), puede = (p.vuela ? J.enElAire : p.nada ? (rumbo === null ? A.desliza : A.brazada) : (rumbo === null ? P.frena : P.arranca) * (1 - 0.8 * hundido)) * DT, k = falta > puede ? puede / falta : 1;
    p.ve += de * k; p.vs += ds * k; const rapidez = raiz(p.ve, p.vs);
    if (p.sale) this.apartarse(); else if (rapidez > 1e-4) this.mover(p.ve * DT, p.vs * DT); else p.ve = p.vs = 0; this.alturas(); this.pasan = null;
    const fe = p.este - p.antesEste, fs = p.sur - p.antesSur, anduvo = raiz(fe, fs), va = raiz(p.ve, p.vs); p.andado += anduvo; if (!p.nada && !p.alto && !p.vuela && hondo < 0.05) this.gastar(anduvo, fe, fs); if (a?.va && anduvo < 0.02) a.va = Math.max(1, a.va - 3); // si algo no lo deja llegar, lo hace desde ahí
    // Mira hacia donde trabaja o hacia donde se le pide. Si no, hacia donde quiere ir, sin esperar a frenar; al rodear algo se va volviendo, sin apuro, a medias hacia donde de verdad va: si apenas lo roza, no se sacude.
    let hacia: number | null = this.apunta !== null ? rumboAMira(this.apunta) : null, aparta = 0;
    if (quieto) { hacia = null; const cama = this.obra(this.duerme?.obra ?? undefined); if (cama) { const [x, y] = FRENTE[cama.orientacion], entra = a?.que === 'acostarse' && avance(a).mira; hacia = entra ? angulo(-x, -y) : angulo(x, y); } /* entra de frente y, adentro, se da vuelta */ else if (this.duerme?.mira !== undefined) hacia = this.duerme.mira; else if (p.sentado) hacia = p.sentado.mira; else if (a && !this.duerme) { const x = a.este - p.este, y = a.sur - p.sur; if (pasos && pasos.falta > 0.5) hacia = angulo(pasos.e, pasos.s); else if (raiz(x, y) > 0.05) hacia = angulo(x, y); } }
    else if (a?.que === 'golpe' && a.id !== undefined) hacia = angulo(a.este - p.este, a.sur - p.sur); // de frente a lo que está cortando
    else if (hacia === null && rumbo !== null) { hacia = rumboAMira(rumbo); if (anduvo > 0.3 * rapidez * DT && fe * p.ve + fs * p.vs < 0.92 * anduvo * va) { aparta = angulo(fe, fs) - hacia; aparta = (aparta - Math.round(aparta / (2 * Math.PI)) * 2 * Math.PI) * P.rodea; } hacia += p.desvia += (aparta - p.desvia) * P.seAparta; } else p.desvia = 0;
    if (hacia !== null) { let d = hacia - p.mira; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; const tope = (p.nada ? A.gira : P.gira) * (quieto && a?.que !== 'ir' && a?.que !== 'bajar' ? 0.4 : 1) * DT; p.mira += Math.max(-tope, Math.min(tope, d * (quieto ? 0.3 : 0.6))); }
    if (this.modo === 'paseo') { if (this.dormido && !this.deNoche()) this.despertar(); } else this.vivir(hondo, this.seEsfuerza(anduvo, hundido, maleza, anduvo > 0.02 && !p.vuela && !p.sobre && !p.alto && !p.antesAlto ? (this.mundo.altura(p.este, p.sur) + hondo) / anduvo : 0), anduvo); if (this.modo !== 'paseo' && !p.nada && !this.muerto) this.zarandear(anduvo);
    this.sacudirse(hondo); this.tick++; if (this.tick % 30 === 0) this.arder(); if (this.tick % 300 === 0) this.mundo.olvidar(p.este, p.sur, 220);
  }

  // --- El cuerpo ---
  /** Cuánto sube o baja por metro el techo en el que está parado, para ese lado: cuanto más empinado, más despacio va. */
  private pendienteDelTecho(e: number, s: number): number { const p = this.persona, x = this.pisoDe(p.sobre!), a = x?.apoyo(p.este + e * 0.15, p.sur + s * 0.15), b = x?.apoyo(p.este - e * 0.15, p.sur - s * 0.15); return a == null || b == null ? 1 : Math.abs(a - b) / 0.3; }
  /** Qué parte de su velocidad le queda por el peso y por cómo está. */
  empuje(): number {
    const c = this.cuerpo, f = V.freno, peor = Math.min(c.salud, c.comida, c.agua, c.calor, 100 - c.acalorado, 100 - c.veneno); let v = Math.max(V.peso.minimo, 1 - V.peso.porKilo * Math.max(0, pesoDe(this.inv) - V.peso.libre));
    if (peor < f.desde) v *= f.minimo + ((1 - f.minimo) * peor) / f.desde; if (c.energia < f.cansado) v *= f.sinEnergia + ((1 - f.sinEnergia) * c.energia) / f.cansado; return v;
  }
  /** Cuánto calor le llega de un fuego, de 0 a 1. */
  alFuego(e: number, s: number, bajoTecho = !!this.techo(e, s)): number { let k = 0; for (const o of this.obras) if (o.lena && terminada(o)) { const d = raiz(o.este - e, o.sur - s); if (d < FUEGO.alcance) k = Math.max(k, 1 - (0.4 * d) / FUEGO.alcance); else if (bajoTecho && d < FUEGO.alcanceTecho) k = Math.max(k, 0.5); } return k; }
  /** El refugio en el que está, si está en uno. */
  techo(e: number, s: number): Obra | undefined { return this.obras.find((o) => construccion(o.clave).techo && terminada(o) && hastaObra(o, e, s) <= 0); }
  /** Cuánto calor pierde (o gana, si es negativo) por hora ahí. */
  pierdeCalor(e: number, s: number): number { const t = this.techo(e, s); return pierdeCalor(this.cuerpo, this.tick, t ? construccion(t.clave).pasa ?? 1 : 1, this.alFuego(e, s, !!t)); }
  /** Cuánto más de lo cómodo lleva encima, de 0 a 1. */
  get carga(): number { return entre(0, (pesoDe(this.inv) - V.peso.libre) / (V.peso.lastima - V.peso.libre), 1); }
  /** Los kilos que se pasa de lo que aguanta. Sentado o acostado los apoya, y en el agua flota. */
  get pesado(): number { return this.persona.sentado || this.duerme || this.persona.nada ? 0 : Math.max(0, pesoDe(this.inv) - V.peso.lastima); }
  /** Cuánto se esfuerza con lo que está haciendo. "sube": metros que subió por cada metro caminado. */
  private seEsfuerza(anduvo: number, hundido: number, maleza: number, sube: number): number {
    const E = V.esfuerzo, a = this.accion; if (this.dormido) return E.durmiendo; const p = this.persona, camina = anduvo > 0.005; let x = p.sentado || this.echado ? E.sentado : this.agachado ? G.quieto : E.quieto;
    const lado = this.torcido, cuesta = (costado: number, espalda: number) => 1 + (1 - Math.abs(lado)) * (costado - 1) + Math.max(0, -lado) * (espalda - 1);
    if (p.nada) x = camina ? Math.max(E.flotar, E.nadar + E.nadarRapido * (this.ritmo - 1)) * cuesta(E.nadarDeCostado, E.nadarDeEspaldas) * (1 + 0.3 * E.carga * this.carga) : E.flotar; else if (camina) x = 1 + (E.porMetro * this.ritmo + E.corriendo * this.ritmo * this.ritmo * this.ritmo) * (this.agachado ? G.cansa : 1) * cuesta(E.deCostado, E.deEspaldas) * (1 + E.carga * this.carga) * (1 + E.maleza * maleza) * (1 + E.barro * this.embarrado) * (1 + E.agua * hundido) * (1 + Math.min(E.subidaMaxima, Math.max(0, sube) * E.subida));
    return a ? Math.max(x, ((E.acciones as Record<string, number>)[a.que] ?? E.manos) * (1 + T.cansaApurado * (a.prisa ?? 0))) : x;
  }
  /** Si hay un árbol o un techo que le haga sombra. */
  private bajoSombra(e: number, s: number): boolean { let si = !!this.techo(e, s); if (!si) this.zonasCerca(e, s, 6, (zona, z) => { if (!si) for (const x of z.arboles) { const r = copaDe(x); if ((x.este - e) * (x.este - e) + (x.sur - s) * (x.sur - s) < r * r && !((this.cambios[zona]?.[x.id]?.[1] ?? 0) < 0)) { si = true; return; } } }); return si; }
  private vivir(hondo: number, esfuerzo: number, anduvo: number) {
    const c = this.cuerpo, p = this.persona, d = this.dormido, M = V.mojado, t = p.alto > 0.3 ? undefined : this.techo(p.este, p.sur), fuego = this.alFuego(p.este, p.sur, !!t), quieto = !this.accion && this.pide.rumbo === null && !p.nada, E = V.energia, tick = this.tick;
    if (tick % 15 === 0) c.sombra = entre(0, c.sombra + (this.bajoSombra(p.este, p.sur) ? 0.34 : -0.34), 1);
    if (tick % 15 === 0) {
      mojar(this.inv, hondo, p.nada, M.nadando * 0.4 * 15 * H, (fuego ? M.secaAlFuego * fuego : M.seca) * 15 * H);
      const a = this.accion, trabaja = !!a && !['comer', 'golpe', 'acostarse', 'levantarse'].includes(a.que); andarSucio(c.piel, anduvo * 15, anduvo > 0 && !p.alto ? this.mundo.barro(p.este, p.sur) : 0, p.alto ? [0, 0] : [this.mundo.blando(p.este, p.sur, 0), this.mundo.blando(p.este, p.sur, 1)], Math.max(0, hondo), p.nada, 15 * DT);
      asolear(c.piel, { tick, mira: p.mira, inclina: p.nada ? POSTURA.nada : this.duerme ? POSTURA.acostado : trabaja ? POSTURA.trabaja : 0, sombra: c.sombra, techo: !!t, hondo: Math.max(0, hondo), mojado: c.mojado, descansa: d || quieto, calor: c.acalorado > QUEMA.calorDesde && siente(c, tick, !!t) > V.calor.agobia }, 15 * H);
    }
    const descansa = d ? (this.duerme!.obra === null ? E.enElSuelo : construccion(this.obra(this.duerme!.obra)!.clave).descanso ?? E.enElSuelo) : quieto ? Math.max(t ? E.enRefugio : 0, fuego ? E.alFuego : 0) + (p.sentado ? p.sentado.de === 'suelo' ? E.sentado : E.enAsiento : this.echado ? E.acostado : 0) : 0;
    const pesado = this.pesado; if (pesado && (this.nota?.que !== 'peso lastima' || tick - this.nota.tick >= V.peso.avisa * TICKS)) this.avisar('peso lastima');
    vivir(c, { tick, dormido: d, esfuerzo, fuego, pasa: t ? construccion(t.clave).pasa ?? 1 : 1, descansa, pesado, moja: p.nada ? 1 : hondo > M.hondo ? 0.6 : hondo > 0.05 ? M.botas : 0, carga: this.carga, sentado: !!p.sentado || this.echado, agachado: this.agachado, anda: !p.nada && (!this.accion || this.accion.que === 'ir') }, (causa, n) => { this.danos[causa] = (this.danos[causa] ?? 0) + n; if (!this.hechos.some((h) => h[1] === 'cero' && h[2] === causa && tick - h[0] < TICKS_DIA)) this.anotar('cero', causa); });
    if (c.salud > 95) this.danos = {};
    if (d) { const e = ESTACIONES[estacionDe(tick)], h = this.hora, dia = h >= e.amanece && h < e.anochece; if ((c.energia >= 100 && dia) || c.salud < 25) this.despertar(); else for (const q of ['comida', 'agua', 'calor'] as const) if (c[q] < V.grave && c[q] > V.grave - 0.01 && (q !== 'calor' || this.pierdeCalor(p.este, p.sur) > 0)) { this.avisar(`despierta ${q}`); this.despertar(); break; } }
    if (c.salud <= 0) this.morir();
  }
  private morir() {
    const causa = CAUSAS.reduce((a, b) => ((this.danos[b] ?? 0) > (this.danos[a] ?? 0) ? b : a)), p = this.persona; this.anotar('muerte', causa); const a = this.accion, y = p.sentado; this.accion = null; this.usa = this.apunta = this.consume = null; this.pide = { tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }; suma(this.cuenta, 'muertes', 1); this.cuerpo.salud = 0;
    // Acostado se queda como está; sentado en el piso se echa para atrás; de cualquier otra forma se desploma.
    delete p.agachado; delete p.chorrea; p.prepara = 0; if (this.duerme) { this.duerme.despierto = true; if (a?.pasa) { if (a.que === 'acostarse') this.accion = a; else { this.duerme = null; delete p.sentado; } } } else { delete p.sentado; if (y?.de === 'suelo') { const L = V.acostarse, fe = seno(y.mira), fs = seno(y.mira + Math.PI / 2), e = p.este - fe * L.corre, s = p.sur - fs * L.corre; p.sentado = y; this.duerme = { obra: null, despierto: true, mira: y.mira }; this.empezar('acostarse', segundos(V.muerte.cae), { este: e + fe * 3, sur: s + fs * 3 }, { asiento: { de: 'suelo', este: e, sur: s, mira: y.mira, atras: 0, alto: this.mundo.altura(e, s) }, pasa: true }); } }
    if (this.modo === 'permanente') { this.fin = { tick: this.tick, causa }; return; }
    // Lo que llevaba queda donde cayó, en tierra firme.
    const inv = this.inv, fijas = inv.puestas.filter((b) => tipoBolsa(b.clave).fijo), caen: Pila[] = [...inv.barra.filter((x) => !!x), ...fijas.flatMap((b) => b.partes.flat()), ...inv.puestas.filter((b) => !fijas.includes(b)).map((b) => ({ que: b.clave, n: 1, bolsa: b }))];
    if (caen.length) { for (const b of this.bultos) b.muerte = false; const b: Bulto = { id: this.siguiente++, ...this.seco, cosas: {}, desde: this.tick, muerte: true }; for (const x of caen) if (x.bolsa) (b.bolsas ??= []).push(x.bolsa); else suma(b.cosas, x.que, x.n); this.bultos.push(b); this.cambio(); }
    inv.barra.fill(null); inv.puestas = fijas; for (const b of fijas) b.partes = b.partes.map(() => []); this.mano = null; this.murio = { tick: this.tick, causa, yace: true };
  }
  /** Muerto: cae al suelo, y después el tiempo se para hasta que reaparezca. */
  private caer() {
    const p = this.persona, quieto = this.yace; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira; p.antesAlto = p.alto; if (quieto) return; if (this.accion) this.trabajar(); this.verArriba();
    const k = p.vuela ? 1 : Math.max(0, 1 - V.muerte.frena * DT); p.ve *= k; p.vs *= k; if (raiz(p.ve, p.vs) > 0.02) this.mover(p.ve * DT, p.vs * DT); this.alturas(); this.pasan = null; this.tick++;
  }
  /** Dónde va a reaparecer: el refugio donde durmió la última vez, si sigue en pie. */
  get dondeReaparece(): Obra | undefined { const o = this.cama === null ? undefined : this.obra(this.cama); return o && terminada(o) ? o : undefined; }
  /** Despierta adentro del refugio donde durmió la última vez, y sale. Si no hay, donde empezó. */
  private reaparecer() {
    if (!this.murio || !this.yace) return; const p = this.persona; delete this.murio.yace; this.danos = {}; this.cuerpo = cuerpoAlMorir(); this.accion = null;
    const casa = this.dondeReaparece, a = casa ?? this.lugarLibre(this.inicio.este, this.inicio.sur), mira = casa ? angulo(...FRENTE[casa.orientacion]) : p.mira, afuera = casa ? this.puerta(casa) : a; Object.assign(p, { este: a.este, sur: a.sur, antesEste: a.este, antesSur: a.sur, ve: 0, vs: 0, mira, antesMira: mira, nada: false, ...EN_EL_SUELO }); delete p.sentado; delete p.salva; delete p.sale; this.seco = { este: afuera.este, sur: afuera.sur };
    this.duerme = { obra: casa ? casa.id : null, despierto: true, ...(casa ? {} : { mira }) }; this.despertar();
  }
  private puerta(o: Obra) { const t = construccion(o.clave), [e, s] = enElMundo(o, 0, t.alto / 2 + 0.6); return this.lugarLibre(e, s); }
  private lugarLibre(e: number, s: number) { for (let i = 0; i < 200; i++) { const g = i * 2.4, r = 0.25 * Math.sqrt(i), x = e + seno(g) * r, y = s + seno(g + Math.PI / 2) * r; if (this.libre(x, y) && this.mundo.altura(x, y) > 0) return { este: x, sur: y }; } return { este: e, sur: s }; }

  // --- Lo que hace con las manos ---
  private empezar(que: Accion['que'], ticks: number, a: { este: number; sur: number }, mas: Partial<Accion> = {}) {
    if (que === 'sentarse' || que === 'acostarse') delete this.persona.agachado; const x: Accion = (this.accion = { que, falta: ticks, total: ticks, este: a.este, sur: a.sur, ...mas }); if (this.pide.rumbo !== null) x.sigue = true;
    if (x.cerca !== undefined && !this.persona.alto && que !== 'golpe') { const { velocidad, tarda } = V.acercarse, c = this.camino(x, 0.05); if (c) x.va = Math.min(segundos(tarda), Math.ceil((c.falta / velocidad) * TICKS * 1.5) + 8); }
  }
  /** Los pasos que faltan para poder hacerlo: hacia dónde, a qué velocidad y cuántos metros. Si ya llegó, nada. */
  private camino(a: Accion, sobra = 0.015): { e: number; s: number; v: number; falta: number } | null {
    if (a.que === 'construir' && a.ruta?.length) { const r = this.andando(a); if (r) return r; }
    const p = this.persona, o = a.que === 'construir' || a.que === 'trepar' && !a.zona ? this.obra(a.id) : undefined; let q = a.asiento ? { este: a.asiento.este, sur: a.asiento.sur, largo: 0 } : { este: a.este, sur: a.sur, largo: 0 }, cerca = a.cerca ?? 0;
    if (o) { const l = a.que === 'trepar' && a.cosa !== 'techo' ? puestoDeTrepar(o, p.este, p.sur) : puestoDeTrabajo(o, p.este, p.sur); q = rodear(o, [p.este, p.sur], [l.este, l.sur]); cerca = V.acercarse.obra; } else q.largo = raiz(q.este - p.este, q.sur - p.sur);
    const x = q.este - p.este, y = q.sur - p.sur, l = raiz(x, y), falta = q.largo - cerca; if (falta <= sobra || l < 1e-6) return null; return { e: x / l, s: y / l, v: Math.min(V.acercarse.velocidad + (P.esprintar[0] - V.acercarse.velocidad) * (a.prisa ?? 0), 0.35 + falta * 9), falta };
  }
  /** Antes de cada hachazo busca la distancia justa: ni encima del tronco ni estirándose. */
  private acomodarse(a: Accion): { e: number; s: number; v: number; falta: number } | null {
    if (a.id === undefined || a.falta < a.total * (1.08 - V.hacha.pega)) return null; const p = this.persona, x = a.este - p.este, y = a.sur - p.sur, l = raiz(x, y), d = l - a.cerca!; if (Math.abs(d) < 0.05 || l < 1e-6) return null; const k = Math.sign(d) / l; return { e: x * k, s: y * k, v: Math.min(V.hacha.acomoda, Math.abs(d) * 8), falta: Math.abs(d) };
  }
  /** Hay algo entre esa pieza y las manos: busca por dónde rodearlo. */
  private rodearlo(a: Accion) {
    const p = this.persona, o = this.obra(a.id); a.ruta = []; if (!o || p.alto) return; const l = puestoDeTrabajo(o, p.este, p.sur), r = buscarRuta((e, s) => (this.libre(e, s) && this.mundo.altura(e, s) > -V.tocar.hondo ? 1 : Infinity), [p.este, p.sur], [l.este, l.sur], (e, s) => raiz(l.este - e, l.sur - s) < 0.4, 6);
    if (!r) return; a.ruta = r; let largo = 0, u: Punto = [p.este, p.sur]; for (const q of r) { largo += raiz(q[0] - u[0], q[1] - u[1]); u = q; } a.va = segundos(2 + (largo / P.caminar[0]) * 2);
  }
  private delante(d: number) { const { este, sur, mira } = this.persona; return { este: este + seno(mira) * d, sur: sur + seno(mira + Math.PI / 2) * d }; }
  avisar(que: string) { this.nota = { tick: this.tick, que }; }
  private anotar(que: string, cual?: string) { this.hechos.push(cual === undefined ? [this.tick, que] : [this.tick, que, cual]); if (this.hechos.length > 60) this.hechos.splice(20, 1); }
  private primera(que: string, cual: string) { if (!this.hechos.some((h) => h[1] === que && h[2] === cual)) this.anotar(que, cual); }
  private cambio(zona?: string) { this.version++; if (zona) this.tocadas.set(zona, this.version); }
  obra(id: number | undefined): Obra | undefined { return this.obras.find((o) => o.id === id); }
  cerca(o: Obra): boolean { return hastaObra(o, this.persona.este, this.persona.sur) < V.alcance; }
  /** Lo que guardó y tiene al alcance de la mano: también sirve para hacer cosas, sin sacarlo antes. */
  get guardadoCerca(): Obra[] { return this.obras.filter((o) => o.guarda && construccion(o.clave).capacidad && terminada(o) && this.cerca(o)); }
  /** Cuántas tiene de un material o de un grupo, entre lo que lleva y lo que guardó acá al lado. */
  tiene(clave: string): number { const l = sirven(clave); return cuantos(this.inv, clave) + this.guardadoCerca.reduce((s, o) => s + l.reduce((n, m) => n + (o.guarda![m] ?? 0), 0), 0); }
  alcanza(costo: Cantidades): boolean { return !!this.pagar(costo, true); }
  /** Paga algo entero, o no gasta nada: primero con lo que lleva, y lo que falte, con lo guardado al lado. "prueba": no gasta, solo dice con qué lo pagaría. */
  private pagar(costo: Cantidades, prueba = false): Cantidades | null {
    const c = copiar(this.inv), r: Cantidades = {}, cerca = this.guardadoCerca.map((o) => ({ o, g: { ...o.guarda } })); let toco = false;
    for (const [q, n] of Object.entries(costo).sort((a, b) => sirven(a[0]).length - sirven(b[0]).length)) {
      let falta = n; for (const [k, v] of Object.entries(sacar(c, q, n, this.mano))) { suma(r, k, v); falta -= v; }
      for (const { g } of cerca) for (const m of sirven(q)) { const x = Math.min(falta, g[m] ?? 0); if (!x) continue; toco = true; falta -= x; suma(r, m, x); if (!(g[m] -= x)) delete g[m]; } if (falta) return null;
    }
    if (!prueba) { Object.assign(this.inv, c); if (toco) { for (const { o, g } of cerca) o.guarda = g; this.cambio(); } } return r;
  }
  cabeEn(o: Obra): number { return Math.max(0, (construccion(o.clave).capacidad ?? 0) - Object.values(o.guarda ?? {}).reduce((a, b) => a + b, 0) - (o.bolsas?.length ?? 0)); }
  /** Qué material da algo del mundo que se junta: las ramas son de varios tipos. */
  da(lista: Juntable, c: { este: number; sur: number }): string { return loQueDa(this.semilla, lista, c).que; }

  /** Algo del mundo, por su zona y su número. */
  private laCosa(l: Juntable | Talable | Sentadero, zona: string, id: number): Cosa | undefined { const [zx, zy] = zona.split(',').map(Number); return this.mundo.zona(zx, zy)[l].find((q) => q.id === id); }
  /** Cuánto se le puede sacar a una cosa del mundo ahora. -1 si ya no está. */
  quedan(lista: Juntable, zona: string, c: Cosa): number {
    const f: Fuente = FUENTES[lista], x = this.cambios[zona]?.[c.id]; if (x && x[1] < 0) return -1; if (f.hastaEscala && c.escala >= f.hastaEscala) return 0;
    const llena = this.llena(lista, c);
    return !x || (f.repone && this.tick - x[0] >= f.repone * TICKS_DIA) ? llena : Math.min(x[1], llena);
  }
  /** Cuánto da cuando está entera, en esta época. */
  llena(lista: Juntable, c: Cosa): number { const f: Fuente = FUENTES[lista]; return Math.round((loQueDa(this.semilla, lista, c).n ?? unidadesDe(f, c.escala)) * (f.estaciones ? entreEstaciones(this.tick, (e) => f.estaciones![e]) : 1)); }
  private anotarCambio(zona: string, id: number, c: Cambio) { (this.cambios[zona] ??= {})[id] = c; if (c[1] < 0) this.mundo.quitar(zona, id); this.cambio(zona); }
  private zonasCerca(e: number, s: number, r: number, hacer: (clave: string, z: ReturnType<Mundo['zona']>) => void) { for (let zy = zonaDe(s - r); zy <= zonaDe(s + r); zy++) for (let zx = zonaDe(e - r); zx <= zonaDe(e + r); zx++) hacer(claveDe(zx, zy), this.mundo.zona(zx, zy)); }
  /** Lo que se puede hacer acá con la mano: lo más cercano, y mejor si está adelante. */
  opcion(): Opcion | null {
    const p = this.persona, c = this.cuerpo; if (p.nada || p.alto || p.vuela || this.duerme || this.muerto) return null; const fe = seno(p.mira), fs = seno(p.mira + Math.PI / 2); let mejor: Opcion | null = null, nota = 1e9;
    const ver = (d: number, o: Opcion) => { const x = o.este - p.este, y = o.sur - p.sur, l = raiz(x, y), n = d - (l > 0.05 ? (0.55 * (x * fe + y * fs)) / l : 0.55); if (n < nota) { nota = n; mejor = o; } };
    const tope = V.alcance;
    this.zonasCerca(p.este, p.sur, tope + 0.8, (zona, z) => {
      for (const l of JUNTABLES) for (const x of z[l]) { const d = raiz(x.este - p.este, x.sur - p.sur) - (l === 'arbustos' ? 0.6 * x.escala : 0); if (d < tope && this.quedan(l, zona, x) > 0) ver(Math.max(0, d), { que: 'juntar', icono: l === 'arbustos' ? 'bayas' : 'mano', este: x.este, sur: x.sur, cosa: l, zona, id: x.id }); }
    });
    for (const b of this.bultos) { const d = raiz(b.este - p.este, b.sur - p.sur); if (d < tope + 0.2 && b.desde <= this.tick) ver(d - 0.3, { que: 'agarrar', icono: 'mano', este: b.este, sur: b.sur, id: b.id }); }
    for (const o of this.obras) {
      const d = hastaObra(o, p.este, p.sur); if (d >= tope) continue; const t = construccion(o.clave), a = { este: o.este, sur: o.sur, id: o.id };
      if (!terminada(o)) { const m = gastaPieza(t, o.hechas); const hay = !m || this.tiene(m) > 0; ver(hay ? d - 0.4 : d + 1.5, { que: 'construir', icono: 'martillo', ...(hay ? {} : { falta: m! }), ...a }); }
      else if (t.fuego) { const m = this.conQueArde(); if (m && this.entraLena(o, m)) ver(d + 0.2, { que: 'lena', icono: 'lena', cosa: m, ...a }); }
      else if (t.capacidad) ver(d, { que: 'abrir', icono: 'acopio', ...a });
      else if (t.techo && this.conSueno()) ver(d, { que: 'dormir', icono: 'dormir', ...a });
    }
    if (c.agua < 96) for (let i = 0; i < 8; i++) { const g = p.mira + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.785, e = p.este + seno(g) * 0.9, s = p.sur + seno(g + Math.PI / 2) * 0.9; if (this.mundo.altura(e, s) < -0.03) { ver(c.agua < V.aviso ? 0.3 : 0.9, { que: 'beber', icono: this.mundo.aguaLimpia(e, s) ? 'beber' : 'turbia', este: e, sur: s }); break; } }
    if (!mejor) { const q = this.enMano; if (q && material(q).alimento && c.comida < 97) return { que: 'comer', icono: 'comer', este: p.este, sur: p.sur, cosa: q }; }
    return mejor;
  }
  /** Lo que se le puede hacer a algo que se tocó, esté cerca o no. */
  posibles(t: Tocado): Posible[] {
    const p = this.persona, r: Posible[] = [], K = V.tocar; if (p.nada || p.vuela || (this.duerme && !this.echado) || this.muerto) return r; const sienta = () => { const y = this.asiento(t); if (y) r.push({ que: 'sentarse', icono: 'sentarse', este: t.este, sur: t.sur, zona: t.zona, id: t.id, asiento: y, cerca: raiz(y.este - p.este, y.sur - p.sur) < K.alcance }); return r; }; const lejos = raiz(t.este - p.este, t.sur - p.sur), base = { este: t.este, sur: t.sur, zona: t.zona, id: t.id };
    if (t.de === 'bultos') { const b = this.bultos.find((x) => x.id === t.id); if (b && b.desde <= this.tick) r.push({ que: 'agarrar', icono: 'mano', ...base, cerca: lejos < K.alcance }); return r; }
    if (p.sentado && t.de === p.sentado.de && t.id === p.sentado.id && t.zona === p.sentado.zona) r.push({ que: 'pararse', icono: 'pararse', ...base, cerca: true });
    if (t.de === 'agua') { const a = this.orilla(t.este, t.sur); r.push({ que: 'beber', icono: this.mundo.aguaLimpia(a?.este ?? t.este, a?.sur ?? t.sur) ? 'beber' : 'turbia', este: a?.este ?? t.este, sur: a?.sur ?? t.sur, cerca: !!a, ...(this.cuerpo.agua < 96 ? {} : { porque: 'sin sed' }) }); return r; }
    if (t.de === 'obras') {
      const o = this.obra(t.id); if (!o) return r; const c = construccion(o.clave), a = { este: o.este, sur: o.sur, id: o.id, cerca: hastaObra(o, p.este, p.sur) < K.alcance };
      if (!terminada(o)) { const q = gastaPieza(c, o.hechas); r.push({ que: 'construir', icono: 'martillo', ...a, ...(q && !this.tiene(q) ? { falta: q, porque: 'faltan materiales' } : {}) }); }
      else {
        if (c.fuego) { const q = this.conQueArde(); r.push({ que: 'lena', icono: 'lena', cosa: q ?? undefined, ...a, ...(!q ? { falta: 'cualquier-rama', porque: 'sin leña' } : !this.entraLena(o, q) ? { porque: 'fuego lleno' } : {}) }); }
        if (o.lena) sienta();
        if (c.capacidad) r.push({ que: 'abrir', icono: 'acopio', ...a });
        if (c.techo) r.push({ que: 'dormir', icono: 'dormir', ...a, ...(this.conSueno() ? {} : { porque: 'sin sueño' }) });
      }
      if (c.techo && terminada(o)) r.push(this.esta('obras', o.id) ? { que: 'bajar', icono: 'bajar', ...a, cerca: true } : { que: 'trepar', icono: 'trepar', ...a });
      r.push({ que: 'desarmar', icono: 'derribar', ...a }); return r;
    }
    const x = this.laCosa(t.de, t.zona!, t.id!); if (!x) return r; if (t.de === 'caidos' || t.de === 'tocones') return r.length ? r : sienta();
    if (t.de !== 'arboles' && this.quedan(t.de, t.zona!, x) > 0) r.push({ que: 'juntar', icono: t.de === 'arbustos' ? 'bayas' : material(this.da(t.de, x)).icono, cosa: t.de, da: this.da(t.de, x), ...base, cerca: lejos - this.medio(t.de, x) < K.alcance });
    if (t.de === 'piedras' && this.esta('piedras', x.id, t.zona)) r.push({ que: 'bajar', icono: 'bajar', ...base, cerca: true }); // subirse es con el salto; talar, con el botón de la herramienta
    if (t.de === 'piedras' && !r.some((q) => q.que === 'pararse')) sienta(); return r;
  }
  /** Los gestos que ofrece el círculo ahora, según cómo está. "porque": lo que lo impide, si algo lo impide. */
  gestos(): { clave: Gesto; porque?: string; /** En qué se sentaría, si no es el suelo. */ en?: Sentadero | 'piedras' }[] {
    const p = this.persona, a = this.accion; if (this.muerto || p.vuela || p.prepara || (this.duerme && !this.echado) || (a && ['trepar', 'bajar', 'pararse', 'levantarse'].includes(a.que)) || (a?.que === 'sentarse' && a.falta < a.total)) return [];
    const como = this.echado ? 'acostado' : p.sentado ? 'sentado' : 'parado', no = como !== 'parado' ? null : p.nada || this.mundo.altura(p.este, p.sur) < S.seco ? 'en el agua' : p.alto ? 'primero bajate' : null;
    return GESTOS.gestos.filter((g) => g.desde.includes(como)).map((g) => { const clave = g.clave as Gesto, silla = clave === 'sentarse' && como === 'parado' && !no ? this.asientoCerca() : null; if (silla) return { clave, en: silla.t.de as Sentadero | 'piedras' }; const porque = clave === 'pararse' ? null : clave === 'dormir' ? this.conSueno() ? null : 'sin sueño' : no ?? (como !== 'parado' || (clave === 'sentarse' ? this.enElSuelo() : this.lecho(p.este, p.sur, p.mira)) ? null : 'sin lugar'); return porque ? { clave, porque } : { clave }; });
  }
  private gesticular(o: { tipo: 'gesto'; cual: Gesto }) {
    const g = this.gestos().find((x) => x.clave === o.cual), p = this.persona, y = p.sentado, L = V.acostarse; if (!g) return; if (g.porque) return this.avisar(g.porque);
    delete p.agachado; if (o.cual === 'pararse') return y ? this.pararse() : this.despertar();
    if (o.cual === 'dormir') { delete this.duerme!.despierto; suma(this.cuenta, 'suenos', 1); return; }
    const pasa = this.echado || y?.de === 'suelo', m = p.mira, corre = (d: number): Punto => [p.este + seno(m) * d, p.sur + seno(m + Math.PI / 2) * d];
    if (o.cual === 'acostarse') return this.tenderse(o);
    if (g.en) { const { t, l } = this.asientoCerca()!; this.accion = null; return this.irASentarse({ que: 'sentarse', icono: '', este: t.este, sur: t.sur, zona: t.zona, id: t.id, asiento: l }, t, l); }
    { const l = pasa ? this.enElSuelo(...corre(L.corre), m) : this.enElSuelo(); if (!l) return pasa ? this.despertar(o) : undefined; this.accion = null; this.hacer({ que: 'sentarse', icono: '', este: l.este, sur: l.sur, asiento: l }); if (pasa) this.accion!.pasa = true; return; }
  }
  /** Se acuesta en el piso: primero se sienta y, desde ahí, se echa para atrás. "o" es la orden que lo pidió, que se repite ya sentado. */
  private tenderse(o: Orden, duerme = false) {
    const p = this.persona, y = p.sentado, L = V.acostarse, m = p.mira, piso = y?.de === 'suelo', x = seno(m) * L.corre, z = seno(m + Math.PI / 2) * L.corre, aca = (e: number, s: number): Asiento => ({ de: 'suelo', este: e, sur: s, mira: m, atras: 0, alto: this.mundo.altura(e, s) }); if (y && !piso) return this.pararse(o);
    const l = (piso ? this.lecho(p.este - x, p.sur - z, m, true) : this.lecho(p.este, p.sur, m)) ?? (duerme ? piso ? aca(p.este - x, p.sur - z) : aca(p.este, p.sur) : null); if (!l) return y ? this.pararse(o) : undefined;
    const dx = seno(l.mira), dz = seno(l.mira + Math.PI / 2), frente = { este: l.este + dx * 3, sur: l.sur + dz * 3 };
    if (!piso) { const e = l.este + dx * L.corre, s = l.sur + dz * L.corre, alla = this.libre(e, s) ? [e, s] : [l.este, l.sur], silla: Asiento = { de: 'suelo', este: alla[0], sur: alla[1], mira: l.mira, atras: S.piso, alto: this.mundo.altura(l.este, l.sur) }; this.hacer({ que: 'sentarse', icono: '', este: silla.este, sur: silla.sur, asiento: silla }); this.accion!.orden = o; return; }
    this.duerme = { obra: null, ...(duerme ? {} : { despierto: true }), mira: l.mira }; this.empezar('acostarse', segundos(L.tarda), frente, { asiento: l, pasa: true });
  }
  /** Dónde se sentaría en el piso sin moverse de ahí: de cara al fuego si hay uno cerca; si no, para donde mira. Si justo ahí hay una piedrita, al lado. */
  private enElSuelo(e = this.persona.este, s = this.persona.sur, justo?: number): Asiento | null {
    const l = this.asiento({ de: 'suelo', este: e, sur: s }, justo); if (l || justo !== undefined || !this.mundo.cercaDeAlgo(e, s, P.radio)) return l;
    for (const r of [0.35, 0.6]) for (let i = 0; i < 8; i++) { const x = e + seno(i * 0.785) * r, z = s + seno(i * 0.785 + Math.PI / 2) * r, y = derecho((a, b) => this.libre(a, b), [e, s], [x, z]) ? this.asiento({ de: 'suelo', este: x, sur: z }) : null; if (y) return y; } return null;
  }
  /** Lo que tiene al lado para sentarse que no es el suelo: lo más cercano que sirva. */
  private asientoCerca(): { t: Tocado; l: Asiento } | null {
    const { este, sur } = this.persona; let mejor: { t: Tocado; l: Asiento } | null = null, cerca = S.cerca;
    this.zonasCerca(este, sur, S.cerca + 3, (zona, z) => { for (const de of ['caidos', 'tocones', 'piedras'] as const) for (const c of de === 'piedras' ? z.cantos : z[de]) {
      if (de === 'piedras' && altoDe(c as Piedra) < S.digno) continue; const q = de === 'caidos' ? this.mundo.lomo(c, este, sur) : c, d = raiz(q.este - este, q.sur - sur) - (de === 'piedras' ? hastaElBorde(c as Piedra, este, sur) : de === 'tocones' ? c.radio : 0.15); if (d >= cerca) continue;
      const t: Tocado = { de, zona, id: c.id, este: q.este, sur: q.sur }, l = this.asiento(t); if (l && derecho((x, y) => this.libre(x, y) || raiz(x - l.este, y - l.sur) < 0.2, [este, sur], [l.este, l.sur])) { cerca = d; mejor = { t, l }; }
    } }); return mejor;
  }
  /** Para qué lado se acostaría ahí: donde entra entero, lo más parejo posible y sin darse mucha vuelta. */
  private lecho(e: number, s: number, g0: number, /** Ya está sentado ahí: se arregla con un suelo menos parejo antes que pararse. */ justo = false): Asiento | null {
    const L = V.acostarse, M = this.mundo, y = M.altura(e, s); let mejor: Asiento | null = null, nota = 1e9; if (y < S.seco || !this.libre(e, s) || M.cercaDeAlgo(e, s, P.radio - 0.004, P.piernas) || M.sobreTronco(e, s)) return null; const [cabeza, , , pies] = L.cuerpo;
    for (let i = 0; i < 16; i++) {
      const g = g0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39, x = seno(g), z = seno(g + Math.PI / 2), h = (d: number) => M.altura(e + x * d, s + z * d), sube = (h(pies) - h(cabeza)) / (pies - cabeza); if (Math.abs(sube) > L.cuesta * (justo ? 2 : 1)) continue;
      if (L.cuerpo.some((d) => { const a = e + x * d, b = s + z * d, q = h(d); return q < S.seco || Math.abs(q - y - sube * d) > L.pozo * (justo ? 2 : 1) || M.cercaDeAlgo(a, b, L.ancho) || M.sobreTronco(a, b) || this.obras.some((o) => construccion(o.clave).fuego && raiz(o.este - a, o.sur - b) < L.fuego); })) continue;
      const n = Math.abs(sube) * 6 + Math.ceil(i / 2) * 0.12; if (n < nota) { nota = n; mejor = { de: 'suelo', este: e, sur: s, mira: g, atras: 0, alto: y }; }
    }
    return mejor;
  }
  /** Dónde se sentaría al tocar eso: en lo que se tocó, en el piso o al lado del fuego. Con un fuego cerca, queda de cara a él; si no, del lado por donde viene. */
  private asiento(t: Tocado | { de: 'suelo'; zona?: undefined; id?: undefined; este: number; sur: number }, justo?: number): Asiento | null {
    const p = this.persona, M = this.mundo, h = (e: number, s: number) => M.altura(e, s); let fuego: Obra | null = null, dF = FUEGO.alcance; for (const o of this.obras) if (o.lena && terminada(o)) { const d = raiz(o.este - t.este, o.sur - t.sur); if (d < dF) { dF = d; fuego = o; } }
    const giros = (n: number, paso: number) => Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * paso);
    const enElPiso = (e: number, s: number, g0: number): Asiento | null => {
      if (!this.libre(e, s) || M.cercaDeAlgo(e, s, P.radio - 0.004, P.piernas) || h(e, s) < S.seco || M.sobreTronco(e, s)) return null; const y = h(e, s);
      for (const g of giros(12, 0.55)) { const x = e - seno(g0 + g) * S.piso, z = s - seno(g0 + g + Math.PI / 2) * S.piso, b = h(x, z); if (b > S.seco && Math.abs(b - y) < S.desnivel && !M.cercaDeAlgo(x, z, 0.2) && !M.sobreTronco(x, z)) return { de: 'suelo', este: e, sur: s, mira: g0 + g, atras: S.piso, alto: b }; } return null;
    };
    /** Una persona parada ahí, de espaldas a algo que tiene esa altura. */ const sirve = (e: number, s: number, alto: number, junto?: Piedra) => { const y = h(e, s); return y > S.seco && alto - y > S.bajo && alto - y < S.alto && (junto ? this.libreJunto(e, s, junto) : this.libre(e, s)); };
    if (t.de === 'suelo') { const { este: e, sur: s } = t; if (justo === undefined) return enElPiso(e, s, fuego ? angulo(fuego.este - e, fuego.sur - s) : p.mira); const l = enElPiso(e, s, justo); return l && l.mira === justo ? l : null; }
    if (t.de === 'obras') { const o = this.obra(t.id)!, g0 = angulo(p.este - o.este, p.sur - o.sur); for (const g of giros(14, 0.45)) { const a = enElPiso(o.este + seno(g0 + g) * S.fuego, o.sur + seno(g0 + g + Math.PI / 2) * S.fuego, g0 + g + Math.PI); if (a && Math.abs(seno((a.mira - g0 - g) / 2)) > 0.9) return a; } return null; }
    const c = this.laCosa(t.de as Sentadero | 'piedras', t.zona!, t.id!); if (!c) return null; const base = { de: t.de as Sentadero | 'piedras', zona: t.zona, id: t.id }, cara: Punto = fuego && raiz(fuego.este - c.este, fuego.sur - c.sur) > 0.6 ? [fuego.este, fuego.sur] : [p.este, p.sur];
    if (t.de === 'caidos') {
      const l = M.lomo(c, t.este, t.sur), lado = (cara[0] - l.este) * l.ne + (cara[1] - l.sur) * l.ns >= 0 ? 1 : -1;
      for (const q of [lado, -lado]) for (const k of giros(9, 0.35)) { const y = M.lomo(c, t.este + l.ns * k, t.sur - l.ne * k), e = y.este + y.ne * q * S.tronco, s = y.sur + y.ns * q * S.tronco; if (sirve(e, s, y.alto)) return { ...base, este: e, sur: s, mira: angulo(y.ne * q, y.ns * q), atras: S.tronco, alto: y.alto }; } return null;
    }
    const g0 = angulo(cara[0] - c.este, cara[1] - c.sur), piedra = t.de === 'piedras' ? deLaPiedra(M, t.zona!, c as Piedra) : null;
    for (const g of giros(16, 0.39)) {
      const x = seno(g0 + g), z = seno(g0 + g + Math.PI / 2);
      if (!piedra) { const d = c.radio + P.radio + 0.01, e = c.este + x * d, s = c.sur + z * d, alto = h(c.este, c.sur) + ASIENTO_TOCON * c.escala; if (sirve(e, s, alto)) return { ...base, este: e, sur: s, mira: g0 + g, atras: d, alto }; continue; }
      for (let d = Math.max(0.42 * c.escala, 0.32); d < 1.5; d += 0.06) {
        const e = c.este + x * d, s = c.sur + z * d; if (!this.libreJunto(e, s, c as Piedra) || piedra.apoyo(e, s) !== null) continue;
        for (const a of S.piedra) { const alto = piedra.apoyo(e - x * a, s - z * a), borde = piedra.apoyo(e - x * (a - 0.12), s - z * (a - 0.12)); if (alto !== null && (borde === null || borde < alto + 0.05) && sirve(e, s, alto, c as Piedra)) return { ...base, este: e, sur: s, mira: g0 + g, atras: a, alto }; } if (d > hastaElBorde(c as Piedra, e, s) + 0.5) break;
      }
    }
    return null;
  }
  /** De dónde tomaría agua: la que tiene al lado o, si no hay, la primera que encuentra yendo hacia lo que se tocó. */
  private orilla(e: number, s: number): { este: number; sur: number } | null {
    const p = this.persona, g0 = angulo(e - p.este, s - p.sur); for (const d of [0.9, 1.3, 1.7]) for (let i = 0; i < 7; i++) { const g = g0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, x = p.este + seno(g) * d, y = p.sur + seno(g + Math.PI / 2) * d; if (this.mundo.altura(x, y) < -0.03) return { este: x, sur: y }; }
    for (let d = 1.9; d < V.tocar.alcance; d += 0.2) { const x = p.este + seno(g0) * d, y = p.sur + seno(g0 + Math.PI / 2) * d; if (this.mundo.altura(x, y) < -0.03) return { este: x, sur: y }; } return null;
  }
  /** Lo que se eligió en el menú de algo que se tocó. Es una orden nueva: deja lo que estaba haciendo, salvo que ya sea eso. */
  private elegida(o: Hacer) {
    const a = this.accion, q = this.posibles(o.a).find((x) => x.que === o.que); if (!q || !q.cerca || a?.que === 'levantarse') return; if (q.porque) return this.avisar(q.porque); if (this.echado) return this.despertar(o); const mas: Partial<Accion> = o.todos && q.que === 'juntar' ? { todos: { este: q.este, sur: q.sur, no: [] } } : {};
    if (this.persona.vuela || this.persona.prepara || a?.que === 'trepar' || a?.que === 'bajar') return;
    if (a && a.id === q.id && a.zona === q.zona && a.que === q.que && !a.bocado) { if (mas.todos) a.todos = mas.todos; else delete a.todos; return; } if (a?.suelta && meter(this.inv, a.cosa!, 1)) this.tirar({ [a.cosa!]: 1 }); /* lo que iba a comer lo guarda */ if (this.persona.sentado || (a?.que === 'sentarse' && a.falta < a.total)) return this.pararse(q.que === 'pararse' ? undefined : o); this.accion = null; this.duerme = null; if (q.que === 'bajar') return this.bajarse(); if (this.persona.alto && !(q.que === 'construir' && this.esta('obras', q.id!))) return this.bajarse({ que: q.que, a: o.a, ...(o.todos ? { todos: true } : {}) }); if (this.persona.alto) return this.hacer(q); this.ir(q, o.a, mas);
  }
  /** Camina hasta donde pueda hacer lo que se eligió, rodeando lo que haya en el medio. Si ya está ahí, lo hace. */
  private ir(q: Opcion, a: Tocado, mas: Partial<Accion> = {}) {
    const p = this.persona, o = this.obra(a.de === 'obras' ? a.id : undefined), x = a.zona !== undefined ? this.laCosa(a.de as Juntable, a.zona, a.id!) : undefined, C = V.acercarse, libre = (e: number, s: number) => this.libre(e, s);
    const para = q.que === 'beber' ? C.agua : a.de === 'arbustos' ? COPA * x!.escala + C.arbusto : a.de === 'piedras' ? this.alLadoDe(x as Piedra) : C.suelo;
    /** Si desde ahí llega dando a lo sumo un paso, sin nada en el medio. */
    const llega = (justo: boolean) => (e: number, s: number) => { if (o) return hastaObra(o, e, s) < V.tocar.obra; const y = q.este - e, z = q.sur - s, d = raiz(y, z); if (a.de === 'piedras' && q.que === 'juntar' && d < para - 0.3) return false; /* no la junta parado encima */ if (d > para + V.tocar.paso) return false; if (q.que === 'beber' && this.mundo.altura(e, s) < -0.25) return false; return !justo || d <= para || derecho(libre, [e, s], [q.este - (y / d) * para, q.sur - (z / d) * para]); };
    if (q.que === 'dormir') return this.hacer(q); /* busca la entrada */ if (q.que === 'sentarse') return this.irASentarse(q, a, q.asiento!); if (llega(true)(p.este, p.sur)) return this.hacer(q, mas);
    this.caminarHasta(q, a, [q.este, q.sur], llega(true), llega(false), mas);
  }
  private irASentarse(q: Opcion, a: Tocado, l: Asiento) { const p = this.persona, llega = (justo: boolean) => (e: number, s: number) => raiz(l.este - e, l.sur - s) < 0.45 && (!justo || derecho((x, y) => this.libre(x, y) || raiz(x - l.este, y - l.sur) < 0.2, [e, s], [l.este, l.sur])); if (llega(true)(p.este, p.sur)) return this.hacer(q); this.caminarHasta(q, a, [l.este, l.sur], llega(true), llega(false)); }
  private caminarHasta(q: Opcion, a: Tocado, hacia: Punto, bien: (e: number, s: number) => boolean, masOMenos: (e: number, s: number) => boolean, mas: Partial<Accion> = {}) {
    const p = this.persona, cuesta = (e: number, s: number) => { if (!this.libre(e, s)) return Infinity; const h = this.mundo.altura(e, s); return h < -V.tocar.hondo ? Infinity : 1 + (h < -0.2 ? 2 : 0) + this.mundo.maleza(e, s) * 0.8 + this.mundo.barro(e, s) * 0.3; }, de: Punto = [p.este, p.sur], tope = V.tocar.alcance + V.tocar.vuelta;
    const ruta = buscarRuta(cuesta, de, hacia, bien, tope) ?? buscarRuta(cuesta, de, hacia, masOMenos, tope); if (!ruta) return mas.todos ? undefined : this.avisar('sin camino'); if (!ruta.length) return q.que === 'dormir' ? this.acostarse(this.obra(q.id)!) /* ya está al lado: volver a pedirlo buscaría el camino otra vez, sin fin */ : this.hacer(q, mas);
    let largo = 0, u = de; for (const r of ruta) { largo += raiz(r[0] - u[0], r[1] - u[1]); u = r; } this.empezar('ir', 1, q, { ruta, luego: { que: q.que, a }, id: q.id, zona: q.zona, ...(q.asiento ? { asiento: q.asiento } : {}), ...mas }); this.accion!.va = segundos(3 + (largo / P.caminar[0]) * 2.5);
  }
  /** Un paso más del camino que buscó. Al llegar a una esquina, pasa a la que sigue. */
  private andando(a: Accion): { e: number; s: number; v: number; falta: number } | null {
    const p = this.persona, r = a.ruta!; while (r.length) { const x = r[0][0] - p.este, y = r[0][1] - p.sur, l = raiz(x, y); if (l < (r.length > 1 ? 0.22 : 0.12)) { r.shift(); continue; } return { e: x / l, s: y / l, v: r.length > 1 ? P.caminar[1] : Math.min(P.caminar[1], 0.5 + l * 3), falta: l + (r.length > 1 ? 1 : 0.51) }; } return null;
  }
  private deNoche() { const e = ESTACIONES[estacionDe(this.tick)], h = this.hora; return h < e.amanece || h > e.anochece - 1; }
  private conSueno() { return this.cuerpo.energia < V.energia.despierto || this.deNoche(); }
  /** Con qué alimentaría el fuego: lo de la mano primero. */
  private conQueArde(): string | null { const q = this.enMano; if (q && material(q).lena) return q; return pilas(this.inv).map(({ p }) => material(p.que)).filter((x) => x.lena).sort((x, y) => x.peso - y.peso)[0]?.clave ?? null; }
  /** Cuántas echaría juntas: las ramas finas van de a un puñado. */
  private cuantasEcha(que: string): number { return Math.min(cuantos(this.inv, que), punado(que)); }
  private entraLena(o: Obra, que: string): boolean { return (o.lena ?? 0) + material(que).lena! * this.cuantasEcha(que) <= FUEGO.lenaMaxima; }
  private hacer(o: Opcion, mas: Partial<Accion> = {}) {
    const a = { este: o.este, sur: o.sur }, C = V.acercarse;
    if (o.que === 'juntar') { const l = o.cosa as Juntable, f = FUENTES[l], x = this.laCosa(l, o.zona!, o.id!)!, no = mas.bocado ? null : noEntra(this.inv, this.da(l, x)); if (no) return this.avisar(no); this.empezar('juntar', segundos(f.segundos), a, { cosa: l, zona: o.zona, id: o.id, cerca: l === 'arbustos' ? COPA * x.escala + C.arbusto : l === 'piedras' ? this.alLadoDe(x as Piedra) : C.suelo, ...mas }); }
    else if (o.que === 'agarrar') { const b = this.bultos.find((x) => x.id === o.id)!; const l = [...Object.keys(b.cosas).map((q) => noEntra(this.inv, q)), ...(b.bolsas ?? []).map((x) => noEntra(this.inv, x.clave))]; if (!mas.bocado && l.length && l.every((x) => x)) return this.avisar(l[0]!); this.empezar('agarrar', segundos(0.95), a, { id: o.id, cerca: C.suelo, ...mas }); }
    else if (o.que === 'beber') this.empezar('beber', segundos(V.agua.segundosTrago), a, { cerca: C.agua, ...mas });
    else if (o.que === 'comer') this.comer(o.cosa!);
    else if (o.que === 'lena') this.empezar('lena', segundos(1.1), a, { id: o.id, cosa: o.cosa, cerca: C.fuego });
    else if (o.que === 'construir') this.ponerPieza(this.obra(o.id)!);
    else if (o.que === 'dormir') { const b = this.obra(o.id)!, l = this.puerta(b); if (raiz(l.este - this.persona.este, l.sur - this.persona.sur) > 0.4 && this.conSueno() && !this.persona.alto) { const llega = (d: number) => (e: number, s: number) => raiz(l.este - e, l.sur - s) < d; this.caminarHasta({ ...o, este: l.este, sur: l.sur }, { de: 'obras', id: b.id, este: b.este, sur: b.sur }, [l.este, l.sur], llega(0.25), llega(1.2)); } else this.acostarse(b); }
    else if (o.que === 'trepar') this.treparse(o);
    else if (o.que === 'sentarse') { const y = o.asiento!; this.empezar('sentarse', segundos(y.de === 'suelo' ? S.tarda[0] : S.tarda[1]), { este: y.este + seno(y.mira) * 3, sur: y.sur + seno(y.mira + Math.PI / 2) * 3 }, { asiento: y, id: o.id, zona: o.zona, cerca: 0 }); }
    else if (o.que === 'desarmar') this.empezar('desarmar', segundos(3), a, { id: o.id });
  }
  private comer(que: string) { if (!material(que).alimento || !cuantos(this.inv, que)) return; if (this.lleno('comer')) return this.avisar('sin hambre'); this.empezar('comer', segundos(V.comer), this.delante(0.5), { cosa: que }); }
  /** Ya no tiene hambre, o sed. */
  lleno(que: 'comer' | 'beber'): boolean { return que === 'comer' ? this.cuerpo.comida >= 98 : this.cuerpo.agua >= 96; }
  /** Lo que comería o tomaría ahora: lo que tiene en la mano o, si no, lo que tenga más a mano. Sea sano o no. "soloMano": sin buscar alrededor. */
  bocado(que: 'comer' | 'beber', soloMano = false): Bocado | null {
    const p = this.persona, q = this.enMano, R = V.consumir.cerca; if ((this.duerme && !this.echado) || this.muerto) return null; if (que === 'comer' && q && material(q).alimento) return { que, de: 'mano', icono: material(q).icono, este: p.este, sur: p.sur, cosa: q };
    if (soloMano || p.nada || p.alto || p.vuela) return null; let r: Bocado | null = null, d = 1e9; const ver = (l: number, b: Bocado) => { if (l < R && l < d) { d = l; r = b; } };
    if (que === 'beber') { for (const l of V.consumir.agua) for (let i = 0; i < 8; i++) { const g = p.mira + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.785, e = p.este + seno(g) * l, s = p.sur + seno(g + Math.PI / 2) * l; if (this.mundo.altura(e, s) < -0.03) return { que, de: 'agua', icono: this.mundo.aguaLimpia(e, s) ? 'beber' : 'turbia', este: e, sur: s }; } return null; }
    const comible = (c: Cantidades | undefined) => Object.keys(c ?? {}).find((m) => c![m] > 0 && material(m).alimento), hasta = (x: { este: number; sur: number }) => raiz(x.este - p.este, x.sur - p.sur);
    this.zonasCerca(p.este, p.sur, R + 1.5, (zona, z) => { for (const l of JUNTABLES) { const m = material(FUENTES[l].da); if (m.alimento) for (const x of z[l]) { const y = hasta(x) - this.medio(l, x); if (y < R && y < d && this.quedan(l, zona, x) > 0) ver(y, { que, de: l, icono: m.icono, este: x.este, sur: x.sur, cosa: m.clave, zona, id: x.id }); } } });
    for (const b of this.bultos) { const m = b.desde <= this.tick && comible(b.cosas); if (m) ver(hasta(b), { que, de: 'bultos', icono: material(m).icono, este: b.este, sur: b.sur, cosa: m, id: b.id }); }
    for (const o of this.obras) { const m = terminada(o) && this.cerca(o) && comible(o.guarda); if (m) ver(hastaObra(o, p.este, p.sur), { que, de: 'obras', icono: material(m).icono, este: o.este, sur: o.sur, cosa: m, id: o.id }); }
    return r;
  }
  /** Se apretó o se soltó el botón de comer o de tomar. Un toque es un bocado o un trago. */
  private alimentarse(o: Consumir) {
    const a = this.accion, p = this.persona; if (!o.que) { this.consume = null; return; } if (this.duerme && !this.echado && !a) return; if (o.sigue) this.consume = o.que;
    if (p.vuela || p.prepara || (a && (a.que === o.que || a.bocado || ['trepar', 'bajar', 'acostarse', 'levantarse', 'sentarse', 'pararse'].includes(a.que)))) return;
    const b = this.lleno(o.que) ? null : this.bocado(o.que); if (this.lleno(o.que)) this.avisar(o.que === 'comer' ? 'sin hambre' : 'sin sed'); if (!b) { this.consume = null; return; } this.darBocado(b); if (!this.accion) this.consume = null;
  }
  private darBocado(b: Bocado) {
    const mas = { bocado: true }, a = { este: b.este, sur: b.sur }, o: Consumir = { tipo: 'consumir', que: b.que }; if (this.echado) return this.despertar(o); if (this.persona.sentado && b.de !== 'mano') return this.pararse(o); this.accion = null;
    if (b.de === 'mano') this.comer(b.cosa!);
    else if (b.de === 'agua') this.ir({ que: 'beber', icono: b.icono, ...a }, { de: 'agua', ...a }, mas);
    else if (b.de === 'bultos') this.ir({ que: 'agarrar', icono: b.icono, ...a, id: b.id }, { de: 'bultos', id: b.id, ...a }, { ...mas, cosa: b.cosa });
    else if (b.de === 'obras') { const g = this.obra(b.id)!.guarda!; if (!--g[b.cosa!]) delete g[b.cosa!]; this.cambio(); this.llevarALaBoca(b.cosa!); }
    else this.ir({ que: 'juntar', icono: b.icono, ...a, cosa: b.de, zona: b.zona, id: b.id }, { de: b.de, zona: b.zona, id: b.id, ...a }, mas);
  }
  private llevarALaBoca(cosa: string) { this.empezar('comer', segundos(V.comer), this.delante(0.5), { cosa, suelta: true }); }
  /** Con el botón apretado sale el que sigue. Caminando, solo come lo que lleva en la mano. */
  private otroBocado() {
    const q = this.consume, p = this.persona, anda = this.pide.rumbo !== null; if (!q || this.accion || p.vuela || p.prepara || (this.duerme && !this.echado)) return; const b = this.lleno(q) ? null : this.bocado(q, anda); if (!b) { if (!anda || this.lleno(q)) this.consume = null; return; }
    this.darBocado(b); if (!this.accion) this.consume = null;
  }
  /** Los que hay para juntar alrededor de un lugar, iguales a ese. */
  private iguales(l: Juntable, t: { este: number; sur: number }, hacer: (zona: string, x: Cosa) => void) { const R = V.juntarTodos; this.zonasCerca(t.este, t.sur, R, (zona, z) => { for (const x of z[l]) if (raiz(x.este - t.este, x.sur - t.sur) < R && this.quedan(l, zona, x) > 0) hacer(zona, x); }); }
  /** Si cerca de eso hay otros iguales para juntar. */
  hayMas(a: Tocado): boolean { let si = false; if (JUNTABLES.includes(a.de as Juntable)) this.iguales(a.de as Juntable, a, (zona, x) => { if (zona !== a.zona || x.id !== a.id) si = true; }); return si; }
  /** Juntando todos: va al más cercano que quede. Si a uno no puede llegar, lo saltea. */
  private irAlSiguiente(l: Juntable, t: Todos) {
    const p = this.persona, r: { d: number; k: string; zona: string; x: Cosa }[] = []; let no: string | null = null;
    this.iguales(l, t, (zona, x) => { const k = `${zona}/${x.id}`; if (t.no.includes(k)) return; const lleno = noEntra(this.inv, this.da(l, x)); if (lleno) no = lleno; else r.push({ d: raiz(x.este - p.este, x.sur - p.sur), k, zona, x }); }); r.sort((a, b) => a.d - b.d || (a.k < b.k ? -1 : 1));
    if (!r.length && no) return this.avisar(no);
    for (const { k, zona, x } of r.slice(0, 4)) { const a = { este: x.este, sur: x.sur, zona, id: x.id }; this.ir({ que: 'juntar', icono: '', cosa: l, ...a }, { de: l, ...a }, { todos: t }); if (this.accion) return; t.no.push(k); }
  }
  private acostarse(o: Obra) { if (this.persona.nada || this.mundo.altura(this.persona.este, this.persona.sur) < 0.05) return; if (this.persona.alto) return this.avisar('primero bajate'); if (!this.conSueno()) return this.avisar('sin sueño'); const p = this.persona; this.duerme = { obra: o.id }; this.empezar('acostarse', segundos(V.refugio.entra), o, { desde: [p.este, p.sur, 0], hasta: [o.este, o.sur, 0] }); }
  /** Se levanta de donde está acostado, y hace lo que se le pidió. Si todavía se estaba acostando, vuelve desde donde iba. */
  private despertar(orden?: Orden) {
    const o = this.obra(this.duerme?.obra ?? undefined), a = this.accion, p = this.persona, mas = orden ? { orden } : {}, entra = a?.que === 'acostarse' ? a : null;
    if (o) { const l = this.puerta(o), t = entra ? avance(entra).tumba : 1; this.empezar('levantarse', segundos(V.refugio.sale[3]), l, { ...mas, desde: [p.este, p.sur, 0], hasta: [l.este, l.sur, 0] }); this.accion!.falta = Math.round(this.accion!.total * (1 - (1 - t) * V.refugio.sale[0])); }
    else { const va = entra ? SENTADO + (1 - SENTADO) * (1 - entra.falta / entra.total) : 1; this.empezar('levantarse', segundos(V.acostarse.levanta), p, mas); this.accion!.falta = Math.max(1, Math.round(this.accion!.total * va)); }
    if (entra && !this.duerme!.despierto) this.duerme!.despierto = true; // no llegó a dormirse
  }
  /** Se para, y hace lo que se le pidió mientras estaba sentado. Si todavía se estaba sentando, vuelve desde donde iba. */
  private pararse(orden?: Orden) {
    const p = this.persona, a = this.accion; if (a?.que === 'pararse') { a.orden = orden; return; } const va = a?.que === 'sentarse' ? 1 - a.falta / a.total : 1; if (a?.que === 'sentarse') p.sentado = a.asiento; const y = p.sentado; if (!y) return;
    this.empezar('pararse', segundos(y.de === 'suelo' ? S.para[0] : S.para[1]), { este: y.este + seno(y.mira) * 3, sur: y.sur + seno(y.mira + Math.PI / 2) * 3 }, orden ? { orden } : {}); this.accion!.falta = Math.max(1, Math.round(this.accion!.total * va));
  }
  /** Recién salido del agua se escurre el pelo, quieto, caminando o al trote. Queda un poco menos mojado. Si esprinta, lo hace cuando afloje, si no pasó mucho. */
  private sacudirse(hondo: number) {
    const p = this.persona, C = V.sacudirse; if (p.nada) { p.chorrea = { quieto: 0, hace: 0 }; return; } const x = p.chorrea; if (!x) return;
    if (hondo > 0.05) { x.quieto = 0; return; } if (++x.hace > segundos(C.vence)) { delete p.chorrea; return; } if ((this.accion && this.accion.que !== 'ir') || this.duerme || p.sentado || p.vuela || p.prepara || this.usa !== null || raiz(p.ve, p.vs) > P.trotar[1] + 0.15) { x.quieto = 0; return; } /* caminando y al trote también puede; esprintando, no */
    if (++x.quieto < segundos(C.espera) + segundos(C.dura)) return; this.cuerpo.mojado = Math.max(0, this.cuerpo.mojado - C.seca); delete p.chorrea;
  }
  /** Deja cosas en el suelo, al lado. */
  private tirar(cosas: Cantidades, a = this.delante(0.55), desde = this.tick, bolsas: Bolsa[] = []) {
    const lugar = this.mundo.altura(a.este, a.sur) > 0.02 ? a : this.seco; let b = this.bultos.find((x) => !x.muerte && x.desde <= this.tick && raiz(x.este - lugar.este, x.sur - lugar.sur) < 0.9); if (!b) this.bultos.push((b = { id: this.siguiente++, este: lugar.este, sur: lugar.sur, cosas: {}, desde }));
    for (const [q, n] of Object.entries(cosas)) if (n > 0) suma(b.cosas, q, n); if (bolsas.length) (b.bolsas ??= []).push(...bolsas); this.cambio();
  }
  /** Lo que lleva se gasta y se golpea al andar. */
  private zarandear(anduvo: number) { const x = trajinar(this.inv, anduvo); if (!x) return; if (x.cae?.length) this.tirarPilas(x.cae); this.avisar(`se ${x.que}`); }
  private tirarPilas(l: Pila[]) { const cosas: Cantidades = {}; for (const p of l) if (!p.bolsa) suma(cosas, p.que, p.n); this.tirar(cosas, undefined, undefined, l.flatMap((p) => p.bolsa ?? [])); }
  /** Avanza lo que está haciendo y, si termina una parte, sigue con la próxima. Con el joystick en movimiento, termina la parte corta y se va; lo largo lo deja. */
  /** Si ya mira hacia lo que va a hacer. */
  private deFrente(a: Accion): boolean { const p = this.persona, x = a.este - p.este, z = a.sur - p.sur; if (raiz(x, z) < 0.05 || (this.pide.rumbo !== null && a.que === 'golpe')) return true; let g = angulo(x, z) - p.mira; g -= Math.round(g / (2 * Math.PI)) * 2 * Math.PI; return Math.abs(g) < 0.35; }
  /** Levanta la herramienta hacia donde se le pide. Si no tiene qué cortar adelante, el golpe va al aire. */
  private golpear() {
    const p = this.persona; if (this.usa === null || !this.herramienta || p.nada || this.duerme || p.sentado || p.vuela) return; this.apunta = this.usa; const b = this.blanco(rumboAMira(this.usa)), dura = segundos(V.hacha.segundos * (this.cuerpo.jadea ? V.hacha.sinAire : 1));
    if (b) return this.empezar('golpe', dura, b.x, { cosa: b.l, zona: b.zona, id: b.x.id, cerca: b.x.radio + V.hacha.lejos }); const g = rumboAMira(this.usa); this.empezar('golpe', dura, { este: p.este + seno(g) * 0.8, sur: p.sur + seno(g + Math.PI / 2) * 0.8 });
  }
  private trabajar() {
    if (this.persona.sale) return; const p = this.persona, a = this.accion;
    if (!a && (p.sentado || this.echado) && (this.pide.rumbo !== null || (this.usa !== null && this.herramienta))) { if (p.sentado) this.pararse(); else this.despertar(); return; }
    if (!a) { this.otroBocado(); if (this.accion) return; return this.golpear(); }
    const seVa = this.pide.rumbo !== null; if (!seVa) delete a.sigue;
    if (a.va && seVa && !a.sigue) { this.accion = null; return; }
    if (a.que === 'ir') { if (!a.va) return this.llego(a); if (!a.ruta!.length || --a.va <= 0) { delete a.va; this.llego(a); } return; }
    if (a.va) { const c = this.camino(a); if (c && a.que === 'construir' && !a.ruta) { if (c.falta < (a.mejor ?? 1e9) - 0.01) { a.mejor = c.falta; a.sin = 0; } else if ((a.sin = (a.sin ?? 0) + 1) > 12) this.rodearlo(a); } if (!c || --a.va <= 0) { delete a.va; if (c && c.falta > (a.asiento ? 0.08 : V.tocar.lejos)) { this.accion = null; if (a.todos && a.que === 'juntar') { a.todos.no.push(`${a.zona}/${a.id}`); this.irAlSiguiente(a.cosa as Juntable, a.todos); } return; } /* no pudo llegar */ } else return; }
    if (seVa && !a.sigue && a.que === 'acostarse') return a.falta === a.total ? (this.accion = null, this.duerme = null, undefined) : this.despertar();
    if (a.que === 'sentarse' && seVa && !a.sigue && !a.pasa) { if (a.falta === a.total) { this.accion = null; this.salirDeAdentro(); } else this.pararse(); return; }
    if (seVa && a.que !== 'sentarse' && a.que !== 'pararse' && a.total > TICKS * 1.4 && a.total - a.falta > 8 && a.que !== 'trepar' && a.que !== 'bajar' && a.que !== 'golpe' && a.que !== 'acostarse' && a.que !== 'levantarse' && a.que !== 'comer') { this.accion = null; return; }
    if (a.que === 'trepar' || a.que === 'bajar') { this.trepando(a); return; }
    if (a.desde) { const [k, de, h] = [avance(a), a.desde, a.hasta!]; p.este = de[0] + (h[0] - de[0]) * k.va; p.sur = de[1] + (h[1] - de[1]) * k.va; } else if ((a.que === 'acostarse' && !a.asiento) || a.que === 'levantarse') { const k = 1 / a.falta; p.este += (a.este - p.este) * k; p.sur += (a.sur - p.sur) * k; }
    if (a.falta === a.total && !a.pasa && !['golpe', 'comer', 'trepar', 'bajar', 'levantarse', 'pararse'].includes(a.que) && raiz(p.ve, p.vs) > (a.asiento ? 0.05 : 0.4)) return; // no se agacha corriendo: antes frena
    if (a.falta === a.total && a.asiento && !a.pasa && a.que === 'sentarse') { // se sienta donde quedó al frenar, en vez de resbalar hasta el lugar
      if (!a.freno && raiz(a.asiento.este - p.este, a.asiento.sur - p.sur) > 0.05) { a.freno = true; if (a.asiento.de === 'suelo' && a.orden) { const o = a.orden; this.accion = null; this.tenderse(o, o.tipo === 'dormir'); if (this.accion) (this.accion as Accion).freno = true; return; } const l = a.asiento.de === 'suelo' ? this.enElSuelo() : null; if (l) { a.asiento = l; a.este = l.este + seno(l.mira) * 3; a.sur = l.sur + seno(l.mira + Math.PI / 2) * 3; } const c = this.camino(a, 0.05); if (c) { a.va = Math.ceil((c.falta / V.acercarse.velocidad) * TICKS * 1.5) + 8; return; } }
    }
    if (a.falta === a.total && !a.pasa && a.que !== 'comer' && (a.que !== 'acostarse' || a.asiento) && a.que !== 'levantarse' && a.que !== 'pararse' && !this.deFrente(a) && (a.gira = (a.gira ?? 0) + 1) < segundos(a.asiento ? 1.6 : 1)) return; /* primero se da vuelta, después se agacha o golpea */ a.falta--; if (a.que === 'golpe') { if (a.falta === Math.round(a.total * (1 - V.hacha.pega))) this.pegar(a); if (a.falta <= 0) { this.accion = null; if (this.usa === null) this.apunta = null; else this.trabajar(); /* si sigue apretado, el próximo sale enseguida */ } return; }
    if (a.asiento) { const k = 1 / (a.falta + 1); p.este += (a.asiento.este - p.este) * k; p.sur += (a.asiento.sur - p.sur) * k; }
    // Lo que se junta ya está en la mano a mitad del gesto; lo que queda es guardarlo, y si quiere irse no hace falta esperarlo.
    if ((a.que === 'juntar' || a.que === 'agarrar') && a.falta > 0) { if (a.falta === Math.round(a.total * (1 - V.agarra))) { if (!this.tomar(a)) { this.accion = null; return; } trabajoSucio(this.cuerpo.piel, a.que); } if (!(seVa && a.lleva)) return; }
    if (a.falta > 0 && !a.lleva) return; this.accion = null; const m = this.inv, c = this.cuerpo; if (!a.lleva) trabajoSucio(c.piel, a.que === 'construir' && a.cosa === 'cavar' ? 'cavar' : a.que);
    if (a.bocado && a.lleva) this.llevarALaBoca(a.lleva);
    else if (a.que === 'juntar') { const l = a.cosa as Juntable, x = this.laCosa(l, a.zona!, a.id!), mas = a.todos ? { todos: a.todos } : {}; if (!seVa && a.todos && !(x && this.quedan(l, a.zona!, x) > 0)) this.irAlSiguiente(l, a.todos); else if (x && !seVa && this.quedan(l, a.zona!, x) > 0) { const no = noEntra(m, this.da(l, x)); if (!no) this.empezar('juntar', a.total, a, { cosa: l, zona: a.zona, id: a.id, cerca: a.cerca, ...mas }); else this.avisar(no); } }
    else if (a.que === 'beber') { c.agua = Math.min(100, c.agua + V.agua.trago); if (!this.mundo.aguaLimpia(a.este, a.sur)) tomarSucia(c, this.tick, this.semilla, this.mundo.aguaQuieta(a.este, a.sur)); if (!seVa && (a.bocado ? this.consume === 'beber' && !this.lleno('beber') : c.agua < 99)) this.empezar('beber', a.total, a, { cerca: a.cerca, ...(a.bocado ? { bocado: true } : {}) }); }
    else if (a.que === 'comer') { const x = material(a.cosa!); if (!a.suelta && !sacar(m, x.clave, 1, this.mano)[x.clave]) return; c.comida = Math.min(100, c.comida + (x.alimento ?? 0)); c.agua = Math.min(100, c.agua + (x.bebida ?? 0)); suma(this.cuenta, 'comidas', 1); this.soltarSiVacio(); this.otroBocado(); }
    else if (a.que === 'fabricar') {
      if (a.remienda !== undefined) { const esa = () => m.puestas.find((x) => x.id === a.remienda), r = esa() && tipoBolsa(esa()!.clave).remienda; if (r && this.pagar(r.costo)) { const b = esa()!; b.uso = Math.max(0, b.uso - r.arregla); } return this.soltarSiVacio(); }
      const r = receta(a.cosa!); if (!this.pagar(r.costo)) return; this.soltarSiVacio(); suma(this.cuenta, 'fabrica', 1);
      // Lo recién hecho queda en las manos: en la barra, si hay lugar.
      for (const [q, n] of Object.entries(r.da)) { const i = m.barra.indexOf(null); if (n === 1 && material(q).herramienta && i >= 0) { m.barra[i] = { que: q, n }; this.mano = i; } else { const s = meter(m, q, n); if (s) this.tirarPilas(material(q).solo && !material(q).herramienta ? [{ que: q, n: 1, bolsa: { id: m.siguiente++, clave: q, uso: 0, partes: tipoBolsa(q).partes.map(() => []) } }] : [{ que: q, n: s }]); } } this.primera('fabrica', r.clave);
    }
    else if (a.que === 'lena') { const o = this.obra(a.id), x = material(a.cosa!), n = o ? sacar(m, x.clave, this.cuantasEcha(x.clave), this.mano)[x.clave] ?? 0 : 0; if (!o || !n) return; o.lena = Math.min(FUEGO.lenaMaxima, (o.lena ?? 0) + x.lena! * n); this.soltarSiVacio(); this.cambio(); }
    else if (a.que === 'construir') this.piezaPuesta(this.obra(a.id), seVa);
    else if (a.que === 'desarmar') { const o = this.obra(a.id); if (!o) return; const cosas: Cantidades = {}; let resto = 0; for (const [q, n] of Object.entries(gastado(o))) { const x = n * COLOCAR.devuelve + resto; if (Math.floor(x)) suma(cosas, q, Math.floor(x)); resto = x - Math.floor(x); } for (const [q, n] of Object.entries(o.guarda ?? {})) suma(cosas, q, n); this.obras.splice(this.obras.indexOf(o), 1); this.mundo.construido(paredesDe(this.obras)); this.cambio(); if (Object.values(cosas).some((n) => n > 0) || o.bolsas?.length) this.tirar(cosas, { este: o.este, sur: o.sur }, this.tick, o.bolsas); }
    else if (a.que === 'levantarse') { if (this.duerme && this.duerme.obra === null && !this.duerme.despierto) durmioAfuera(c.piel); this.duerme = null; if (a.orden && !seVa) this.cumplir(a.orden); }
    else if (a.que === 'sentarse') { this.duerme = null; p.sentado = a.asiento; if (a.orden && !seVa) this.cumplir(a.orden); else suma(this.cuenta, 'sentadas', 1); }
    else if (a.que === 'pararse') { delete p.sentado; this.salirDeAdentro(); if (a.orden && !seVa) this.cumplir(a.orden); }
    else if (a.que === 'acostarse') { delete p.sentado; if (!this.duerme!.despierto) { suma(this.cuenta, 'suenos', 1); if (this.duerme!.obra !== null) this.cama = this.duerme!.obra; } }
  }
  /** Llegó hasta lo que se eligió: lo hace, si todavía se puede y no quedó trabado lejos. */
  private llego(a: Accion) { this.accion = null; const q = this.posibles(a.luego!.a).find((x) => x.que === a.luego!.que); const t = a.todos, sigue = () => { t!.no.push(`${a.zona}/${a.id}`); this.irAlSiguiente(a.luego!.a.de as Juntable, t!); }; if (a.ruta!.length) return t ? sigue() : this.avisar('sin camino'); if (a.asiento) return this.hacer({ que: 'sentarse', icono: '', este: a.este, sur: a.sur, id: a.id, zona: a.zona, asiento: a.asiento }); /* el lugar que eligió al salir */ if (!q?.cerca) return t ? sigue() : undefined; if (q.porque) return this.avisar(q.porque); if (q.que === 'dormir') return this.acostarse(this.obra(q.id)!); this.hacer(q, { ...(t ? { todos: t } : {}), ...(a.bocado ? { bocado: true, ...(q.que === 'agarrar' ? { cosa: a.cosa } : {}) } : {}) }); }
  /** Agarra lo que vino a buscar. Si ya no está o no entra, devuelve false. */
  private tomar(a: Accion): boolean {
    const m = this.inv;
    if (a.que === 'juntar') {
      const l = a.cosa as Juntable, f: Fuente = FUENTES[l], x = this.laCosa(l, a.zona!, a.id!), n = x ? this.quedan(l, a.zona!, x) : 0; if (n <= 0) return false; const da = this.da(l, x!); if (!a.bocado) { const no = noEntra(m, da); if (no || meter(m, da, 1)) { this.avisar(no ?? 'mochila llena'); return false; } suma(this.cuenta, da, 1); }
      this.primera('junta', da); const g = this.cambios[a.zona!]?.[a.id!]?.[2]; this.anotarCambio(a.zona!, a.id!, n === 1 && !f.repone ? [this.tick, -1] : g ? [this.tick, n - 1, g] : [this.tick, n - 1]); a.lleva = da; return true;
    }
    const b = this.bultos.find((x) => x.id === a.id); if (!b) return false; if (a.bocado) { const q = a.cosa!; if (!b.cosas[q]) return false; if (!--b.cosas[q]) delete b.cosas[q]; if (!Object.keys(b.cosas).length && !b.bolsas) this.bultos.splice(this.bultos.indexOf(b), 1); a.lleva = q; this.cambio(); return true; } let sobra: string | null = null;
    b.bolsas = b.bolsas?.filter((x) => { if (meterBolsa(m, x)) { a.lleva ??= x.clave; return false; } sobra = noEntra(m, x.clave) ?? 'mochila llena'; return true; }); if (!b.bolsas?.length) delete b.bolsas;
    for (const [q, n] of Object.entries(b.cosas)) { const s = meter(m, q, n); if (s < n) a.lleva ??= q; if (s) { b.cosas[q] = s; sobra = noEntra(m, q) ?? 'mochila llena'; } else delete b.cosas[q]; }
    if (sobra) this.avisar(sobra); else this.bultos.splice(this.bultos.indexOf(b), 1); this.cambio(); return !!a.lleva;
  }
  private soltarSiVacio() { if (this.mano !== null && !this.inv.barra[this.mano]) this.mano = null; }
  /** Lo que cortaría mirando hacia ahí: lo más cercano que quede adelante. */
  private blanco(mira: number): { l: Talable; x: Cosa; zona: string } | null {
    const p = this.persona; if (p.alto > 0.35) return null; const K = V.hacha, fe = seno(mira), fs = seno(mira + Math.PI / 2); let mejor: { l: Talable; x: Cosa; zona: string; d: number } | null = null;
    this.zonasCerca(p.este, p.sur, K.alcance + 1.5, (zona, z) => { for (const l of ['arboles', 'arbustos'] as const) for (const x of z[l]) { const e = x.este - p.este, s = x.sur - p.sur, c = raiz(e, s), d = c - x.radio; if (d > K.alcance || (this.cambios[zona]?.[x.id]?.[1] ?? 0) < 0 || (c > 0.05 && (e * fe + s * fs) / c < seno(Math.PI / 2 + K.abre))) continue; if (!mejor || d < mejor.d) mejor = { l, x, zona, d }; } });
    return mejor;
  }
  /** Un hachazo. Le da a lo que apuntó al levantar el hacha, si sigue ahí; si no, a lo que tenga adelante. */
  private pegar(a: Accion) {
    const p = this.persona; let b: { l: Talable; x: Cosa; zona: string } | null = null;
    if (a.id === undefined) return; /* al aire */ { const l = a.cosa as Talable, x = this.laCosa(l, a.zona!, a.id); if (x && (this.cambios[a.zona!]?.[a.id]?.[1] ?? 0) >= 0 && raiz(x.este - p.este, x.sur - p.sur) - x.radio < V.hacha.alcance + 0.25) b = { l, x, zona: a.zona! }; }
    b ??= this.blanco(p.mira); if (!b) return; trabajoSucio(this.cuerpo.piel, 'golpe'); const { l, x, zona } = b, t = TALAR[l], antes = this.cambios[zona]?.[x.id], golpes = (antes?.[2] ?? 0) + 1;
    if (golpes < t.golpes + Math.floor(t.golpesPorEscala * x.escala)) { this.anotarCambio(zona, x.id, [antes?.[0] ?? this.tick - 100 * TICKS_DIA, antes?.[1] ?? 0, golpes]); return; }
    // Cae para el lado contrario a quien lo cortó, y lo que da queda en el suelo.
    const c = raiz(x.este - p.este, x.sur - p.sur) || 1, da = loQueTala(l, x.escala); this.anotarCambio(zona, x.id, [this.tick, -1]); suma(this.cuenta, l, 1); this.primera('tala', l);
    const largo = l === 'arboles' ? 1.1 : 0; this.tirar(da, { este: x.este + ((x.este - p.este) / c) * largo, sur: x.sur + ((x.sur - p.sur) / c) * largo }, this.tick + (l === 'arboles' ? segundos(2.4) : 0));
  }

  // --- Construir ---
  /** Dónde quedaría esa construcción si se colocara ahora, y por qué no se puede, si no se puede. */
  probarLugar(clave: string, orientacion: Orientacion): { este: number; sur: number; motivo: string | null } { const p = this.persona, l = lugarDelante(clave, orientacion, p.este, p.sur, p.mira); return { ...l, motivo: motivo(this.mundo, this.obras, clave, orientacion, l.este, l.sur, p) }; }
  private colocar(clave: string, orientacion: Orientacion) {
    if (this.persona.alto) return this.avisar('primero bajate'); const t = construccion(clave), l = this.probarLugar(clave, orientacion); if (l.motivo) return this.avisar(l.motivo); if (!Object.keys(costoDe(t)).some((q) => this.tiene(q))) return this.avisar('faltan materiales');
    const o: Obra = { id: this.siguiente++, clave, este: l.este, sur: l.sur, orientacion, hechas: 0 }, m = medidas(t, orientacion); this.obras.push(o);
    // Lo suelto que había en el piso queda debajo, y corre las piedras chicas de alrededor para poder trabajar.
    const aire = (q: string) => (q === 'piedras' ? t.junto + 0.6 : 0.15);
    this.zonasCerca(l.este, l.sur, 3, (zona, z) => { for (const q of ['ramas', 'piedras', 'juncos'] as const) for (const x of z[q]) if (x.radio === 0 || x.escala < 0.8) if (Math.abs(x.este - l.este) < m.ancho / 2 + aire(q) && Math.abs(x.sur - l.sur) < m.alto / 2 + aire(q)) this.anotarCambio(zona, x.id, [this.tick, -1]); });
    this.cambio(); this.ponerPieza(o);
  }
  private ponerPieza(o: Obra) {
    const t = construccion(o.clave), q = gastaPieza(t, o.hechas); if (q && !this.tiene(q)) return this.avisar('faltan materiales');
    // Lo que queda alto no se pone en puntas de pie: se sube al armazón, y se baja cuando la pieza que sigue va en otro lado.
    const p = this.persona, alla = subidaDeTrabajo(o), ya = alla && this.esta('obras', o.id) && raiz(alla.este - p.este, alla.sur - p.sur) < 0.3, luego = { que: 'construir' as const, a: { de: 'obras' as const, id: o.id, este: o.este, sur: o.sur } }; if (p.alto && !ya) return this.bajarse(luego); if (alla && !ya) return this.empezar('trepar', this.tardaEn(alla.alto, T.tardaTecho), { este: 2 * o.este - alla.este, sur: 2 * o.sur - alla.sur }, { id: o.id, cosa: 'techo', cerca: V.acercarse.obra, luego });
    const e = t.etapas[etapaDe(t, o.hechas).etapa]; const l = puestoDeTrabajo(o, this.persona.este, this.persona.sur); this.empezar('construir', segundos(e.segundos), { este: l.paraEste, sur: l.paraSur }, { id: o.id, cosa: e.gesto, cerca: V.acercarse.obra, ...(q ? { con: cualUsa(this.inv, q, this.mano) ?? Object.keys(this.pagar({ [q]: 1 }, true)!)[0] } : {}) });
  }
  private piezaPuesta(o: Obra | undefined, seVa: boolean) {
    if (!o) return; const t = construccion(o.clave), q = gastaPieza(t, o.hechas); const u = q ? Object.keys(this.pagar({ [q]: 1 }) ?? {})[0] : null; if (q && !u) return this.avisar('faltan materiales'); if (u) suma((o.uso ??= {}), u, 1); this.soltarSiVacio(); o.hechas++; this.cambio();
    if (o.hechas > 1 || t.etapas.length === 1) { this.mundo.construido(paredesDe(this.obras)); if (!this.persona.alto) this.salirDeAdentro(); }
    if (!terminada(o)) { if (!seVa) this.ponerPieza(o); return; }
    if (t.alTerminar) o.lena = Math.min(FUEGO.lenaMaxima, Math.max(t.alTerminar.lena, t.alTerminar.parte * Object.entries(gastado(o)).reduce((s, [m, n]) => s + (material(m).lena ?? 0) * n, 0))); suma(this.cuenta, 'construye', 1); this.primera('construye', t.clave);
  }
  /** Si lo que se acaba de levantar lo toca, da un paso al costado. */
  private salirDeAdentro() { const p = this.persona; if (this.libre(p.este, p.sur)) return; const q = this.empujar(p.este, p.sur), a = this.libre(q.e, q.s) ? { este: q.e, sur: q.s } : this.lugarLibre(p.este, p.sur); p.sale = [a.este, a.sur]; }
  /** Ese paso al costado, caminando. */
  private apartarse() { const p = this.persona, [e, s] = p.sale!, x = e - p.este, y = s - p.sur, d = raiz(x, y), v = Math.min(P.caminar[1], raiz(p.ve, p.vs) + P.arranca * DT), k = d > v * DT ? (v * DT) / d : 1; if (d > 1e-6) { p.ve = (x / d) * v; p.vs = (y / d) * v; } p.este += x * k; p.sur += y * k; if (k === 1) delete p.sale; }
  /** El fuego gasta leña de corrido, haya o no alguien cerca, y más con frío. */
  private arder() { let cambia = false; for (const o of this.obras) if (o.lena) { const antes = Math.ceil(o.lena); o.lena = Math.max(0, o.lena - 30 * H * (FUEGO.gastoMinimo + (FUEGO.gastoPleno - FUEGO.gastoMinimo) * Math.min(1, frioDe(this.tick) / FUEGO.frioPleno))); if (Math.ceil(o.lena) !== antes) cambia = true; } if (cambia) this.cambio(); }
  get dias(): number { return diaDe(this.tick) + 1; }

  /** Si se puede estar parado ahí: afuera de todo lo duro. En el agua sí: se camina o se nada. */
  libre(e: number, s: number): boolean { if (!this.pasan) return !this.mundo.cercaDeAlgo(e, s, P.radio - 0.004, P.piernas, false); let hay = false; this.duros(e, s, P.radio - 0.004, () => { hay = true; }); return !hay; }
  /** Lo mismo, pero pudiendo arrimarse a una piedra para sentarse en ella. */
  private libreJunto(e: number, s: number, suya: Piedra): boolean { let bien = true; this.mundo.duros(e, s, P.radio - 0.004, (x, y, r, de) => { if (de !== suya || raiz(x - e, y - s) < r + S.junto + (suya.escala < datosMundo.piedraPasable ? P.piernas : 0)) bien = false; }, 0, P.piernas); return bien; }
  /** Cuánto ocupa algo del lado de quien juega, y a cuánto de su medio se para para juntarlo. */
  private medio(l: Tocado['de'], x: Cosa): number { return l === 'arbustos' ? COPA * x.escala : l === 'piedras' ? hastaElBorde(x as Piedra, this.persona.este, this.persona.sur) : x.radio; }
  private alLadoDe(x: Piedra): number { return Math.max(V.acercarse.suelo, hastaElBorde(x, this.persona.este, this.persona.sur) + P.radio + V.acercarse.piedra); }
  /** Corre un punto hasta que no toque nada duro. Devuelve hacia dónde lo empujaron, si lo empujaron. */
  private empujar(e: number, s: number): { e: number; s: number; ne: number; ns: number } {
    const r = { e, s, ne: 0, ns: 0 }, cerca: number[] = []; this.duros(e, s, P.radio + 0.5, (x, y, radio) => cerca.push(x, y, radio));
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

  // --- Saltar, treparse y estar arriba de algo ---
  /** Los círculos que en este tick no frenan: los de aquello en lo que está parado o por encima de lo que pasa. */ private pasan: number[] | null = null; private pasanPiedras: Piedra[] = []; private altas = new Map<string, Arriba | null>(); private altasDe = -1;
  private duros(e: number, s: number, radio: number, hacer: (e: number, s: number, r: number, de?: Puesta) => void) { const l = this.pasan; if (!l) return this.mundo.duros(e, s, radio, hacer, 0, P.piernas, false); this.mundo.duros(e, s, radio, (x, y, r, de) => { if (de ? this.pasanPiedras.some((q) => q.este === de.este && q.sur === de.sur) : l.some((v, i) => i % 3 === 0 && v === x && l[i + 1] === y)) return; hacer(x, y, r); }, 0, P.piernas, false); }
  private esta(de: Sobre['de'], id: number, zona?: string): boolean { const s = this.persona.sobre; return !!s && s.de === de && s.id === id && s.zona === zona; }
  /** La parte de arriba de una piedra o de una construcción terminada, si tiene. */
  lodeArriba(x: Sobre): Arriba | null {
    if (this.altasDe !== this.version || this.altas.size > 200) { this.altas.clear(); this.altasDe = this.version; } const k = `${x.de}/${x.zona}/${x.id}`; let r = this.altas.get(k); if (r !== undefined) return r;
    if (x.de === 'obras') { const o = this.obra(x.id); r = o ? deLaObra(this.mundo, o) : null; } else { const c = this.laCosa('piedras', x.zona!, x.id) as Piedra | undefined; r = c && (this.cambios[x.zona!]?.[c.id]?.[1] ?? 0) >= 0 ? deLaPiedra(this.mundo, x.zona!, c) : null; } this.altas.set(k, r); return r;
  }
  /** Lo mismo, para dibujar: también el armazón en el que está trabajando. */
  pisoDe(x: Sobre): Arriba | null { const o = x.de === 'obras' ? this.obra(x.id) : undefined; return o && !terminada(o) ? deLaObra(this.mundo, o, true) : this.lodeArriba(x); }
  /** Cada tantos metros apoya un pie, una vez el de un lado y otra el del otro, y gasta el pasto. */
  private gastar(anduvo: number, fe: number, fs: number) {
    const p = this.persona, G = datos.senderos, n = Math.floor(p.andado / G.paso); if (anduvo < 1e-4 || n === Math.floor((p.andado - anduvo) / G.paso)) return; const e = fe / anduvo, s = fs / anduvo, l = n % 2 ? G.costado : -G.costado;
    pisar(this.senderos, p.este + s * l, p.sur - e * l, e, s, this.tick, this.carga > G.carga ? 2 : 1);
  }
  private altasCerca(e: number, s: number, r: number): Arriba[] {
    const l: Arriba[] = [], suma = (x: Sobre) => { const y = this.lodeArriba(x); if (y) l.push(y); }; this.zonasCerca(e, s, r + 1.2, (zona, z) => { for (const c of z.piedras) if (raiz(c.este - e, c.sur - s) < r + c.escala * 0.6 && !pisable(c)) suma({ de: 'piedras', zona, id: c.id }); }); for (const o of this.obras) if (construccion(o.clave).techo && hastaObra(o, e, s) < r) suma({ de: 'obras', id: o.id }); return l;
  }
  private cercanas: Arriba[] = [];
  /** Antes de moverse: qué tiene cerca para pararse, y qué deja de frenarlo porque está más alto que eso. */
  private verArriba() {
    const p = this.persona; this.pasan = null; this.pasanPiedras = []; this.cercanas = []; if (!p.vuela && !p.alto) return; const y = this.mundo.altura(p.este, p.sur) + p.alto, l: number[] = []; this.cercanas = this.altasCerca(p.este, p.sur, 1.3); const s = p.sobre, o = s?.de === 'obras' ? this.obra(s.id) : undefined; if (o) l.push(...paredesDe([o]));
    for (const x of this.cercanas) { let toca = false; if (x.piedra) toqueDe(x.piedra, p.este, p.sur, P.radio - 0.01, () => { toca = true; }); for (let i = 0; i < x.choca.length; i += 3) if (raiz(x.choca[i] - p.este, x.choca[i + 1] - p.sur) < x.choca[i + 2] + P.radio - 0.01) toca = true; if (toca || y >= (x.apoyo(p.este, p.sur) ?? x.cima) - 0.08 || (s && this.esta(x.de, x.id, x.zona)) || (p.salva && x.piedra && (p.salva.id === x.id && p.salva.zona === x.zona || x.cima < y + (Math.max(0, p.sube) * p.sube) / (2 * J.peso))) || (s && x.cima <= y + T.escalon)) { l.push(...x.choca); if (x.piedra) this.pasanPiedras.push(x.piedra); } }
    this.pasan = l;
  }
  /** Está agachado de verdad: para trabajar con las manos se acomoda como haga falta, y al terminar vuelve a agacharse. Comer se come agachado. */
  get agachado(): boolean { return !!this.persona.agachado && (!this.accion || this.accion.que === 'comer'); }
  private agacharse(o: Agachar) {
    const p = this.persona, a = this.accion; if (p.sentado) return a ? undefined : this.pararse(o); if (p.nada || (a && ['trepar', 'bajar', 'sentarse', 'pararse', 'acostarse', 'levantarse'].includes(a.que))) return;
    if (p.agachado) { delete p.agachado; return; } if (-this.mundo.altura(p.este, p.sur) - p.alto > G.hondo) return this.avisar('hondo para agacharse'); p.agachado = true;
  }
  private saltar() {
    const p = this.persona, a = this.accion; if (p.sentado || (a?.que === 'sentarse' && a.falta < a.total)) return this.pararse(); if (p.nada || p.vuela || p.prepara || (a && ['acostarse', 'levantarse', 'trepar', 'bajar'].includes(a.que))) return; if (-this.mundo.altura(p.este, p.sur) - p.alto > J.hondo) return this.avisar('hondo para saltar');
    if (p.sobre && !this.lodeArriba(p.sobre)) return; /* colgado de un armazón no hay de dónde tomar impulso */ this.accion = null; delete p.salva; delete p.agachado; if (this.aLaPiedra()) return; p.prepara = segundos(J.prepara[raiz(p.ve, p.vs) > 1 ? 1 : 0]);
  }
  /** Si tiene una piedra adelante, el salto es por ella: a las medianas las pasa por encima y arriba de una grande cae parado. Solo a una más alta que el torso hay que treparse. Devuelve si se está trepando. */
  private aLaPiedra(): boolean {
    const p = this.persona, r = this.pide.rumbo, v = raiz(p.ve, p.vs), g = r === null ? p.mira : rumboAMira(r), tope = P.radio + T.alSaltar[0] + T.alSaltar[1] * v, cerca = p.alto > 0.05 ? null : this.piedraDelante(g, tope); if (!cerca) return false; const grande = cerca.alto < T.minimo ? this.piedraDelante(g, Math.min(tope, cerca.d + T.detras), T.minimo) : null, hay = grande ?? cerca; /* una piedrita al pie de una grande no la tapa */ const { q, d, alto } = hay;
    if (alto < T.torso) { p.salva = { zona: q.zona!, id: q.id, hacia: g, alto, largo: d }; return false; }
    this.subirA(q, d, alto, g, entre(0, (v - P.caminar[1]) / (P.esprintar[0] - P.caminar[1]), 1)); return true;
  }
  /** La primera piedra que toca yendo para ese lado, a cuántos metros y qué tan alta es desde donde está parado. */
  private piedraDelante(g: number, tope: number, minimo = T.salva[0]): { q: Arriba; d: number; alto: number } | null {
    const p = this.persona, x = seno(g), y = seno(g + Math.PI / 2), piso = this.mundo.altura(p.este, p.sur); let mejor: { q: Arriba; d: number; alto: number } | null = null;
    for (const q of this.altasCerca(p.este, p.sur, tope + 1)) {
      if (!q.piedra) continue; const l = [0, -T.costado, T.costado].map((k) => alToque(q.piedra!, p.este + y * k, p.sur - x * k, x, y, tope)), d = l.find((v) => v !== null) ?? null, alto = q.cima - piso;
      if (d !== null && d < (mejor?.d ?? tope) && alto >= minimo && alto <= T.maximo) mejor = { q, d, alto };
    }
    return mejor;
  }
  private subirA(q: Arriba, d: number, alto: number, g: number, prisa: number) {
    const p = this.persona, c = this.cuerpo, x = seno(g), y = seno(g + Math.PI / 2), baja = Math.min(1, alto / T.minimo);
    this.empezar('trepar', Math.round(this.tardaEn(alto, T.tarda) * (1 + (T.corriendo - 1) * prisa)), { este: p.este + x * d, sur: p.sur + y * d }, { id: q.id, zona: q.zona, cerca: P.radio + 0.03 + T.envion * prisa, ...(prisa ? { prisa } : {}) });
    if (this.modo !== 'paseo') { c.aliento = Math.max(0, c.aliento - (T.aire[0] + (T.aire[1] - T.aire[0]) * prisa) * baja * (1 + J.aireCarga * this.carga)); if (c.aliento <= 0) c.jadea = true; }
  }
  private despegar() {
    const p = this.persona, c = this.cuerpo, r = this.pide.rumbo, v = raiz(p.ve, p.vs), corre = entre(0, (v - 1) / 4, 1), agua = entre(0, (-this.mundo.altura(p.este, p.sur) - p.alto) / J.hondo, 1);
    p.sube = (J.quieto + (J.carrera - J.quieto) * corre) * (1 - J.carga * this.carga) * (c.jadea ? J.sinAire : 1) * (1 - 0.4 * agua); p.vuela = true; p.sobre = null;
    // Casi parado, el impulso también lo lleva hacia donde va el joystick.
    if (r !== null && v < J.adelante) { const g = (r / RUMBOS) * 2 * Math.PI, q = J.adelante * (1 - J.carga * this.carga) * (1 - 0.5 * agua); p.ve = seno(g) * q; p.vs = -seno(g + Math.PI / 2) * q; }
    if (p.salva) this.porLaPiedra(p.salva, v);
    if (this.modo !== 'paseo') { c.aliento = Math.max(0, c.aliento - (J.aire[0] + (J.aire[1] - J.aire[0]) * corre) * (1 + J.aireCarga * this.carga)); if (c.aliento <= 0) c.jadea = true; } suma(this.cuenta, 'saltos', 1);
  }
  /** Salta por la piedra que tiene adelante, tan alto y tan lejos como haga falta: una mediana la pasa entera; en una grande cae arriba, más adentro cuanto más rápido venía. Si venía tan rápido que la pasa, sigue de largo. */
  private porLaPiedra(S0: NonNullable<Persona['salva']>, v: number) {
    const p = this.persona, c = this.cuerpo, G = J.peso, /** Lo que el paso de a ticks le saca al impulso. */ pierde = (G * DT) / 2, x = this.lodeArriba({ de: 'piedras', zona: S0.zona, id: S0.id }); if (!x?.piedra) { delete p.salva; return; }
    const piso = this.mundo.altura(p.este, p.sur) + p.alto, alto = Math.max(0, x.cima - piso), alla = (g: number, d: number) => [p.este + seno(g) * d, p.sur + seno(g + Math.PI / 2) * d] as const; let g = S0.hacia, q: number;
    /** Entre qué distancias hay dónde pararse yendo para ese lado, y qué tan alto es lo más alto de ahí. */ const franja = (h: number): [number, number, number] | null => { let a = -1, b = -1, m = alto; for (let d = 0; d < 5; d += 0.04) { const y = x.apoyo(...alla(h, d)); if (y === null) continue; if (a < 0) a = d; b = d; m = Math.max(m, y - piso); } return a < 0 ? null : [a, b, m]; };
    if (alto < T.minimo) {
      const L = S0.largo + 4, [e, s] = alla(g, L), vuelta = alToque(x.piedra, e, s, -seno(g), -seno(g + Math.PI / 2), L), largo = L - (vuelta ?? L - S0.largo - 0.3) + P.radio, l = franja(g), h = l?.[2] ?? alto, tope = Math.max(v, T.salva[2]), sale = p.sube; q = v;
      // Cuando vuelve a estar a la altura de la piedra ya tiene que haber pasado lo de arriba: si a lo más rápido que puede no llega, salta un poco más alto.
      for (let mas = 0; mas < 0.35; mas += 0.05) { const y = Math.max(sale - pierde, Math.sqrt(2 * G * (h + T.salva[1] + mas)) * (c.jadea ? 0.95 : 1)); p.sube = y + pierde; const t = (y + Math.sqrt(Math.max(0, y * y - 2 * G * h))) / G, pide = Math.max((largo * G) / (2 * y), l ? (l[1] + 0.12) / t : 0); q = Math.max(v, Math.min(tope, pide)); if (pide <= tope) break; } S0.cae = p.sube;
    } else {
      let l = franja(g); if (!l || l[1] - l[0] < 0.16) { g = S0.hacia = angulo(x.este - p.este, x.sur - p.sur); const d = raiz(x.este - p.este, x.sur - p.sur); l = franja(g) ?? [d, d, alto]; }
      p.sube = Math.sqrt(2 * G * (l[2] + T.salva[1])) + pierde; S0.cae = Math.sqrt(2 * G * T.salva[1]) + pierde; const t = (p.sube + S0.cae) / G - DT; let desde = Math.min(l[0] + T.cae[0], (l[0] + l[1]) / 2), h = -1e9;
      for (let d = desde; d <= Math.min(l[0] + T.cae[1], l[1] - 0.12); d += 0.05) { const y = x.apoyo(...alla(g, d)); if (y !== null && y > h + 0.01) { h = y; desde = d; } } // busca lo más alto, que es lo más parejo: en el borde se resbala
      const llega = v * t; q = (llega > l[1] + P.radio * 2 ? llega : entre(desde, llega, Math.max(desde, l[1] - 0.12))) / t;
      if (this.modo !== 'paseo') c.aliento = Math.max(0, c.aliento - T.aire[0] * (alto / T.torso));
    }
    p.ve = seno(g) * q; p.vs = seno(g + Math.PI / 2) * q;
  }
  /** Después de moverse: cae, apoya, o sigue el relieve de lo que tiene abajo. */
  private alturas() {
    const p = this.persona; if (p.nada) { p.vuela = false; p.sobre = null; p.sube = 0; delete p.salva; return; } if (!p.vuela && !p.alto) return; if (this.accion?.que === 'trepar' || (this.accion?.que === 'bajar' && !this.accion.brinca)) return;
    const suelo = this.mundo.altura(p.este, p.sur), antes = this.mundo.altura(p.antesEste, p.antesSur) + p.alto;
    if (!p.vuela) {
      const o = p.sobre?.de === 'obras' ? this.obra(p.sobre.id) : undefined; if (o && !terminada(o)) { if (this.pide.rumbo !== null && !this.accion) this.bajarse(); return; } // trabajando arriba del armazón
      let mejor: Arriba | null = null, alto = -1e9; for (const x of this.cercanas) { const y = x.apoyo(p.este, p.sur); if (y !== null && y > alto && Math.abs(y - antes) < T.escalon + 0.1) { alto = y; mejor = x; } }
      if (mejor && alto - suelo > 0.02) { p.sobre = { de: mejor.de, id: mejor.id, ...(mejor.zona !== undefined ? { zona: mejor.zona } : {}) }; const tope = (T.escalando + 2 * raiz(p.ve, p.vs)) * DT; p.alto = Math.max(0, entre(antes - tope, alto, antes + tope) - suelo); return; } // un escalón se sube y se baja de a poco
      // Se terminó lo de abajo: da el paso al aire.
      p.alto = Math.max(0, antes - suelo); if (p.prepara) { p.prepara = 0; return this.despegar(); } // justo iba a saltar: salta desde el borde
      p.vuela = true; p.sobre = null; p.sube = 0.4; const v = raiz(p.ve, p.vs); if (v > 0.05 && v < 1.5) { p.ve *= 1.5 / v; p.vs *= 1.5 / v; } return;
    }
    const hundido = -(antes) > 0.4; p.sube -= J.peso * DT; if (hundido) p.sube *= 0.86; const ahora = antes + p.sube * DT; let piso = suelo, sobre: Sobre | null = null;
    for (const x of this.cercanas) { const y = x.apoyo(p.este, p.sur); if (y !== null && y > piso && antes >= y - 0.12 && !(this.accion?.brinca && this.accion.id === x.id && this.accion.zona === x.zona)) { piso = y; sobre = { de: x.de, id: x.id, ...(x.zona !== undefined ? { zona: x.zona } : {}) }; } }
    p.alto = Math.max(ahora, piso) - suelo;
    if (p.sube <= 0 && ahora <= piso) { p.vuela = false; delete p.salva; p.sube = 0; p.sobre = sobre; if (!sobre) p.alto = 0; p.ve *= J.alCaer; p.vs *= J.alCaer; } else if (-suelo > A.nada && -ahora > 0.95) { p.nada = true; p.vuela = false; p.sube = 0; }
    // Si cayó contra el costado de algo, se corre hacia afuera mientras baja.
    if (!sobre && !(p.salva && p.sube > -(p.salva.cae ?? 0))) for (const x of this.cercanas) { const c = x.apoyo(p.este, p.sur); if (c !== null && antes >= c - 0.12) continue; const l = [...x.choca]; if (x.piedra) toqueDe(x.piedra, p.este, p.sur, P.radio, (a, b, r) => l.push(a, b, r)); for (let i = 0; i < l.length; i += 3) { const e = p.este - l[i], s = p.sur - l[i + 1], d = raiz(e, s), m = l[i + 2] + P.radio - d; if (m > 0 && d > 1e-6 && antes < x.cima - 0.05) { const k = Math.min(m, Math.max(0, 2.6 - (p.ve * e + p.vs * s) / d) * DT) / d; p.este += e * k; p.sur += s * k; } } }
  }
  private tardaEn(alto: number, t: number[]) { return segundos((t[0] + t[1] * Math.abs(alto)) * (this.cuerpo.jadea ? 1.35 : 1) * (1 + 0.35 * this.carga)); }
  /** Se sube al techo que se eligió, apoyando las manos. Primero se arrima. */
  private treparse(o: Opcion) {
    const y = this.lodeArriba({ de: 'obras', id: o.id! }); if (!y) return; const p = this.persona, alto = y.cima - this.mundo.altura(p.este, p.sur); if (alto > T.maximo) return this.avisar('muy alto');
    const l = puestoDeTrepar(this.obra(o.id)!, p.este, p.sur); this.empezar('trepar', this.tardaEn(alto, T.tardaTecho), { este: 2 * l.paraEste - l.este, sur: 2 * l.paraSur - l.sur }, { id: o.id, cerca: V.acercarse.obra });
  }
  /** Adónde llega al treparse: el primer lugar firme, un paso más adentro. */
  private llegaArriba(a: Accion): [number, number, number] | null {
    const p = this.persona; if (a.cosa === 'techo') { const o = this.obra(a.id), l = o && subidaDeTrabajo(o); return l ? [l.este, l.sur, this.mundo.altura(o.este, o.sur) + l.alto + T.techo] : null; }
    if (a.zona === undefined) { const o = this.obra(a.id), y = o && this.lodeArriba({ de: 'obras', id: o.id }); if (!y) return null; const l = puestoDeTrepar(o, p.este, p.sur); return [l.paraEste, l.paraSur, y.apoyo(l.paraEste, l.paraSur) ?? y.cima]; }
    const y = this.lodeArriba({ de: 'piedras', zona: a.zona, id: a.id! }); if (!y) return null; const x = y.este - p.este, z = y.sur - p.sur, l = raiz(x, z) || 1; for (let d = 0; d < l; d += 0.03) if (y.apoyo(p.este + (x / l) * d, p.sur + (z / l) * d) !== null) { const m = d + Math.min(0.24, (l - d) * 0.7), e = p.este + (x / l) * m, s = p.sur + (z / l) * m, h = y.apoyo(e, s); if (h !== null) return [e, s, h]; } return [y.este, y.sur, y.apoyo(y.este, y.sur) ?? y.cima];
  }
  /** Baja de donde está hacia lo que vaya a hacer después o, si no hay nada, hacia donde mira. */
  private bajarse(luego?: Accion['luego']) {
    const p = this.persona, s = p.sobre, o = s?.de === 'obras' ? this.obra(s.id) : undefined; if (!s || p.vuela) return; this.pasan = null; const roca = o ? undefined : (this.laCosa('piedras', s.zona!, s.id) as Piedra | undefined), g0 = luego ? angulo(luego.a.este - p.este, luego.a.sur - p.sur) : p.mira; let mejor: [number, number] | null = null, nota = 1e9;
    const prueba = (e: number, z: number, d: number) => { if (d < nota && this.libre(e, z) && this.mundo.altura(e, z) > -T.hondo) { nota = d; mejor = [e, z]; } };
    if (o) { const [x, z] = enLaObra(o, p.este, p.sur), t = construccion(o.clave); for (const l of [1, -1]) for (const q of [0, 0.4, -0.4, 0.8, -0.8]) { const [e, n] = enElMundo(o, l * (t.ancho / 2 + t.junto), entre(-t.alto / 2, z + q, t.alto / 2)); prueba(e, n, raiz(e - p.este, n - p.sur) + Math.abs(q) + (Math.abs(x) < 0.3 && luego ? raiz(e - luego.a.este, n - luego.a.sur) * 0.5 : 0)); } }
    else if (roca) for (let i = 0; i < 24; i++) { const g = g0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262; for (const d of [0.03, 0.15, 0.3]) { const r = hastaElBorde(roca, roca.este + seno(g), roca.sur + seno(g + Math.PI / 2)) + P.radio + d; prueba(roca.este + seno(g) * r, roca.sur + seno(g + Math.PI / 2) * r, Math.ceil(i / 2) * 0.25 + d + raiz(roca.este + seno(g) * r - p.este, roca.sur + seno(g + Math.PI / 2) * r - p.sur) * 0.6); } }
    if (!mejor) { const q = this.lugarLibre(p.este, p.sur); mejor = [q.este, q.sur]; } const [e, z] = mejor as [number, number], x = p.este - e, n = p.sur - z;
    this.empezar('bajar', this.tardaEn(p.alto, s.zona === undefined ? T.bajaTecho : T.baja), { este: p.este + x * 2, sur: p.sur + n * 2 }, { id: s.id, zona: s.zona, ...(o && !terminada(o) ? { cosa: 'techo' } : {}), desde: [p.este, p.sur, this.mundo.altura(p.este, p.sur) + p.alto], hasta: [e, z, this.mundo.altura(e, z)], ...(luego ? { luego } : {}) });
  }
  /** Antes de bajar de una piedra grande camina hasta el borde. Devuelve si todavía está en eso. */
  private arrimado(a: Accion): boolean {
    const p = this.persona, y = a.zona === undefined ? null : this.lodeArriba({ de: 'piedras', zona: a.zona, id: a.id! }); if (!y) return false; const [e, s] = a.hasta!, x = p.este - e, z = p.sur - s, l = raiz(x, z); if (l < 0.05) return false; let borde = l;
    for (let d = l; d > 0; d -= 0.04) { if (y.apoyo(e + (x / l) * d, s + (z / l) * d) === null) break; borde = d; } const falta = l - borde - 0.24; if (falta < 0.05) { const m = p.alto < T.torso ? -1 : 3; a.este = e + x * m; a.sur = s + z * m; return false; } /* de un salto baja de frente; de algo muy alto, de espaldas y agarrándose */
    a.este = e - x; a.sur = s - z; let g = angulo(-x, -z) - p.mira; g -= Math.round(g / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(g) > 0.9) return true;
    const paso = Math.min(falta, T.alBorde * DT); p.este -= (x / l) * paso; p.sur -= (z / l) * paso; const h = y.apoyo(p.este, p.sur); if (h !== null) p.alto = Math.max(0, h - this.mundo.altura(p.este, p.sur)); a.desde = [p.este, p.sur, this.mundo.altura(p.este, p.sur) + p.alto]; return true;
  }
  /** Un tick de treparse o de bajar. El cuerpo sigue el costado de la piedra o la pendiente del techo. */
  private trepando(a: Accion) {
    const p = this.persona; if (a.que === 'trepar' && !a.hasta) {
      // Si llega corriendo, el envión lo termina de arrimar mientras ya apoya el pie y las manos: no se frena en seco.
      const v = raiz(p.ve, p.vs), x0 = a.este - p.este, y0 = a.sur - p.sur, l0 = raiz(x0, y0), d0 = a.prisa && a.zona !== undefined ? Math.max(0, l0 - P.radio - 0.03) : 0; if (d0 > 0.02 && v > 0.5) { a.envion = [(x0 / l0) * d0, (y0 / l0) * d0, (2 * d0) / v / DT]; p.este += a.envion[0]; p.sur += a.envion[1]; }
      const h = this.llegaArriba(a); if (!h) { this.accion = null; return; } a.desde = [p.este, p.sur, this.mundo.altura(p.este, p.sur)]; a.hasta = h; const x = h[0] - p.este, z = h[1] - p.sur; if (raiz(x, z) > 0.05) { a.este = h[0] + x * 3; a.sur = h[1] + z * 3; } } // mira siempre hacia donde sube
    if (a.brinca) { if (p.vuela) return; this.accion = null; if (p.sobre && a.brinca < 3 && this.pide.rumbo === null) { this.bajarse(a.luego); if (this.accion) (this.accion as Accion).brincos = a.brinca; return; } if (a.luego && (this.pide.rumbo === null || a.sigue)) this.elegida({ tipo: 'hacer', ...a.luego }); return; }
    if (a.que === 'bajar' && a.falta === a.total && this.arrimado(a)) return;
    if (a.que === 'bajar' && a.falta === a.total) { let g = angulo(a.este - p.este, a.sur - p.sur) - p.mira; g -= Math.round(g / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(g) > 0.4) return;
      if (a.zona !== undefined && p.alto < T.torso) { const [e, s] = a.hasta!, x = e - p.este, z = s - p.sur, d = raiz(x, z) || 1, sube = 1.5, cae = this.mundo.altura(p.este, p.sur) + p.alto - this.mundo.altura(e, s), q = entre(1.4, (d * J.peso) / (sube + Math.sqrt(sube * sube + 2 * J.peso * Math.max(0, cae))), 3); a.brinca = (a.brincos ?? 0) + 1; p.vuela = true; p.sobre = null; p.sube = sube; p.ve = (x / d) * q; p.vs = (z / d) * q; return; } } // primero se da vuelta
    a.falta--; const k = 1 - a.falta / a.total, sube = a.que === 'trepar', [arriba, abajo] = sube ? [a.hasta!, a.desde!] : [a.desde!, a.hasta!], w = sube ? k : 1 - k, o = a.zona === undefined ? this.obra(a.id) : undefined; let va: number, y: number;
    if (o) { const t = construccion(o.clave); va = suave(w, 0.08, 0.96); p.este = abajo[0] + (arriba[0] - abajo[0]) * va; p.sur = abajo[1] + (arriba[1] - abajo[1]) * va; const [x, z] = enLaObra(o, p.este, p.sur), q = techoEn(o.id, t.ancho, t.alto, x, z); y = Math.max(abajo[2], abajo[2] + (arriba[2] - abajo[2]) * va * 0.3, q > T.techo ? this.mundo.altura(o.este, o.sur) + q * Math.min(1, va * 3) : -1e9); if (w >= 1) y = arriba[2]; }
    else { va = suave(w, 0.42, 0.94); p.este = abajo[0] + (arriba[0] - abajo[0]) * va; p.sur = abajo[1] + (arriba[1] - abajo[1]) * va; y = abajo[2] + (arriba[2] - abajo[2]) * suave(w, 0.2, 0.74); if (a.envion) { const f = Math.max(0, 1 - (a.total - a.falta) / a.envion[2]); p.este -= a.envion[0] * f * f; p.sur -= a.envion[1] * f * f; } }
    const antes = this.mundo.altura(p.antesEste, p.antesSur) + p.antesAlto, tope = T.escalando * (1 + (T.apuro - 1) * (a.prisa ?? 0)) * DT; if (a.falta > 0) y = entre(antes - tope, y, antes + tope); // el borde del techo es un escalón: el cuerpo lo sube de a poco
    p.alto = Math.max(0, y - this.mundo.altura(p.este, p.sur)); p.ve = p.vs = 0; if (sube) p.sobre = a.zona === undefined ? { de: 'obras', id: a.id! } : { de: 'piedras', zona: a.zona, id: a.id! }; if (a.falta > 0) return;
    this.accion = null; if (!sube) { p.alto = 0; p.sobre = null; } else suma(this.cuenta, 'trepadas', 1); const seVa = this.pide.rumbo !== null && !a.sigue; if (a.luego && !seVa) this.elegida({ tipo: 'hacer', ...a.luego });
  }

  foto(): Foto {
    const { nombre, semilla, modo, tick, inicio, persona, pide, apunta, usa, consume, cuerpo, inv, mano, accion, duerme, obras, bultos, siguiente, seco, nota, danos, hechos, cuenta, murio, cama, fin, cambios, senderos } = this;
    return JSON.parse(JSON.stringify({ nombre, semilla, generador: GENERADOR, modo, tick, inicio, persona, pide, apunta, usa, consume, cuerpo, inv, mano, accion, duerme, obras, bultos, siguiente, seco, nota, danos, hechos, cuenta, murio, cama, fin, cambios, senderos } satisfies Foto)) as Foto;
  }
  static deFoto(f: Foto, mundo?: Mundo): Juego {
    if (f.generador !== GENERADOR) throw new OtroMundo('El mundo de esta partida se armaba de otra manera');
    const j = Object.create(Juego.prototype) as Juego, m = mundo ?? new Mundo(f.semilla); Object.assign(j, { consume: null, ...(JSON.parse(JSON.stringify(f)) as Foto), mundo: m, tramos: [], version: 0, tocadas: new Map(), altas: new Map(), altasDe: -1, cercanas: [], pasan: null, pasanPiedras: [], ritmo: 0, torcido: 1, embarrado: 0 });
    if (f.cama === undefined) j.cama = f.cuenta.suenos ? [...j.obras].reverse().find((o) => construccion(o.clave).techo && terminada(o))?.id ?? null : null; // las de antes no lo anotaban
    m.empezarDeNuevo(); for (const [zona, l] of Object.entries(j.cambios)) for (const [id, c] of Object.entries(l)) if (c[1] < 0) m.quitar(zona, Number(id)); m.construido(paredesDe(j.obras)); return j;
  }
}
/** La partida es de antes de un cambio del mundo: no se puede seguir. */
export class OtroMundo extends Error {}
