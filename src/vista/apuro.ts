import DATOS from '../datos/controles.json';
import type { Juego } from '../sim/juego';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!;
/**
 * El botón de acelerar el tiempo mientras se construye. La simulación hace los mismos ticks, en el mismo orden, pero más por segundo: el resultado no cambia.
 * Queda apretado hasta que se lo toque de nuevo o se deje de construir.
 */
export class Apuro {
  private si = false; private sin = 1e9;
  constructor() { const b = $('apurar'); b.innerHTML = `${ico('acelerar', 24)}<b>×${DATOS.acelerar}</b>`; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.poner(!this.si); }); }
  /** Cuántas veces más rápido pasa el tiempo. */ get veces(): number { return this.si ? DATOS.acelerar : 1; }
  private poner(si: boolean) { this.si = si; $('apurar').classList.toggle('si', si); }
  actualizar(ms: number, j: Juego | null) {
    const a = j?.accion, obra = !!a && !j!.muerto && (a.que === 'construir' || a.luego?.que === 'construir' || (a.que === 'trepar' && a.cosa === 'techo')); this.sin = obra ? 0 : this.sin + ms; const ver = this.sin < 700; /* entre una pieza y otra no parpadea */
    if (!ver && this.si) this.poner(false); const b = $('apurar'); if (b.hidden === ver) b.hidden = !ver;
  }
}
