import { Aldea } from './aldea';
import type { Mapa } from './mapa';

/**
 * Partidas guardadas. Cuando cambie la forma de los datos: subir VERSION y agregar la migración desde la anterior.
 * El mapa sale de la semilla y no se guarda: si algún día cambia cómo se arma, las partidas viejas necesitan el mapa viejo (lo cuida una prueba).
 */
export const VERSION = 5;
type Guardada = Record<string, unknown> & { version?: number };
/** Piezas por etapa antes y después de la versión 3. Quedan escritas acá: los datos pueden volver a cambiar, esta cuenta no. */
const PASOS_2: Record<string, [number[], number[]]> = { refugio: [[4, 10, 3, 16], [4, 10, 3, 13]], almacen: [[6, 10, 6, 12, 16, 6, 16], [6, 10, 6, 6, 8, 4, 16]] };
function pasar(faltan: number[], antes: number[], ahora: number[]): number[] {
  const f = new Set(faltan), r: number[] = []; let a = 0, b = 0;
  antes.forEach((n, i) => { for (let k = 0; k < ahora[i]; k++) if (f.has(a + Math.floor(((k + 0.5) * n) / ahora[i]))) r.push(b + k); a += n; b += ahora[i]; });
  return r.length ? r : [b - 1]; // si algo faltaba, algo tiene que quedar por poner
}
/** La clave es la versión de la que se parte. Ejemplo: 1: (v) => ({ ...v, version: 2, nuevo: 0 }) */
export const MIGRACIONES: Record<number, (vieja: Guardada) => Guardada> = {
  // Se puede trabajar en la hora de descanso.
  1: (v) => ({ ...v, version: 2, gente: (v.gente as object[]).map((g) => ({ ...g, desvelo: 0 })) }),
  // Cada pieza de una obra pasa a ser una unidad de su receta. Las obras empezadas conservan lo avanzado de cada etapa.
  2: (v) => ({ ...v, version: 3,
    edificios: (v.edificios as { clave: string; faltan: number[] }[]).map((e) => { const p = PASOS_2[e.clave]; return p && e.faltan.length ? { ...e, faltan: pasar(e.faltan, p[0], p[1]) } : e; }),
    // Quien justo estaba poniendo una pieza la vuelve a elegir.
    gente: (v.gente as { accion: { tipo: string } }[]).map((g) => ({ ...g, pieza: null, accion: g.accion.tipo === 'construir' ? { tipo: 'nada', falta: 0, total: 0 } : g.accion })) }),
  // Frío, salud, leña y pesca. Los 6 lugares de pesca van después de lo que trae el mapa, así que las pilas del suelo se corren 6 números.
  3: (v) => {
    const base = (v.quedan as number[]).length, corre = <T>(n: T): T => (typeof n === 'number' && n >= base ? ((n + 6) as T) : n);
    return { ...v, version: 4, inicio: null, muertes: [], quedan: [...(v.quedan as number[]), 8, 8, 8, 8, 8, 8],
      pilas: (v.pilas as { id: number; indice: number }[]).map((p) => ({ ...p, id: corre(p.id), indice: corre(p.indice) })),
      edificios: (v.edificios as { clave: string; terminado: boolean; despejar: number[] }[]).map((e) => ({ ...e, despejar: e.despejar.map(corre), lena: e.clave === 'fogata' && e.terminado ? 4 : 0, prendido: false })),
      gente: (v.gente as { trabajo: string | null; fuente: number | null; pedida: number | null; accion: { pila?: number }; habilidades: object }[]).map((g) => ({ ...g, calor: 100, salud: 100, caido: null, socorre: null, faena: g.trabajo, fuente: corre(g.fuente), pedida: corre(g.pedida),
        accion: g.accion.pila === undefined ? g.accion : { ...g.accion, pila: corre(g.accion.pila) }, habilidades: { ...g.habilidades, pesca: 0 } })) };
  },
  // En la aldea de prueba, un edificio terminado podía quedar como si esperara que alguien saliera de adentro.
  4: (v) => ({ ...v, version: 5, edificios: (v.edificios as { terminado: boolean; firme: boolean; lena: number }[]).map((e) => ({ ...e, firme: e.firme || e.terminado, prendido: e.lena > 0 })) }),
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
