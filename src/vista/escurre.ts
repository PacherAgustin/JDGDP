import datos from '../datos/juego.json';
import type { Sexo } from '../sim/juego';

const E = datos.escurre, entre = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));
export type Calzado = keyof typeof E.calzado;
/** Sobre qué pisa. En el pasto y en la nieve el pie también deja agua, pero no se ve la mancha. */
export type Piso = 'piedra' | 'tierra' | 'pasto' | 'nieve';
/** Lo rápido que se seca algo: 1 es a la sombra en un día templado. "sol": los grados que suma el sol ahí. "fuego": qué tan cerca hay uno, de 0 a 1. */
export const secado = (grados: number, sol: number, fuego = 0): number => Math.max(E.seca.minimo, E.seca.aire + E.seca.porGrado * grados + E.seca.porSol * sol + E.seca.alFuego * fuego);

/**
 * El agua que trae encima el cuerpo después de mojarse. Se mide en "pies": 1 es la planta de un pie bien mojada.
 * La piel la suelta enseguida; el pelo y la ropa interior, de a poco. Una parte baja por las piernas y vuelve a mojar los pies, y el resto gotea.
 * Por eso quien apenas metió los pies deja unas pocas pisadas, y quien nadó va dejando el rastro un buen rato. Es adorno: la partida no se entera.
 */
export class Escurre {
  /** La capa de agua de cada planta: el derecho y el izquierdo. */ readonly pies = [0, 0]; /** Lo que queda en la piel, y en el pelo y la ropa interior. */ piel = 0; empapado = 0; /** El agua que entró en cada calzado. */ readonly adentro = [0, 0];
  /** Lo que gotea en este momento, en pies por segundo. */ gotea = 0; calzado: Calzado = 'descalzo';
  /** Si marca con una suela lisa. */ get suela(): boolean { return this.c.suela; }
  private get c() { return E.calzado[this.calzado]; }
  /** Está en el agua. "hondo" y "alto", en metros: hasta dónde le llega y cuánto mide. "nada": también se mojó la cabeza. */
  meter(hondo: number, alto: number, nada: boolean, sexo: Sexo) {
    const n = nada ? 1 : entre(0, hondo / alto, 1), c = this.c; this.piel = Math.max(this.piel, E.piel * n); this.empapado = Math.max(this.empapado, E.ropa * entre(0, (n - 0.42) / 0.1, 1) + E.pelo[sexo] * entre(0, (n - 0.86) / 0.08, 1));
    for (const i of [0, 1]) { this.pies[i] = c.capa; if (nada || hondo > c.cana) this.adentro[i] = c.guarda; }
  }
  /** Se escurrió o se sacudió el pelo. */
  sacudir() { this.empapado *= 1 - E.sacude; }
  /** "seca": lo que dice `secado`. "corre": de 0 a 1; corriendo el agua se suelta antes, pero salta para afuera. */
  pasar(dt: number, seca: number, corre: number) {
    const c = this.c, baja = (x: number, tarda: number) => x * (1 - Math.exp((-dt * (1 + corre)) / tarda)), a = baja(this.piel, E.bajaPiel), b = baja(this.empapado, E.bajaPelo), cae = a + b, pies = cae * E.aLosPies * (1 - 0.5 * corre); this.piel -= a; this.empapado -= b; if (this.piel < 0.02) this.piel = 0; if (this.empapado < 0.02) this.empapado = 0; this.gotea = dt > 0 ? (cae - pies) / dt : 0;
    for (const i of [0, 1]) {
      if (c.guarda) this.adentro[i] = Math.min(c.guarda, this.adentro[i] + pies / 2); else this.pies[i] += pies / 2;
      if (this.adentro[i]) { const s = this.adentro[i] * (1 - Math.exp(-dt / c.suelta)); this.adentro[i] = this.adentro[i] - s < 0.02 ? 0 : this.adentro[i] - s; this.pies[i] += s; }
      this.pies[i] = entre(0, this.pies[i] - (dt * seca) / E.seca.pie, c.capa);
    }
  }
  /** Apoya un pie: devuelve la capa de agua con la que marca, y se queda con menos. */
  pisar(i: number, piso: Piso): number { const w = this.pies[i]; this.pies[i] = w * (1 - E.deja[piso]); return w < 0.06 ? 0 : w; }
  /** Quieto en el mismo lugar: lo que le sigue bajando se junta debajo del pie. */
  juntar(i: number, dt: number): number { const s = this.pies[i] * (1 - Math.exp(-dt / E.junta)); this.pies[i] -= s; return s; }
}
