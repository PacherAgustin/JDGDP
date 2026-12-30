import datos from '../datos/juego.json';
import { azarEn } from './azar';
import { VIDA } from './cosas';
import { perdidaPorFrio, solDe, temperaturaDe } from './frio';
import { arde, type Piel, pielNueva } from './piel';
import { TICKS, TICKS_HORA } from './reloj';

/**
 * El metabolismo: cuánto gasta, cuánto calor tiene, cuánto aire le queda y qué le hace el agua sucia.
 * Todo lo lento va por hora de juego, así que si cambia lo que dura el día, cambia solo. El aliento va por segundo, porque es del momento.
 * La ropa (S3), el viento y la lluvia (S6) entran por `Entorno`, sin tocar el resto.
 */
/** Una herida: qué es, en qué parte del cuerpo (`partes` en `ficha.json`, con su lado) y de qué cara. "fuerza" va de 0 a 1. Las trae la S6: por ahora nada lastima así. */
export interface Herida { que: 'aranazo' | 'corte' | 'golpe' | 'mordida'; parte: string; cara: 'frente' | 'espalda'; fuerza: number }
export interface Cuerpo {
  /** De 0 (lo peor) a 100. */ salud: number; comida: number; agua: number; /** Cuánto calor conserva: 0 es congelado. */ calor: number; /** Lo contrario del cansancio del día: solo vuelve descansando. */ energia: number; /** De 0 a 1. */ mojado: number;
  /** Cuánto lo envenenó el agua sucia. Al revés que los demás: 0 es bien. */ veneno: number; /** Agua sucia que tomó y todavía no hizo efecto: desde qué tick y cuánto. */ incuba: [desde: number, queda: number][];
  /** Cuánto se pasó de calor: 0 es bien y 100, un golpe de calor. */ acalorado: number; /** El aire: se gasta corriendo o talando y vuelve al parar. Nunca pasa de `alientoMaximo`. */ aliento: number; /** Se quedó sin aire: hasta que lo recupere no corre. */ jadea: boolean;
  /** Cuánto se está esforzando, en veces lo que gasta quieto. */ esfuerzo: number; /** Cuánta sombra tiene encima, de 0 a 1. */ sombra: number;
  /** El sol que juntó, y lo sucio que está: ver `piel.ts`. */ piel: Piel; heridas?: Herida[];
}
export type Necesidad = 'comida' | 'agua' | 'calor' | 'energia';
/** De qué se puede morir. */
export type Causa = Necesidad | 'veneno' | 'acalorado' | 'carga';
export const NECESIDADES: Necesidad[] = ['comida', 'agua', 'calor', 'energia'], CAUSAS: Causa[] = [...NECESIDADES, 'veneno', 'acalorado', 'carga'];
/** Lo que le pasa alrededor en este momento. */
export interface Entorno {
  tick: number; dormido: boolean; /** Cuánto se esfuerza con lo que hace. */ esfuerzo: number; /** Calor del fuego que le llega, de 0 a 1. */ fuego: number; /** Qué parte del frío de afuera pasa: 1 a la intemperie. */ pasa: number;
  /** Cuánto descansa por hora; 0 si no está descansando. */ descansa: number; /** De 0 a 1: cuánto lo moja el agua donde está. */ moja: number; /** De 0 a 1: cuánto más de lo cómodo lleva encima. */ carga: number; /** Los kilos que lo lastiman: los que se pasa de lo que aguanta. */ pesado?: number; /** Va caminando o corriendo por tierra, sin trabajar: ahí el aire rinde más. */ anda?: boolean; /** Va agachado: cansa antes. */ agachado?: boolean; /** Está sentado: el aire vuelve antes. */ sentado?: boolean;
}
export const cuerpoNuevo = (): Cuerpo => ({ salud: 100, comida: 80, agua: 75, calor: 100, energia: 100, mojado: 0, veneno: 0, incuba: [], acalorado: 0, aliento: 100, jadea: false, esfuerzo: 1, sombra: 0, piel: pielNueva() });
export const cuerpoAlMorir = (): Cuerpo => ({ ...cuerpoNuevo(), ...VIDA.alMorir });

const V = VIDA, H = 1 / TICKS_HORA, DT = 1 / TICKS, entre = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));
/** De 0 a 1: cuánto falta para estar bien, empezando a contar desde "desde". */
const falta = (x: number, desde: number) => entre(0, (desde - x) / desde, 1);
/** Cuánta agua sucia hizo efecto, contando desde donde se empieza a sentir. */
export const nausea = (c: Cuerpo) => entre(0, (c.veneno - V.veneno.nausea) / (100 - V.veneno.nausea), 1);
/** Agua sucia que tomó y todavía no siente. */
export const porVenir = (c: Cuerpo) => c.incuba.reduce((s, x) => s + x[1], 0);

