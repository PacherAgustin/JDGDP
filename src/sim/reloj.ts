import calendario from '../datos/calendario.json';
import datos from '../datos/aldea.json';

/** La fecha sale solo de la cuenta de ticks, nunca de la hora del teléfono. */
export const TICKS = datos.ticksPorSegundo;
export const TICKS_HORA = calendario.segundosPorHora * TICKS;
export const TICKS_DIA = 24 * TICKS_HORA;
export const ESTACIONES = calendario.estaciones;
const SALIDA = calendario.horaInicial * TICKS_HORA, DIAS = calendario.diasPorEstacion;

export interface Fecha { ano: number; estacion: number; /** Día de la estación, desde 1. */ dia: number; /** De 0 a 24, con decimales. */ hora: number }
export const horaDe = (tick: number): number => ((tick + SALIDA) % TICKS_DIA) / TICKS_HORA;
/** Cuántas medianoches pasaron desde que empezó la partida. */
export const diaDe = (tick: number): number => Math.floor((tick + SALIDA) / TICKS_DIA);
export const estacionDe = (tick: number): number => Math.floor(diaDe(tick) / DIAS) % ESTACIONES.length;
export function fechaDe(tick: number): Fecha {
  const d = diaDe(tick);
  return { ano: Math.floor(d / (DIAS * ESTACIONES.length)) + 1, estacion: estacionDe(tick), dia: (d % DIAS) + 1, hora: horaDe(tick) };
}
