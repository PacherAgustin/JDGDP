import calendario from '../datos/calendario.json';
import datos from '../datos/aldea.json';

/** La fecha sale solo de la cuenta de ticks, nunca de la hora del teléfono. */
export const TICKS = datos.ticksPorSegundo;
export const TICKS_HORA = calendario.segundosPorHora * TICKS;
export const TICKS_DIA = 24 * TICKS_HORA;
export const ESTACIONES = calendario.estaciones;
const SALIDA = calendario.horaInicial * TICKS_HORA, DIAS = calendario.diasPorEstacion;

export interface Mezcla { /** Estación que se va y estación que llega, y cuánto llegó: de 0 a 1. */ de: number; a: number; k: number }
/**
 * Las estaciones cambian de a poco. Cada una llega a su punto máximo a los 2 días y medio, se mantiene, y desde que empieza el día 5 va dejando lugar a la que sigue.
 * El primer año arranca con la primavera ya entrada.
 */
export function mezclaDe(tick: number): Mezcla {
  const n = ESTACIONES.length, dias = (tick + SALIDA) / TICKS_DIA, i = Math.floor(dias / DIAS), t = dias - i * DIAS, { desde, hasta } = calendario.plena, dura = DIAS - hasta + desde;
  if ((t >= desde || i === 0) && t <= hasta) return { de: i % n, a: i % n, k: 1 };
  const antes = t < desde, x = (antes ? DIAS - hasta + t : t - hasta) / dura, de = antes ? i - 1 : i; return { de: de % n, a: (de + 1) % n, k: x * x * (3 - 2 * x) };
}

export interface Fecha { ano: number; estacion: number; /** Día de la estación, desde 1. */ dia: number; /** De 0 a 24, con decimales. */ hora: number }
export const horaDe = (tick: number): number => ((tick + SALIDA) % TICKS_DIA) / TICKS_HORA;
/** Cuántas medianoches pasaron desde que empezó la partida. */
export const diaDe = (tick: number): number => Math.floor((tick + SALIDA) / TICKS_DIA);
export const estacionDe = (tick: number): number => Math.floor(diaDe(tick) / DIAS) % ESTACIONES.length;
export function fechaDe(tick: number): Fecha {
  const d = diaDe(tick);
  return { ano: Math.floor(d / (DIAS * ESTACIONES.length)) + 1, estacion: estacionDe(tick), dia: (d % DIAS) + 1, hora: horaDe(tick) };
}