/** Cómo se le nota lo que le pasa, todo de 0 a 1. Solo para dibujarlo. */
export function seNota(c: Cuerpo, tick: number, carga: number) {
  const mal = nausea(c), calor = entre(0, (c.acalorado - 60) / 40, 1);
  return { agitado: entre(0, 1 - c.aliento / 85, 1), tiembla: falta(c.calor, 45), encorva: entre(0, Math.max(falta(c.energia, 30), falta(c.comida, 20), falta(c.agua, 20), falta(c.salud, 40), mal, calor, carga * 0.45), 1), mareo: Math.max(mal, calor * 0.6),
    /** Se le nubla la vista. */ nubla: Math.max(falta(c.agua, 10), falta(c.comida, 5) * 0.6, falta(c.energia, 6) * 0.7, falta(c.salud, 20) * 0.7, falta(c.calor, 8) * 0.6, mal * 0.8, calor),
    suda: entre(0, Math.max(c.acalorado / 50, (siente(c, tick, false) - V.calor.transpira) / 10), 1) * (c.agua > 5 ? 1 : 0), /** El aire está frío y se ve la respiración. */ vaho: entre(0, (9 - temperaturaDe(tick)) / 6, 1) };
}
export type SeNota = ReturnType<typeof seNota>;

/** Hasta dónde puede llenar los pulmones: menos si viene cansado, mal comido, con sed, con frío, acalorado, enfermo o muy cargado. */
export function alientoMaximo(c: Cuerpo, carga: number): number {
  const A = V.aliento; return Math.max(A.minimo, 100 * (1 - A.cansado * falta(c.energia, 60)) * (1 - A.hambre * falta(c.comida, 30)) * (1 - A.sed * falta(c.agua, 30)) * (1 - A.frio * falta(c.calor, 40)) * (1 - A.calor * entre(0, (c.acalorado - 40) / 60, 1)) * (1 - A.veneno * nausea(c)) * (1 - A.carga * carga));
}
/** Los grados que siente la piel, sin contar el fuego: el aire, el sol, el movimiento, el agua que tiene encima y lo quemada que está. */
export const siente = (c: Cuerpo, tick: number, bajoTecho: boolean): number => temperaturaDe(tick) + (bajoTecho ? 0 : solDe(tick) * (1 - c.sombra)) + (c.esfuerzo - 1) * V.calor.porEsfuerzo - c.mojado * V.calor.mojado + arde(c.piel, 0).grados;
/** Cuánto calor pierde por hora, o gana si es negativo. */
export const pierdeCalor = (c: Cuerpo, tick: number, pasa: number, fuego: number): number => perdidaPorFrio(siente(c, tick, pasa < 1)) * pasa - V.calor.delFuego * fuego;

/** Toma un trago de agua sucia. No se siente enseguida: cuánto tarda y cuánto pega cambia según la hora y el lugar, siempre igual para la misma partida. */
export function tomarSucia(c: Cuerpo, tick: number, semilla: number, estancada: boolean) {
  const N = V.veneno, hora = Math.floor(tick / TICKS_HORA), az = azarEn(semilla + 91, hora, 0), desde = Math.round((hora + az.entre(N.tarda[0], N.tarda[1])) * TICKS_HORA), cuanto = N.trago * az.entre(N.varia[0], N.varia[1]) * (estancada ? N.estancada : 1);
  const x = c.incuba.find((i) => i[0] === desde); if (x) x[1] += cuanto; else c.incuba.push([desde, cuanto]);
}

