import datos from '../datos/juego.json';
import { TICKS_HORA } from './reloj';

/**
 * El pasto se gasta pisada por pisada: cada pie que se apoya gasta los cuadraditos de su tamaño que tiene debajo. Con muchísimas pasadas por el mismo lugar pasan a tierra, y si no se usan vuelven a crecer.
 * Es nada más que un dibujo: no cambia la velocidad ni el cansancio. Va por bloques de un metro, y cada bloque es un texto corto con cuántas pisadas tiene cada cuadradito.
 */
const S = datos.senderos; /** Metros de cada cuadradito y cuántos entran por lado en un bloque. */
export const CUADRITO = S.cuadrito, POR_LADO = Math.round(1 / S.cuadrito); const TODOS = POR_LADO * POR_LADO;
/** Lo más pisado que puede estar un cuadradito. */ export const TOPE_PISADAS = 30;
/** Este y sur del bloque, a qué hora de la partida se hizo la cuenta, y las pisadas. */
export type Bloque = [number, number, number, string];
/** Los que se pisaron último van al final. */
export type Senderos = Bloque[];

/** Las pisadas de un bloque: de la 1 a la u es cuántas hay, y de la A a la Z, cuántos cuadraditos seguidos están sin pisar. */
export function leerBloque(t: string): number[] { const l: number[] = []; for (const c of t) { const n = c.charCodeAt(0); if (n >= 65 && n <= 90) for (let i = 64; i < n; i++) l.push(0); else l.push(parseInt(c, 36)); } while (l.length < TODOS) l.push(0); return l; }
function escribir(l: number[]): string { let t = '', sin = 0; for (const v of l) { if (!v) { sin++; continue; } while (sin > 0) { const n = Math.min(26, sin); t += String.fromCharCode(64 + n); sin -= n; } t += v.toString(36); } return t; }
/** Cuántas pisadas se borraron desde esa hora. */
export const borradas = (desde: number, hora: number): number => Math.max(0, Math.floor((hora - desde) / S.horas));

/** Se apoya un pie, que apunta hacia "rumbo". "peso": cuántas pisadas vale. */
export function pisar(l: Senderos, este: number, sur: number, haciaEste: number, haciaSur: number, tick: number, peso: number) {
  const hora = Math.floor(tick / TICKS_HORA), ya: string[] = [];
  for (const d of [-S.pie, 0, S.pie]) {
    const x = Math.floor((este + haciaEste * d) / CUADRITO), y = Math.floor((sur + haciaSur * d) / CUADRITO), k = `${x},${y}`; if (ya.includes(k)) continue; ya.push(k);
    const bx = Math.floor(x / POR_LADO), by = Math.floor(y / POR_LADO), i = l.findIndex((b) => b[0] === bx && b[1] === by), b: Bloque = i < 0 ? [bx, by, hora, ''] : l.splice(i, 1)[0], q = leerBloque(b[3]), menos = borradas(b[2], hora); if (menos) { for (let n = 0; n < TODOS; n++) q[n] = Math.max(0, q[n] - menos); b[2] += menos * S.horas; }
    const n = (y - by * POR_LADO) * POR_LADO + x - bx * POR_LADO; q[n] = Math.min(TOPE_PISADAS, q[n] + peso); b[3] = escribir(q); l.push(b);
  }
  if (l.length > S.maximo) olvidar(l, hora);
}
/** Se olvida de lo menos pisado, para que la partida no crezca sin fin. */
function olvidar(l: Senderos, hora: number) {
  const filas = l.map((b, i) => ({ i, q: Math.max(...leerBloque(b[3])) - borradas(b[2], hora) })).sort((a, b) => b.q - a.q || b.i - a.i).slice(0, Math.floor(S.maximo * 0.8)).filter((f) => f.q > 0).sort((a, b) => a.i - b.i), n = filas.map((f) => l[f.i]); l.length = 0; l.push(...n);
}
