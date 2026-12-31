import { type Foto, Juego } from './juego';
import { tipoBolsa } from './cosas';
import { type Bolsa, type Inventario, inventarioNuevo, meter, type Pila, reacomodar } from './inventario';
import { gastado, type Obra } from './obras';
import type { Mundo } from './mundo';
import { pielNueva } from './piel';

/**
 * Partidas guardadas: la semilla, el lugar, la fecha y lo que cambió. El mundo no se guarda, sale de la semilla.
 * Cuando cambie la forma de los datos: subir VERSION y agregar la migración desde la anterior.
 */
export const VERSION = 12;
type Guardada = Record<string, unknown> & { version?: number };
/** La clave es la versión de la que se parte. La 2 agrega hacia dónde se pidió mirar; la 3, si va nadando; la 4, todo lo de sobrevivir; la 5, el aliento, el calor de más y el agua sucia que tarda en hacer efecto; la 6, el sol, el barro y el polvo en la piel, y lo que estaba haciendo lleva datos nuevos; la 7, el barro de cada pie por separado y cuánto se aparta para rodear algo; la 8, cuánto se alejó el joystick, y los pasos son caminar, trotar y esprintar; la 9, a qué altura está y arriba de qué: saltar y treparse; la 10, la barra de 9 y lo que lleva puesto, con cuadrículas, y qué se usó en cada obra. La rama de antes pasa a ser la rama larga. Lo que no entra queda en el suelo, al lado. La 11, el nombre del personaje. */
export const MIGRACIONES: Record<number, (vieja: Guardada) => Guardada> = { 1: (v) => ({ ...v, version: 2, apunta: null }), 2: (v) => ({ ...v, version: 3, persona: { ...(v.persona as object), nada: false } }),
  3: (v) => ({ ...v, version: 4, modo: 'normal', usa: null, cuerpo: { salud: 100, comida: 80, agua: 75, calor: 100, energia: 100, mojado: 0, veneno: 0 }, mochila: Array.from({ length: 7 }, () => null), mano: null, accion: null, duerme: null, obras: [], bultos: [], siguiente: 1, seco: v.inicio, nota: null, danos: {}, hechos: [], cuenta: {}, murio: null, fin: null, cambios: {} }),
  4: (v) => ({ ...v, version: 5, cuerpo: { incuba: [], acalorado: 0, aliento: 100, jadea: false, esfuerzo: 1, sombra: 0, ...(v.cuerpo as object) } }),
  5: (v) => ({ ...v, version: 6, accion: null, duerme: (v.accion as { que?: string } | null)?.que === 'levantarse' ? null : v.duerme ?? null, cuerpo: { ...(v.cuerpo as object), piel: pielNueva() } }),
  6: (v) => { const c = v.cuerpo as { piel: object }; return { ...v, version: 7, persona: { ...(v.persona as object), desvia: 0 }, cuerpo: { ...c, piel: { ...c.piel, barro: [0, 0], hasta: [0, 0] } } }; },
  7: (v) => ({ ...v, version: 8, pide: { tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 } }),
  8: (v) => ({ ...v, version: 9, senderos: [], persona: { ...(v.persona as object), alto: 0, antesAlto: 0, sube: 0, vuela: false, prepara: 0, sobre: null } }),
  9: (v) => {
    const { mochila, ...resto } = v, inv: Inventario = inventarioNuevo(), vieja = (mochila ?? []) as ({ que: string; n: number } | null)[], sobra: Record<string, number> = {}, p = v.persona as { este: number; sur: number }, enMano = typeof v.mano === 'number' ? vieja[v.mano]?.que : undefined, bultos = [...(v.bultos as object[])]; let siguiente = v.siguiente as number;
    // Lo que tenía en la mano entra primero, y en la barra: así lo sigue teniendo.
    if (enMano) { inv.barra[0] = { que: enMano, n: 1 }; vieja[v.mano as number]!.n--; } for (const x of vieja) if (x?.n) { const s = meter(inv, x.que, x.n); if (s) sobra[x.que] = (sobra[x.que] ?? 0) + s; }
    if (Object.keys(sobra).length) bultos.push({ id: siguiente++, este: p.este, sur: p.sur, cosas: sobra, desde: v.tick }); return { ...resto, version: 10, inv, mano: enMano ? 0 : null, bultos, siguiente, obras: (v.obras as Obra[]).map((o) => ({ ...o, uso: gastado(o) })) };
  }, 10: (v) => ({ ...v, version: 11, nombre: '' }),
  // Las cosas tienen la forma de verdad y se giran para los cuatro lados; la mochila de varas pasó a tener bolsillos y amarres. Lo que no vuelva a entrar queda en el suelo, al lado.
  11: (v) => {
    const inv = v.inv as Inventario, sobra: Pila[] = [], p = v.persona as { este: number; sur: number }, bultos = v.bultos as { bolsas?: Bolsa[] }[]; let siguiente = v.siguiente as number;
    const ver = (b: Bolsa) => { for (const l of b.partes) for (const q of l) { if (q.gira as unknown) q.gira = 1; else delete q.gira; if (q.bolsa) ver(q.bolsa); } if (b.partes.length !== tipoBolsa(b.clave).partes.length) sobra.push(...reacomodar(inv, b)); };
    inv.puestas.forEach(ver); for (const q of inv.barra) if (q?.bolsa) ver(q.bolsa); for (const o of [...bultos, ...(v.obras as { bolsas?: Bolsa[] }[])]) o.bolsas?.forEach(ver); if (!sobra.length) return { ...v, version: 12 };
    const cosas: Record<string, number> = {}, bolsas = sobra.flatMap((q) => q.bolsa ?? []); for (const q of sobra) if (!q.bolsa) cosas[q.que] = (cosas[q.que] ?? 0) + q.n;
    return { ...v, version: 12, bultos: [...bultos, { id: siguiente++, este: p.este, sur: p.sur, cosas, desde: v.tick, ...(bolsas.length ? { bolsas } : {}) }], siguiente };
  } };

export const guardar = (j: Juego): string => JSON.stringify({ version: VERSION, ...j.foto() });
export function abrir(texto: string, mundo?: Mundo, migraciones = MIGRACIONES, version = VERSION): Juego {
  let x = JSON.parse(texto) as Guardada;
  while (typeof x.version === 'number' && x.version < version) { const m = migraciones[x.version]; if (!m) throw new Error(`No se puede actualizar una partida de la versión ${x.version}`); x = m(x); }
  if (x.version !== version) throw new Error('La partida es de una versión desconocida');
  const { version: _, ...foto } = x; return Juego.deFoto(foto as unknown as Foto, mundo);
}
