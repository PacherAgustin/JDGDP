import calendario from '../datos/calendario.json';
import { seno } from './azar';
import { horaDe, mezclaDe } from './reloj';

/** Un valor distinto por estación, mezclado mientras una le deja lugar a la otra. */
export function entreEstaciones(tick: number, valor: (estacion: number) => number): number {
  const m = mezclaDe(tick); return valor(m.de) * (1 - m.k) + valor(m.a) * m.k;
}
const E = calendario.estaciones;
/** Cuánto calor pierde por hora quien está quieto y a la intemperie. Lo más frío es a las 2 de la mañana y lo menos, a las 2 de la tarde. */
export function frioDe(tick: number): number {
  const dia = (1 + seno(((horaDe(tick) - 8) / 12) * Math.PI)) / 2;
  return entreEstaciones(tick, (e) => E[e].frio.dia * dia + E[e].frio.noche * (1 - dia));
}
/** Con frío, la comida dura más. */
export const conservaDe = (tick: number): number => entreEstaciones(tick, (e) => E[e].conserva);
/** El peor frío de la noche que viene, según la estación. */
export const frioDeNoche = (tick: number): number => entreEstaciones(tick, (e) => E[e].frio.noche);
