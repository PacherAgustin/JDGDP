import { type Foto, Juego } from './juego';
import type { Mundo } from './mundo';

/**
 * Partidas guardadas: la semilla, el lugar, la fecha y lo que cambió. El mundo no se guarda, sale de la semilla.
 * Cuando cambie la forma de los datos: subir VERSION y agregar la migración desde la anterior.
 */
export const VERSION = 3;
type Guardada = Record<string, unknown> & { version?: number };
/** La clave es la versión de la que se parte. La 2 agrega hacia dónde se pidió mirar; la 3, si va nadando. */
export const MIGRACIONES: Record<number, (vieja: Guardada) => Guardada> = { 1: (v) => ({ ...v, version: 2, apunta: null }), 2: (v) => ({ ...v, version: 3, persona: { ...(v.persona as object), nada: false } }) };

export const guardar = (j: Juego): string => JSON.stringify({ version: VERSION, ...j.foto() });
export function abrir(texto: string, mundo?: Mundo, migraciones = MIGRACIONES, version = VERSION): Juego {
  let x = JSON.parse(texto) as Guardada;
  while (typeof x.version === 'number' && x.version < version) { const m = migraciones[x.version]; if (!m) throw new Error(`No se puede actualizar una partida de la versión ${x.version}`); x = m(x); }
  if (x.version !== version) throw new Error('La partida es de una versión desconocida');
  const { version: _, ...foto } = x; return Juego.deFoto(foto as unknown as Foto, mundo);
}
