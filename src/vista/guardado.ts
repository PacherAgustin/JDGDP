import { Aldea } from '../sim/aldea';
import { abrir, guardar } from '../sim/partida';

const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const escribir = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

/** Guarda la partida en el teléfono, sola. Conserva una copia de cómo estaba al abrir, por si la última se daña. */
export class Guardado {
  private ultimo = -1; private ordenes = -1; private espera = 0; fallo = false;
  /** Con una semilla en la dirección es una partida de prueba: no abre ni pisa la guardada. */
  constructor(private activo: boolean, /** Una partida de prueba se guarda aparte y no toca la de siempre. */ prueba = '') { const base = `aldea-partida${prueba && `-${prueba}`}`; this.lugar = base; this.antes = `${base}-antes`; this.rota = `${base}-rota`; }
  private lugar: string; private antes: string; private rota: string;
  cargar(): { aldea: Aldea | null; aviso: string } {
    if (!this.activo) return { aldea: null, aviso: '' };
    const texto = leer(this.lugar), copia = leer(this.antes); if (!texto && !copia) return { aldea: null, aviso: '' };
    try { const aldea = abrir(texto!); escribir(this.antes, texto!); return { aldea, aviso: '' }; } catch (e) { console.warn(`partida guardada: ${(e as Error).message}`); if (texto) escribir(this.rota, texto); }
    try { return { aldea: abrir(copia!), aviso: 'La última partida guardada estaba dañada. Se abrió la copia anterior.' }; } catch { return { aldea: null, aviso: 'No se pudo abrir la partida guardada. Empieza una nueva.' }; }
  }
  /** Cada 15 segundos si algo avanzó, y enseguida después de una orden. */
  revisar(a: Aldea, ms: number) { this.espera += ms; if (this.espera > 15000 || (this.espera > 800 && a.registro.length !== this.ordenes)) this.ya(a); }
  ya(a: Aldea) {
    this.espera = 0; if (!this.activo || (a.tick === this.ultimo && a.registro.length === this.ordenes)) return;
    this.fallo = !escribir(this.lugar, guardar(a)); this.ultimo = a.tick; this.ordenes = a.registro.length;
  }
  /** Borra la partida; la próxima vez que se abra empieza otra, en un mapa distinto. */
  empezarDeNuevo() { this.activo = false; try { localStorage.removeItem(this.lugar); localStorage.removeItem(this.antes); } catch { /* nada que borrar */ } }
}
