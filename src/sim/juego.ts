import datos from '../datos/juego.json';
import { seno } from './azar';
import { GENERADOR, Mundo } from './mundo';
import { horaDe, TICKS } from './reloj';

/** La partida: un personaje en el mundo. Avanza de a ticks iguales y solo cambia por órdenes, así que con las mismas órdenes da siempre lo mismo. */
export const RUMBOS = 128;
export type Sexo = 'mujer' | 'hombre';
/** Hacia dónde ir: 0 es el norte y sigue como un reloj, en RUMBOS partes. Sin rumbo, se queda quieto. */
export interface Mover { tipo: 'mover'; rumbo: number | null; paso: 1 | 2 | 3 }
/** Hacia dónde mirar, aunque camine para otro lado. Sin rumbo, mira hacia donde va. */
export interface Mirar { tipo: 'mirar'; rumbo: number | null }
export type Orden = Mover | Mirar;
export interface Persona {
  sexo: Sexo; este: number; sur: number; /** Dónde estaba en el tick anterior, para dibujar el movimiento de corrido. */ antesEste: number; antesSur: number;
  ve: number; vs: number; /** Hacia dónde mira, en radianes: 0 es el sur y crece hacia el este. */ mira: number; antesMira: number; /** Metros caminados en total. */ andado: number; /** Si va nadando: ya no hace pie. */ nada: boolean;
}
export interface Foto { semilla: number; generador: number; tick: number; inicio: { este: number; sur: number }; persona: Persona; pide: Mover; apunta: number | null; /** Lo que cambió en el mundo, por zona. Todavía nada lo cambia. */ cambios: Record<string, never> }

const P = datos.persona, A = datos.agua, DT = 1 / TICKS;
const VELOCIDAD = [0, P.despacio, P.caminar, P.correr];
const rumboAMira = (rumbo: number) => Math.PI - (rumbo / RUMBOS) * 2 * Math.PI;
const raiz = (x: number, y: number) => Math.sqrt(x * x + y * y);

export class Juego {
  tick = 0; inicio: { este: number; sur: number }; persona: Persona; pide: Mover = { tipo: 'mover', rumbo: null, paso: 2 }; /** Hacia dónde se le pidió mirar. */ apunta: number | null = null;
  readonly mundo: Mundo;
  /** Órdenes desde que se abrió, con su tick, y cómo estaba todo antes de la primera: con eso se repite lo que pasó. */
  tramos: { foto: Foto; ordenes: { tick: number; orden: Orden }[] }[] = [];
  constructor(readonly semilla: number, sexo: Sexo, mundo?: Mundo) {
    this.mundo = mundo ?? new Mundo(semilla); this.inicio = this.mundo.inicio(); const { este, sur } = this.inicio;
    this.persona = { sexo, este, sur, antesEste: este, antesSur: sur, ve: 0, vs: 0, mira: 0.785, antesMira: 0.785, andado: 0, nada: false };
  }
  get hora(): number { return horaDe(this.tick); }

  ordenar(orden: Orden) {
    const t = this.tramos[this.tramos.length - 1];
    // Se guardan pocas: las de los últimos minutos. Cada tramo empieza con una foto, así se puede tirar el más viejo.
    if (!t || t.ordenes.length >= 800) { this.tramos.push({ foto: this.foto(), ordenes: [{ tick: this.tick, orden }] }); if (this.tramos.length > 2) this.tramos.shift(); } else t.ordenes.push({ tick: this.tick, orden });
    if (orden.tipo === 'mirar') this.apunta = orden.rumbo; else this.pide = { ...orden };
  }

  avanzar() {
    const p = this.persona, o = this.pide; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira;
    // El agua frena de a poco, más cuanto más hondo. Cuando ya no hace pie, nada; y vuelve a caminar un poco antes, para no ir y venir en el borde.
    const hondo = -this.mundo.altura(p.este, p.sur), hundido = Math.max(0, Math.min(1, hondo / A.hondo)); if (hondo > A.nada) p.nada = true; else if (hondo < A.hacePie) p.nada = false;
    let qe = 0, qs = 0;
    if (o.rumbo !== null) { const g = (o.rumbo / RUMBOS) * 2 * Math.PI; let v = p.nada ? A.nado[o.paso - 1] : VELOCIDAD[o.paso] * (1 - (1 - A.lento) * hundido); v *= 1 - (1 - P.enMaleza) * (p.nada ? 0 : this.mundo.maleza(p.este, p.sur)); if (!p.nada && this.mundo.sobreTronco(p.este, p.sur)) v *= P.sobreTronco; if (this.apunta !== null) { const c = seno(((o.rumbo - this.apunta) / RUMBOS) * 2 * Math.PI + Math.PI / 2); v *= P.deCostado + (c > 0 ? 1 - P.deCostado : P.deCostado - P.deEspaldas) * c; } qe = seno(g) * v; qs = -seno(g + Math.PI / 2) * v; }
    const de = qe - p.ve, ds = qs - p.vs, falta = raiz(de, ds), puede = (p.nada ? (o.rumbo === null ? A.desliza : A.brazada) : (o.rumbo === null ? P.frena : P.arranca) * (1 - 0.8 * hundido)) * DT, k = falta > puede ? puede / falta : 1;
    p.ve += de * k; p.vs += ds * k; const rapidez = raiz(p.ve, p.vs);
    if (rapidez > 1e-4) this.mover(p.ve * DT, p.vs * DT); else p.ve = p.vs = 0;
    const fe = p.este - p.antesEste, fs = p.sur - p.antesSur, paso = raiz(fe, fs), va = raiz(p.ve, p.vs); p.andado += paso;
    // Mira hacia donde se le pide. Si no, hacia donde quiere ir, sin esperar a frenar; al rodear algo, hacia donde de verdad va.
    let hacia: number | null = this.apunta !== null ? rumboAMira(this.apunta) : null;
    if (hacia === null && o.rumbo !== null) hacia = paso > 0.3 * rapidez * DT && fe * p.ve + fs * p.vs < 0.92 * paso * va ? Math.round(Math.atan2(fe, fs) * 1e6) / 1e6 : rumboAMira(o.rumbo);
    if (hacia !== null) { let d = hacia - p.mira; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; const tope = (p.nada ? A.gira : P.gira) * DT; p.mira += Math.max(-tope, Math.min(tope, d * 0.6)); }
    this.tick++; if (this.tick % 300 === 0) this.mundo.olvidar(p.este, p.sur, 220);
  }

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

  foto(): Foto { return JSON.parse(JSON.stringify({ semilla: this.semilla, generador: GENERADOR, tick: this.tick, inicio: this.inicio, persona: this.persona, pide: this.pide, apunta: this.apunta, cambios: {} })) as Foto; }
  static deFoto(f: Foto, mundo?: Mundo): Juego {
    if (f.generador !== GENERADOR) throw new Error('El mundo de esta partida se armaba de otra manera');
    const j = Object.create(Juego.prototype) as Juego; return Object.assign(j, { ...(JSON.parse(JSON.stringify(f)) as Foto), mundo: mundo ?? new Mundo(f.semilla), tramos: [] }) as Juego;
  }
}
