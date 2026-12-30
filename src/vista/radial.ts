import GESTOS from '../datos/gestos.json';
import type { Gesto, Juego } from '../sim/juego';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!;

/**
 * El círculo de gestos: lo que el personaje hace con el cuerpo sin tocar nada del mundo. Se abre con su botón y muestra lo que se puede según cómo está.
 * Los gestos salen de `gestos.json`; acá solo se acomodan alrededor, sean dos u ocho. Se mantiene apretado el botón, se arrastra hacia uno y se suelta: alcanza con ir para ese lado. Soltar en el medio lo cierra. Si queda abierto solo, se elige tocando.
 */
export class Radial {
  /** Avisa que se abre: se cierra lo demás. */ alAbrir: () => void = () => {}; private puesto = ''; private espera = 0; /** El centro del círculo: el del botón, salvo que ahí no entre en la pantalla. */ private medio: [number, number] = [0, 0]; private dedo: { id: number; xa: number; ya: number; t: number; lejos: number; cual: Gesto | null } | null = null; /** Un aviso corto en pantalla. */ avisar: (t: string) => void = () => {};
  /** Se está acostando: cuando termina, el círculo vuelve solo, con "Dormir". */ private acuesta = false;
  constructor(private juego: () => Juego) {
    const boton = $('gestos'), r = $('radial'); boton.innerHTML = ico('gestos', 32);
    boton.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    boton.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.dedo) return; if (this.abierto) this.cerrar(); this.abrir(); if (!this.abierto) return; boton.setPointerCapture(e.pointerId); this.dedo = { id: e.pointerId, xa: e.clientX, ya: e.clientY, t: e.timeStamp, lejos: 0, cual: null }; r.classList.add('llevando'); });
    boton.addEventListener('pointermove', (e) => { const d = this.dedo; if (d?.id !== e.pointerId) return; d.lejos = Math.max(d.lejos, Math.hypot(e.clientX - d.xa, e.clientY - d.ya)); d.cual = this.bajo(e); this.marcar(); });
    boton.addEventListener('pointerup', (e) => { const d = this.dedo; if (d?.id !== e.pointerId) return; const cual = this.bajo(e); if (cual) this.elegir(cual); else if (d.lejos < 24 && e.timeStamp - d.t < 350) this.avisar('Mantené apretado y arrastrá hacia un gesto'); this.cerrar(cual === 'acostarse'); }); for (const t of ['pointercancel', 'lostpointercapture'] as const) boton.addEventListener(t, () => { if (this.dedo) this.cerrar(); });
    r.addEventListener('pointerdown', (e) => { e.preventDefault(); const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.gesto) this.elegir(b.dataset.gesto as Gesto); else this.cerrar(); });
  }
  get abierto(): boolean { return !$('radial').hidden; }
  /** Qué gesto queda para ese lado del centro. Cerca del medio, ninguno; y muy lejos, tampoco: así se puede arrepentir. */
  private hacia(x: number, y: number): Gesto | null { const l = this.juego().gestos(), n = l.length, d = Math.hypot(x, y); if (!n || d < 28 || d > 190) return null; const a = Math.atan2(x, -y) / (2 * Math.PI) * n + (n === 2 ? 0.5 : 0); return l[((Math.round(a) % n) + n) % n].clave; }
  /** El gesto hacia el que se llevó el dedo. Si todavía no se movió, ninguno. */ private bajo(e: PointerEvent): Gesto | null { return (this.dedo?.lejos ?? 0) < 20 ? null : this.hacia(e.clientX - this.medio[0], e.clientY - this.medio[1]); }
  private marcar() { for (const b of $('radial').querySelectorAll<HTMLElement>('[data-gesto]')) b.classList.toggle('si', b.dataset.gesto === this.dedo?.cual); }
  abrir() { if (!this.juego().gestos().length) return; this.alAbrir(); this.acuesta = false; this.puesto = ''; $('radial').hidden = false; $('gestos').classList.add('si'); this.poner(); }
  cerrar(acuesta = false) { this.acuesta = acuesta; this.dedo = null; $('radial').classList.remove('llevando'); $('radial').hidden = true; $('gestos').classList.remove('si'); }
  private elegir(cual: Gesto) { const j = this.juego(), g = j.gestos().find((x) => x.clave === cual); if (!g) return; j.ordenar({ tipo: 'gesto', cual }); if (g.porque) return; /* avisa por qué no y queda abierto */ this.cerrar(); this.acuesta = cual === 'acostarse'; }
  /** En cada cuadro. */
  actualizar(ms: number) {
    const j = this.juego(); if (this.acuesta) { if (j.pide.rumbo !== null || (!j.duerme && !j.accion)) this.acuesta = false; else if (j.echado) return this.abrir(); }
    if (!this.abierto || (this.espera -= ms) > 0) return; this.espera = 150; this.poner();
  }
  private poner() {
    const l = this.juego().gestos(); if (!l.length) return this.cerrar(); const n = l.length, lado = n > 5 ? 68 : 84, radio = Math.max(n < 3 ? 62 : 70, (lado + 8) / 2 / Math.sin(Math.PI / Math.max(3, n)));
    { const q = $('gestos').getBoundingClientRect(), g = radio + lado / 2 + 11, en = (v: number, tope: number) => Math.min(Math.max(v, g), Math.max(g, tope - g)), s = $('radial').style; this.medio = [en(q.left + q.width / 2, innerWidth), en(q.top + q.height / 2, innerHeight)]; s.left = `${this.medio[0]}px`; s.top = `${this.medio[1]}px`; }
    const html = `<i></i>${l.map(({ clave, porque, en }, i) => { const g = { ...GESTOS.gestos.find((x) => x.clave === clave)!, ...(en && GESTOS.asientos[en]) }, a = ((i + (n === 2 ? -0.5 : 0)) / n) * Math.PI * 2; return `<button data-gesto="${clave}" class="${porque ? 'no' : ''}" style="left:${(Math.sin(a) * radio).toFixed(1)}px;top:${(-Math.cos(a) * radio).toFixed(1)}px">${ico(g.icono, n > 5 ? 26 : 32)}<b>${g.nombre}</b>${g.detalle ? `<small>${g.detalle}</small>` : ''}</button>`; }).join('')}<button class="cierra" aria-label="Cerrar">${ico('mal', 16)}</button>`;
    if (html === this.puesto) return; this.puesto = html; const r = $('radial'); r.style.setProperty('--lado-gesto', `${lado}px`); r.style.setProperty('--grande', `${Math.round((radio + lado / 2 + 9) * 2)}px`); r.innerHTML = html; this.marcar();
  }
}
