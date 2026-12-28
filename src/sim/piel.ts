import luz from '../datos/luz.json';
import datos from '../datos/piel.json';
import calendario from '../datos/calendario.json';
import { seno } from './azar';
import { entreEstaciones } from './frio';
import { horaDe, TICKS, TICKS_HORA } from './reloj';

/**
 * La piel: el sol que junta cada parte del cuerpo, y el barro y el polvo que se le pegan.
 * El sol hace dos cosas distintas. De a poco broncea, y eso protege. De golpe quema: la quemadura tarda horas en aparecer, da calor y sed, se pela y se cura con sombra, agua y descanso, y deja algo de color.
 * No hace falta ropa para quemarse; las prendas (S3) taparán sus partes.
 */
export interface Piel {
  /** Por cada parte de `ZONAS`: el sol que lleva encima, la quemadura que todavía no se ve, la que se ve, cuánto se pela y cuánto se bronceó. Todo de 0 a 1, salvo la dosis. */
  dosis: number[]; viene: number[]; rojo: number[]; pela: number[]; bronce: number[];
  /** Cuánto barro tiene en las piernas, hasta qué altura, y cuánto polvo en todo el cuerpo. */ barro: number; hasta: number; polvo: number;
  /** Ya se le avisó que se está quemando. */ avisado: boolean;
}
export const ZONAS = datos.zonas;
const S = datos.sol, B = datos.bronce, Q = datos.quema, X = datos.siente, U = datos.sucio, RAD = Math.PI / 180, entre = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));
/** Con cuatro decimales: guardarlo ocupa poco y se repite igual en cualquier teléfono. */
const corto = (x: number) => Math.round(x * 1e5) / 1e5;
export const pielNueva = (): Piel => { const l = () => ZONAS.map(() => 0); return { dosis: l(), viene: l(), rojo: l(), pela: l(), bronce: l(), barro: 0, hasta: 0, polvo: 0, avisado: false }; };
export const POSTURA = datos.postura;

