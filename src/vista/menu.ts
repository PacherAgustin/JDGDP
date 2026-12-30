import type { Juego } from '../sim/juego';
import { VIDA } from '../sim/cosas';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
/** El menú principal: seguir la partida guardada o empezar otra. Mientras está abierto, el juego espera. */
export class Menu {
  /** Se eligió seguir. */ alSeguir: () => void = () => {}; /** Se eligió empezar otra: borra la guardada. */ alEmpezar: () => void = () => {}; private seguro = 0;
  constructor(private juego: () => Juego) {
    $('portada').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'), j = this.juego(); if (!b) return; if (b.id === 'portada-seguir') { this.cerrar(); return this.alSeguir(); }
      if (!j.fin && Date.now() - this.seguro > 4000) { this.seguro = Date.now(); b.textContent = '¿Seguro? Se borra la partida. Tocá otra vez'; setTimeout(() => { if (b.isConnected) b.textContent = 'Partida nueva'; }, 4000); return; } this.alEmpezar();
    });
  }
  get abierto(): boolean { return !$('portada').hidden; }
  abrir() {
    const j = this.juego(), modo = VIDA.modos.find((m) => m.clave === j.modo)?.nombre ?? '', como = j.fin ? 'terminada' : j.muerto ? 'falta reaparecer' : modo; this.seguro = 0;
    $('portada').innerHTML = `<h1>Survival</h1><button id="portada-seguir" class="principal">${j.fin ? 'Ver cómo terminó' : 'Seguir la partida'}<small>Día ${j.dias} · ${como}</small></button><button id="portada-nueva">Partida nueva</button>`; $('portada').hidden = false; document.body.classList.add('en-menu');
  }
  cerrar() { $('portada').hidden = true; document.body.classList.remove('en-menu'); }
}
