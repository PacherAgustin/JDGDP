import { Estado, VERSION } from './estado';

type Migracion = (viejo: Record<string, unknown>) => Record<string, unknown>;
/** Migraciones: la clave es la versión de la que se parte. Ejemplo: 1: (v) => ({ ...v, version: 2, nuevo: 0 }) */
export const MIGRACIONES: Record<number, Migracion> = {};

export const guardar = (e: Estado) => JSON.stringify(e);

export function cargar(texto: string): Estado {
  let x = JSON.parse(texto) as Record<string, unknown>;
  while (typeof x.version === 'number' && x.version < VERSION) {
    const m = MIGRACIONES[x.version];
    if (!m) throw new Error(`No se puede actualizar una partida de la versión ${x.version}`);
    x = m(x);
  }
  if (x.version !== VERSION) throw new Error('La partida es de una versión desconocida');
  return x as unknown as Estado;
}
