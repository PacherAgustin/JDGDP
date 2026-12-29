import GESTOS from '../datos/gestos.json';
import type { Gesto, Juego } from '../sim/juego';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!;

/**
 * El círculo de gestos: lo que el personaje hace con el cuerpo sin tocar nada del mundo. Se abre con su botón y muestra lo que se puede según cómo está.
 * Los gestos salen de `gestos.json`; acá solo se acomodan alrededor, sean dos u ocho. Se elige tocando, o apoyando en el botón, llevando el dedo hasta uno y soltando.
 */
export class Radial {
  /** Avisa que se abre: se cierra lo demás. */ alAbrir: () => void = () => {}; private puesto = ''; private espera = 0; private dedo: { id: number; x: number; y: number; va: boolean } | null = null;
  /** Se está acostando: cuando termina, el círculo vuelve solo, con "Dormir". */ private acuesta = false;
  constructor(private juego: () => Juego) {
    const boton = $('gestos'), r = $('radial'); boton.innerHTML = ico('gestos', 32);
    boton.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.abierto) return this.cerrar(); this.abrir(); if (!this.abierto) return; boton.setPointerCapture(e.pointerId); this.dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, va: false }; });
    boton.addEventListener('pointermove', (e) => { const d = this.dedo; if (d?.id !== e.pointerId) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) d.va = true; const q = this.bajo(e.clientX, e.clientY); for (const b of r.querySelectorAll('[data-gesto]')) b.classList.toggle('si', b === q); });
    boton.addEventListener('pointerup', (e) => { const d = this.dedo; if (d?.id !== e.pointerId) return; this.dedo = null; const q = d.va ? this.bajo(e.clientX, e.clientY) : null; if (q) this.elegir(q.dataset.gesto as Gesto); }); boton.addEventListener('pointercancel', () => { this.dedo = null; });
    r.addEventListener('pointerdown', (e) => { e.preventDefault(); const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.gesto) this.elegir(b.dataset.gesto as Gesto); else this.cerrar(); });
  }
  get abierto(): boolean { return !$('radial').hidden; }
  private bajo(x: number, y: number): HTMLElement | null { return (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-gesto]') ?? null; }
  abrir() { if (!this.juego().gestos().length) return; this.alAbrir(); this.acuesta = false; this.puesto = ''; $('radial').hidden = false; $('gestos').classList.add('si'); this.poner(); }
  cerrar() { this.acuesta = false; this.dedo = null; $('radial').hidden = true; $('gestos').classList.remove('si'); }
  private elegir(cual: Gesto) { const j = this.juego(), g = j.gestos().find((x) => x.clave === cual); if (!g) return; j.ordenar({ tipo: 'gesto', cual }); if (g.porque) return; /* avisa por qué no y queda abierto */ this.cerrar(); this.acuesta = cual === 'acostarse'; }
  /** En cada cuadro. */
  actualizar(ms: number) {
    const j = this.juego(); if (this.acuesta) { if (j.pide.rumbo !== null || (!j.duerme && !j.accion)) this.acuesta = false; else if (j.echado) return this.abrir(); }
    if (!this.abierto || (this.espera -= ms) > 0) return; this.espera = 150; this.poner();
  }
  private poner() {
    const l = this.juego().gestos(); if (!l.length) return this.cerrar(); const n = l.length, lado = n > 5 ? 68 : 84, radio = Math.max(n < 3 ? 62 : 70, (lado + 8) / 2 / Math.sin(Math.PI / Math.max(3, n)));
    const html = `<i></i>${l.map(({ clave, porque }, i) => { const g = GESTOS.gestos.find((x) => x.clave === clave)!, a = ((i + (n === 2 ? -0.5 : 0)) / n) * Math.PI * 2; return `<button data-gesto="${clave}" class="${porque ? 'no' : ''}" style="left:${(Math.sin(a) * radio).toFixed(1)}px;top:${(-Math.cos(a) * radio).toFixed(1)}px">${ico(g.icono, n > 5 ? 26 : 32)}<b>${g.nombre}</b>${g.detalle ? `<small>${g.detalle}</small>` : ''}</button>`; }).join('')}<button class="cierra" aria-label="Cerrar">${ico('mal', 16)}</button>`;
    if (html === this.puesto) return; this.puesto = html; const r = $('radial'); r.style.setProperty('--lado-gesto', `${lado}px`); r.style.setProperty('--grande', `${Math.round((radio + lado / 2 + 9) * 2)}px`); r.innerHTML = html;
  }
}
