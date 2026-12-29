import { type Foto, Juego } from './juego';
import { VIDA } from './cosas';
import type { Mundo } from './mundo';
import { pielNueva } from './piel';

/**
 * Partidas guardadas: la semilla, el lugar, la fecha y lo que cambió. El mundo no se guarda, sale de la semilla.
 * Cuando cambie la forma de los datos: subir VERSION y agregar la migración desde la anterior.
 */
export const VERSION = 9;
type Guardada = Record<string, unknown> & { version?: number };
/** La clave es la versión de la que se parte. La 2 agrega hacia dónde se pidió mirar; la 3, si va nadando; la 4, todo lo de sobrevivir; la 5, el aliento, el calor de más y el agua sucia que tarda en hacer efecto; la 6, el sol, el barro y el polvo en la piel, y lo que estaba haciendo lleva datos nuevos; la 7, el barro de cada pie por separado y cuánto se aparta para rodear algo; la 8, cuánto se alejó el joystick, y los pasos son caminar, trotar y esprintar; la 9, a qué altura está y arriba de qué: saltar y treparse. */
export const MIGRACIONES: Record<number, (vieja: Guardada) => Guardada> = { 1: (v) => ({ ...v, version: 2, apunta: null }), 2: (v) => ({ ...v, version: 3, persona: { ...(v.persona as object), nada: false } }),
  3: (v) => ({ ...v, version: 4, modo: 'normal', usa: null, cuerpo: { salud: 100, comida: 80, agua: 75, calor: 100, energia: 100, mojado: 0, veneno: 0 }, mochila: Array.from({ length: VIDA.mochila }, () => null), mano: null, accion: null, duerme: null, obras: [], bultos: [], siguiente: 1, seco: v.inicio, nota: null, danos: {}, hechos: [], cuenta: {}, murio: null, fin: null, cambios: {} }),
  4: (v) => ({ ...v, version: 5, cuerpo: { incuba: [], acalorado: 0, aliento: 100, jadea: false, esfuerzo: 1, sombra: 0, ...(v.cuerpo as object) } }),
  5: (v) => ({ ...v, version: 6, accion: null, duerme: (v.accion as { que?: string } | null)?.que === 'levantarse' ? null : v.duerme ?? null, cuerpo: { ...(v.cuerpo as object), piel: pielNueva() } }),
  6: (v) => { const c = v.cuerpo as { piel: object }; return { ...v, version: 7, persona: { ...(v.persona as object), desvia: 0 }, cuerpo: { ...c, piel: { ...c.piel, barro: [0, 0], hasta: [0, 0] } } }; },
  7: (v) => ({ ...v, version: 8, pide: { tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 } }),
  8: (v) => ({ ...v, version: 9, senderos: [], persona: { ...(v.persona as object), alto: 0, antesAlto: 0, sube: 0, vuela: false, prepara: 0, sobre: null } }) };

export const guardar = (j: Juego): string => JSON.stringify({ version: VERSION, ...j.foto() });
export function abrir(texto: string, mundo?: Mundo, migraciones = MIGRACIONES, version = VERSION): Juego {
  let x = JSON.parse(texto) as Guardada;
  while (typeof x.version === 'number' && x.version < version) { const m = migraciones[x.version]; if (!m) throw new Error(`No se puede actualizar una partida de la versión ${x.version}`); x = m(x); }
  if (x.version !== version) throw new Error('La partida es de una versión desconocida');
  const { version: _, ...foto } = x; return Juego.deFoto(foto as unknown as Foto, mundo);
}
