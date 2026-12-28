import { claveDe, type Planta, type Zona } from '../sim/mundo';
import type { Juego } from '../sim/juego';
import { hastaObra } from '../sim/obras';
import type { Vista } from './zonas';

/** Lo que hay que dibujar de cada zona según la partida: sin lo que se juntó o se taló, y con el tocón que quedó. Solo lee. */
export class Cambios implements Vista {
  constructor(private juego: () => Juego) {}
  ver(z: Zona): Zona {
    const j = this.juego(), k = claveDe(z.zx, z.zy), c = j.cambios[k]; if (!c) return z; const esta = (x: { id: number }) => !(c[x.id]?.[1] < 0);
    const talados = z.arboles.filter((a) => !esta(a) && !j.obras.some((o) => hastaObra(o, a.este, a.sur) < 0.3)).map((a) => ({ ...a, escala: a.escala * 0.7, radio: 0 }));
    return { ...z, arboles: z.arboles.filter(esta), arbustos: z.arbustos.filter(esta), piedras: z.piedras.filter(esta), tocones: talados.length ? [...z.tocones, ...talados] : z.tocones, ramas: z.ramas.filter((x) => j.quedan('ramas', k, x) > 0), juncos: z.juncos.filter((x) => j.quedan('juncos', k, x) > 0) };
  }
  bayas(k: string, p: Planta): number { const j = this.juego(), c = j.cambios[k]?.[p.id]; if (!c || c[1] < 0) return 1; const n = j.quedan('arbustos', k, p); return n <= 0 ? 0 : Math.min(1, n / j.llena('arbustos', p)); }
  cae(este: number, sur: number): [number, number] | null { const p = this.juego().persona, x = este - p.este, y = sur - p.sur, l = Math.hypot(x, y); return l < 4 && l > 0.01 ? [x / l, y / l] : null; }
}
