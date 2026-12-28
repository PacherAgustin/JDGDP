import { Aldea } from './aldea';
import type { Mapa } from './mapa';

/**
 * Partidas guardadas. Cuando cambie la forma de los datos: subir VERSION y agregar la migración desde la anterior.
 * El mapa sale de la semilla y no se guarda: si algún día cambia cómo se arma, las partidas viejas necesitan el mapa viejo (lo cuida una prueba).
 */
export const VERSION = 2;
type Guardada = Record<string, unknown> & { version?: number };
/** La clave es la versión de la que se parte. Ejemplo: 1: (v) => ({ ...v, version: 2, nuevo: 0 }) */
export const MIGRACIONES: Record<number, (vieja: Guardada) => Guardada> = {
  // Se puede trabajar en la hora de descanso.
  1: (v) => ({ ...v, version: 2, gente: (v.gente as object[]).map((g) => ({ ...g, desvelo: 0 })) }),
};

export const guardar = (a: Aldea): string => JSON.stringify({ version: VERSION, ...a.foto() });

export function abrir(texto: string, mapa?: Mapa, migraciones = MIGRACIONES, version = VERSION): Aldea {
  let x = JSON.parse(texto) as Guardada;
  while (typeof x.version === 'number' && x.version < version) {
    const m = migraciones[x.version]; if (!m) throw new Error(`No se puede actualizar una partida de la versión ${x.version}`);
    x = m(x);
  }
  if (x.version !== version) throw new Error('La partida es de una versión desconocida');
  return Aldea.deFoto(x as unknown as ReturnType<Aldea['foto']>, mapa);
}
