import { type Juego, OtroMundo } from '../sim/juego';
import { abrir, guardar } from '../sim/partida';

const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const escribir = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const LUGAR = 'survival-partida', ANTES = `${LUGAR}-antes`, ROTA = `${LUGAR}-rota`;

/** Guarda la partida en el teléfono, sola. Conserva una copia de cómo estaba al abrir, por si la última se daña. */
export class Guardado {
  private ultimo = -1; private espera = 0;
  /** Con una semilla en la dirección es una partida de prueba: no abre ni pisa la guardada. */
  constructor(private activo: boolean) {}
  cargar(): { juego: Juego | null; aviso: string } {
    if (!this.activo) return { juego: null, aviso: '' };
    const texto = leer(LUGAR), copia = leer(ANTES); if (!texto && !copia) return { juego: null, aviso: '' };
    const viejo = { juego: null, aviso: 'El mundo cambió con esta versión. La partida anterior ya no sirve: empezás una nueva.' };
    try { const juego = abrir(texto!); escribir(ANTES, texto!); return { juego, aviso: '' }; } catch (e) { if (e instanceof OtroMundo) return viejo; console.warn(`partida guardada: ${(e as Error).message}`); if (texto) escribir(ROTA, texto); }
    try { return { juego: abrir(copia!), aviso: 'La última partida guardada estaba dañada. Se abrió la copia anterior.' }; } catch (e) { if (e instanceof OtroMundo) return viejo; return { juego: null, aviso: 'No se pudo abrir la partida guardada. Empieza una nueva.' }; }
  }
  /** Cada 10 segundos. También se guarda al salir de la página. */
  revisar(j: Juego, ms: number) { this.espera += ms; if (this.espera > 10000) this.ya(j); }
  ya(j: Juego) { this.espera = 0; if (!this.activo || j.tick === this.ultimo) return; escribir(LUGAR, guardar(j)); this.ultimo = j.tick; }
  /** Borra la partida; la próxima vez que se abra empieza otra, en un mundo distinto. */
  empezarDeNuevo() { this.activo = false; try { localStorage.removeItem(LUGAR); localStorage.removeItem(ANTES); } catch { /* nada que borrar */ } }
}