/** Hacia dónde está el sol: este, arriba y sur. Con "arriba" en 0 o menos es de noche. Es el mismo recorrido que se dibuja: ver `ambiente.ts`. */
export function solEn(tick: number): [este: number, arriba: number, sur: number] {
  const h = horaDe(tick), e = calendario.estaciones, sale = entreEstaciones(tick, (i) => e[i].amanece), seVa = entreEstaciones(tick, (i) => e[i].anochece), t = (h - sale) / (seVa - sale); if (t <= 0 || t >= 1) return [0, 0, 1];
  const d = entreEstaciones(tick, (i) => luz.declinacion[i]) * RAD, L = luz.latitud * RAD, co = (x: number) => seno(x + Math.PI / 2), medio = Math.round(Math.acos(entre(-1, (-seno(L) * seno(d)) / (co(L) * co(d)), 1)) * 1e6) / 1e6, H = (2 * t - 1) * medio;
  return [-co(d) * seno(H), Math.max(0, seno(L) * seno(d) + co(L) * co(d) * co(H)), seno(L) * co(d) * co(H) - co(L) * seno(d)];
}
/** Lo que decide cuánto sol le llega. */
export interface AlSol { tick: number; mira: number; /** Radianes que se inclina hacia adelante. */ inclina: number; sombra: number; techo: boolean; /** Metros de agua. */ hondo: number; mojado: number; descansa: boolean; /** Qué parte del sol dejan pasar las nubes: la S6 las trae. */ nubes?: number }
/** Cuánto sol recibe por hora cada parte, sin contar lo bronceada que está. */
export function solEnPiel(a: AlSol): number[] {
  const [e, y, s] = solEn(a.tick), alto = Math.max(0, y); if (alto <= 0.01) return ZONAS.map(() => 0);
  const uv = S.fuerza * Math.pow(alto / 0.92, S.poder) * (1 - (1 - S.sombra) * a.sombra) * (a.techo ? S.techo : 1) * (a.nubes ?? 1), sm = seno(a.mira), cm = seno(a.mira + Math.PI / 2), si = seno(a.inclina), ci = seno(a.inclina + Math.PI / 2);
  // Se inclina sobre los pies y después gira hacia donde mira.
  return ZONAS.map((z) => { const [x0, y0, z0] = z.mira, y1 = y0 * ci - z0 * si, z1 = y0 * si + z0 * ci, da = Math.max(0, (x0 * cm + z1 * sm) * e + y1 * y + (-x0 * sm + z1 * cm) * s), cielo = S.cielo * (0.5 + 0.5 * y1), bajo = a.hondo > z.alto ? S.agua : 1; return uv * (da * (1 - S.cielo) + cielo) * bajo; });
}
/** Cuánto se quemó en todo el cuerpo, de 0 a 1. */
export const quemada = (p: Piel): number => ZONAS.reduce((n, z, i) => n + z.parte * p.rojo[i], 0);
/** Un rato de sol, sombra y cura, de tantas horas de juego. Devuelve si hay que avisarle que se está quemando. */
export function asolear(p: Piel, a: AlSol, horas: number): boolean {
  const l = solEnPiel(a), cura = Q.cura + (a.sombra > 0.5 || a.techo || l.every((x) => x === 0) ? Q.aSombra : 0) + (a.descansa ? Q.descansa : 0) + Q.mojada * a.mojado; let peor = 0;
  for (let i = 0; i < l.length; i++) {
    const llega = l[i] * horas, entra = llega / (1 + (S.protege - 1) * p.bronce[i]), antes = p.dosis[i], dosis = antes + entra; p.dosis[i] = corto(Math.max(0, dosis - S.olvida * horas)); if (l[i] > 0.12) peor = Math.max(peor, p.dosis[i]);
    const pasa = Math.max(0, dosis - Math.max(S.aguanta, antes)); let viene = p.viene[i] + pasa * Q.pega; const sale = viene * Math.min(1, Q.aparece * horas); viene -= sale; p.viene[i] = viene < 1e-4 ? 0 : corto(viene);
    const rojo = Math.min(1, p.rojo[i] + sale), sana = Math.min(rojo, cura * horas); p.rojo[i] = corto(rojo - sana); p.pela[i] = corto(entre(0, p.pela[i] + (rojo > Q.pelaDesde ? sana * Q.pela : 0) - Q.alisa * horas * (rojo > Q.pelaDesde ? 0 : 1), 1));
    p.bronce[i] = corto(entre(0, p.bronce[i] + llega * B.gana * (1 - p.bronce[i]) + sana * B.deja - B.pierde * horas, 1));
  }
  if (p.avisado) { if (peor < X.avisa * 0.6) p.avisado = false; return false; } return peor > X.avisa && (p.avisado = true);
}
/** Lo que le hace la quemadura al resto del cuerpo: grados que siente de más, agua que gasta de más por hora, cuánto peor descansa, si la salud puede volver sola y cuánta saca. */
export function arde(p: Piel, salud: number) { const q = quemada(p); return { grados: q * X.grados, agua: q * X.agua, peor: q * X.descanso, cura: q < X.sinCurar, dano: q > X.grave && salud > X.piso ? (X.dano * (q - X.grave)) / (1 - X.grave) : 0 }; }

/** Se ensucia al andar: el polvo de a poco, y el barro en la orilla mojada. "hondo" son los metros de agua que tiene alrededor. */
export function andarSucio(p: Piel, metros: number, orilla: number, hondo: number, nada: boolean, segundos: number) {
  const H = segundos / (TICKS_HORA / TICKS); p.polvo = Math.min(1, p.polvo + metros * U.porMetro);
  if (metros > 0 && hondo < 0.12 && orilla < U.orilla) { p.barro = Math.min(1, p.barro + metros * U.porBarro); p.hasta = Math.min(U.altoBarro, Math.max(0.08, p.hasta) + metros * U.subeBarro); } else p.barro = Math.max(0, p.barro - U.cae * H);
  // El agua limpia hasta donde llega: caminando, las piernas; nadando, todo.
  if (hondo > 0.06 || nada) { const k = U.lava * segundos * (nada ? 1 : entre(0, hondo / Math.max(0.1, p.hasta), 1)); p.barro = Math.max(0, p.barro - k); p.polvo = Math.max(0, p.polvo - (nada ? k : k * 0.12 * hondo)); }
  if (!p.barro) p.hasta = 0; p.barro = corto(p.barro); p.hasta = corto(p.hasta); p.polvo = corto(p.polvo);
}
/** Terminar un trabajo también ensucia, más si se hace con las manos en la tierra. */
export function trabajoSucio(p: Piel, que: string) { p.polvo = corto(Math.min(1, p.polvo + ((U.trabajo as Record<string, number>)[que] ?? 0))); }
export const durmioAfuera = (p: Piel) => { p.polvo = corto(Math.min(1, p.polvo + U.duermeAfuera)); };
