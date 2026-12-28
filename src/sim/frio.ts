import calendario from '../datos/calendario.json';
import { seno } from './azar';
import { horaDe, mezclaDe } from './reloj';

/** Un valor distinto por estación, mezclado mientras una le deja lugar a la otra. */
export function entreEstaciones(tick: number, valor: (estacion: number) => number): number {
  const m = mezclaDe(tick); return valor(m.de) * (1 - m.k) + valor(m.a) * m.k;
}
const E = calendario.estaciones;
/** De 0 a 1: lo más frío es a las 2 de la mañana y lo menos, a las 2 de la tarde. */
const tibio = (tick: number) => (1 + seno(((horaDe(tick) - 8) / 12) * Math.PI)) / 2;
/** Los grados del aire a la sombra. */
export function temperaturaDe(tick: number): number { const k = tibio(tick); return entreEstaciones(tick, (e) => E[e].grados.dia * k + E[e].grados.noche * (1 - k)); }
/** Cuántos grados más se sienten al sol directo. De noche, nada. */
export function solDe(tick: number): number {
  const h = horaDe(tick); return entreEstaciones(tick, (e) => { const { amanece, anochece, grados } = E[e], k = (h - amanece) / (anochece - amanece); return k <= 0 || k >= 1 ? 0 : grados.sol * Math.min(1, 1.3 * seno(k * Math.PI)); });
}
/** Cuánto calor pierde por hora quien siente esos grados, quieto y con la ropa del comienzo. */
export const perdidaPorFrio = (grados: number): number => Math.max(0, calendario.comodo - grados) * calendario.pierdePorGrado;
/** Cuánto frío hace a la intemperie, a la sombra y quieto. */
export const frioDe = (tick: number): number => perdidaPorFrio(temperaturaDe(tick));
/** Con frío, la comida dura más. */
export const conservaDe = (tick: number): number => entreEstaciones(tick, (e) => E[e].conserva);