/** Un tick del cuerpo. Llama a "dano" con lo que le saca salud y cuánto. */
export function vivir(c: Cuerpo, en: Entorno, dano: (causa: Causa, cuanto: number) => void): void {
  const baja = (que: Necesidad, porHora: number) => { c[que] = entre(0, c[que] - porHora * H, 100); }, d = en.dormido, M = V.mojado, G = V.gasto;
  c.esfuerzo += (en.esfuerzo - c.esfuerzo) * Math.min(1, DT / G.acomoda);
  if (en.moja > c.mojado) c.mojado = Math.min(en.moja, c.mojado + M.nadando * H); else if (!en.moja) c.mojado = Math.max(0, c.mojado - (en.fuego ? M.secaAlFuego * en.fuego : M.seca * (1 + solDe(en.tick) * (1 - c.sombra) * M.alSol)) * H);

  // --- Frío y calor ---
  const piel = siente(c, en.tick, en.pasa < 1), pierde = pierdeCalor(c, en.tick, en.pasa, en.fuego), T = V.calor, sobra = Math.max(0, piel + T.fuegoCerca * en.fuego - T.agobia);
  baja('calor', pierde > 0 ? pierde : pierde - T.propio);
  c.acalorado = entre(0, c.acalorado + (sobra > 0 && c.calor > 90 ? sobra * T.sube : -T.alivia * (1 + 2 * c.mojado)) * H, 100);

  // --- Comida y agua: según lo que se esfuerza. Tiritar gasta comida; transpirar y la náusea gastan agua. ---
  const mal = nausea(c), tirita = entre(0, (pierde - 4) / 8, 1), quema = arde(c.piel, c.salud);
  baja('comida', G.comida * c.esfuerzo * (1 + G.tiritando * tirita));
  baja('agua', G.agua + G.aguaPorEsfuerzo * c.esfuerzo + Math.max(0, piel + T.fuegoCerca * en.fuego - T.transpira) * G.transpirando + mal * G.nausea + quema.agua);

  // --- El cansancio del día ---
  const peor = falta(Math.min(c.comida, c.agua), 30) * 0.4 + falta(c.calor, 40) * 0.4 + (c.acalorado / 100) * 0.5 + mal * 0.6 + quema.peor;
  baja('energia', en.descansa ? -en.descansa * (1 - 0.5 * Math.min(1, peor)) : (G.cansa + G.cansaPorEsfuerzo * c.esfuerzo) * (1 + peor));

  // --- El aire ---
  const A = V.aliento, tope = alientoMaximo(c, en.carga);
  const desde = en.agachado ? datos.agachado.aireDesde : A.andandoDesde, gasta = en.agachado ? datos.agachado.aireGasta : A.andandoGasta;
  if (en.esfuerzo > (en.anda ? desde : A.desde)) c.aliento = Math.max(0, c.aliento - (en.anda ? (en.esfuerzo - desde) * gasta : (en.esfuerzo - A.desde) * A.gasta) * DT); else if (en.esfuerzo <= A.desde) c.aliento += A.vuelve * (en.sentado ? A.sentado : 1) * entre(0.15, (A.desde - en.esfuerzo) / (A.desde - 1), 1) * (0.4 + 0.6 * (tope / 100)) * DT;
  c.aliento = Math.min(tope, c.aliento); if (c.aliento <= 0) c.jadea = true; else if (c.aliento >= tope * A.recupera) c.jadea = false;

  // --- El agua sucia: tarda, hace efecto de a poco y se va sola; más rápido durmiendo y con agua limpia ---
  const N = V.veneno; for (const x of c.incuba) if (en.tick >= x[0]) { const n = Math.min(x[1], N.efecto * H); x[1] -= n; c.veneno = Math.min(100, c.veneno + n); }
  if (c.incuba.some((x) => x[1] <= 0)) c.incuba = c.incuba.filter((x) => x[1] > 0);
  c.veneno = Math.max(0, c.veneno - N.baja * (1 + (d ? N.durmiendo : 0) + (c.agua > 65 ? N.hidratado : 0)) * H);

  // --- La salud ---
  let malo = false; const saca = (causa: Causa, porHora: number) => { malo = true; c.salud -= porHora * H; dano(causa, porHora * H); };
  for (const q of NECESIDADES) if (c[q] <= 0) saca(q, V[q].dano);
  if (c.veneno > N.desde) saca('veneno', (N.dano * (c.veneno - N.desde)) / (100 - N.desde)); if (c.acalorado > T.golpe) saca('acalorado', (T.danoCalor * (c.acalorado - T.golpe)) / (100 - T.golpe));
  if (en.pesado) saca('carga', V.peso.dano + V.peso.danoPorKilo * en.pesado);
  if (quema.dano) c.salud -= quema.dano * H; // una quemadura fuerte debilita, pero sola no mata
  // Solo se cura quien está comido, sin sed, descansado y a buena temperatura.
  const S = V.salud; if (!malo && quema.cura && c.salud < 100 && Math.min(c.comida, c.agua, c.energia) >= S.vuelveDesde && c.calor >= S.calor && c.acalorado < S.acalorado && c.veneno < N.nausea) c.salud = Math.min(100, c.salud + S.vuelve * (d ? S.durmiendo : 1) * H);
}
