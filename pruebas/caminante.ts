import { Azar } from '../src/sim/azar';
import { Juego, RUMBOS } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';

/** Alguien que quiere ir siempre para el mismo lado, y cuando no puede busca por dónde. Usa las mismas órdenes que el joystick. */
export class Caminante {
  private az: Azar; private lado = 1; private desvio = 0; private antes = { e: 0, s: 0 }; trabado = 0; peorTrabado = 0;
  constructor(readonly j: Juego, private rumbo: number, private paso: 2 | 3 = 3, semilla = 1) { this.az = new Azar(semilla); this.antes = { e: j.persona.este, s: j.persona.sur }; }
  private pedir(r: number) { const rumbo = ((Math.round(r) % RUMBOS) + RUMBOS) % RUMBOS; if (this.j.pide.rumbo !== rumbo) this.j.ordenar({ tipo: 'mover', rumbo, paso: this.paso }); }
  segundo() {
    this.pedir(this.rumbo + this.desvio); for (let i = 0; i < TICKS; i++) this.j.avanzar();
    const p = this.j.persona, fue = Math.hypot(p.este - this.antes.e, p.sur - this.antes.s); this.antes = { e: p.este, s: p.sur };
    // Contra el río va por la orilla hasta que encuentra un vado: mientras avance, sigue; si se frena, prueba con otro desvío.
    if (fue < 1.2) { this.trabado++; this.peorTrabado = Math.max(this.peorTrabado, this.trabado); if (this.trabado % 12 === 0) this.lado = -this.lado; this.desvio = this.lado * this.az.entre(20, 52); }
    else { if (fue > 2) this.trabado = 0; if (this.az.sig() < 0.25) this.desvio *= 0.6; if (Math.abs(this.desvio) < 6) this.desvio = 0; }
  }
}
