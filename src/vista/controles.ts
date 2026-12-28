import * as THREE from 'three';
import { Aldea, Aldeano, EDIFICIOS, FAENAS, Fuente, HABILIDADES, MATERIALES, TIPOS_FUENTE, VELOCIDADES } from '../sim/aldea';
import type { Camara } from './camara';
import type { Gente } from './gente';

const pedir = (id: string) => document.getElementById(id)!;
/** Hasta dónde llega el dedo, en puntos de la pantalla. */
const ALCANCE = 30, ALTO: Record<string, number> = { arbol: 4.5, tronco: 0.3, piedra: 0.3 };

/** Botones y toques. Solo da órdenes; nunca cambia la aldea por su cuenta. */
export class Controles {
  elegido: number | null = null; velocidad = 1;
  private anterior = 1; private espera = 0; private escrito = new Map<string, string>(); private cierre = 0; private pulsando = false;
  constructor(private aldea: Aldea, private cam: Camara, private gente: Gente, private altura: (e: number, s: number) => number, private anotar: (t: string) => void, private contar: (que: string) => void) {
    cam.alTocar = (x, y) => this.tocar(x, y);
    pedir('gente').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) this.elegir(Number(b.dataset.id) === this.elegido ? null : Number(b.dataset.id)); };
    pedir('ordenes').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) this.ordenar(b.dataset.orden!); };
    pedir('tiempo').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) this.correr(Number(b.dataset.v)); };
    // Mientras hay un dedo sobre un botón no se lo vuelve a escribir: si no, el toque se perdería.
    for (const id of ['gente', 'ordenes', 'tiempo']) pedir(id).addEventListener('pointerdown', () => { this.pulsando = true; });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { this.pulsando = false; }, 80));
    this.actualizar(1e4);
  }
  private correr(v: number) {
    if (v === 0 && this.velocidad === 0) v = this.anterior; // tocar pausa de nuevo sigue como antes
    if (this.velocidad) this.anterior = this.velocidad;
    this.velocidad = v; this.anotar(v ? `velocidad x${v}` : 'pausa'); this.actualizar(1e4);
  }
  private elegir(id: number | null) { this.elegido = id; this.actualizar(1e4); }
  private ordenar(orden: string) {
    const a = this.aldea.gente.find((g) => g.id === this.elegido); if (!a) return;
    const [tipo, clave] = orden.split(':');
    if (tipo === 'obra') this.aldea.ordenar({ tipo: 'obra', clave, aldeano: a.id });
    else this.aldea.ordenar({ tipo: 'trabajo', aldeano: a.id, trabajo: clave || null });
    this.avisar(tipo === 'obra' ? `${a.nombre} va a hacer: ${EDIFICIOS.find((e) => e.clave === clave)!.nombre.toLowerCase()}` : clave ? `${a.nombre}: ${FAENAS.find((f) => f.clave === clave)!.nombre.toLowerCase()}` : `${a.nombre} queda libre`);
  }
  avisar(texto: string) { const c = pedir('aviso'); c.textContent = texto; c.hidden = false; clearTimeout(this.cierre); this.cierre = window.setTimeout(() => { c.hidden = true; }, 2600); }

  private tocar(x: number, y: number) {
    const opciones = pedir('opciones'); if (!opciones.hidden) { opciones.hidden = true; return; }
    const v = new THREE.Vector3(), lejos = (p: THREE.Vector3) => { const q = this.cam.aPantalla(p); return Math.hypot(q.x - x, q.y - y); };
    // Primero la gente, que es chica y se mueve; después árboles, troncos y piedras.
    let quien: Aldeano | null = null, mejor = ALCANCE;
    for (const a of this.aldea.gente) { const l = this.gente.lugar.get(a.id); if (!l) continue; const d = lejos(v.set(l.x, l.y + 1, l.z)); if (d < mejor) { mejor = d; quien = a; } }
    if (quien) { this.contar('persona'); return this.elegir(quien.id); }
    let cual: Fuente | null = null; mejor = ALCANCE;
    for (const f of this.aldea.fuentes) {
      if (!f.queda) continue;
      const h = this.altura(f.este, f.sur), a = this.cam.aPantalla(v.set(f.este, h, f.sur)); if (Math.abs(a.x - x) > 90 || Math.abs(a.y - y) > 260) continue;
      // Distancia del dedo al tronco entero, no solo al pie.
      const b = this.cam.aPantalla(v.set(f.este, h + ALTO[f.tipo], f.sur)), dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if (d < mejor) { mejor = d; cual = f; }
    }
    this.contar(cual ? TIPOS_FUENTE[(cual as Fuente).tipo].nombre.toLowerCase() : 'nada');
    if (!cual) return this.elegir(null);
    const t = TIPOS_FUENTE[cual.tipo], a = this.aldea.gente.find((g) => g.id === this.elegido);
    if (!a) return this.avisar(`${t.nombre}: quedan ${cual.queda} ${t.unidad}. Elegí a alguien para que venga acá.`);
    const faena = FAENAS.find((f) => f.fuentes.includes(cual!.tipo))!;
    this.aldea.ordenar({ tipo: 'trabajo', aldeano: a.id, trabajo: faena.clave, fuente: cual.id });
    this.avisar(`${a.nombre} va a este lugar (${t.nombre.toLowerCase()}, quedan ${cual.queda})`);
  }

  private poner(id: string, html: string) { if (this.escrito.get(id) !== html) { this.escrito.set(id, html); pedir(id).innerHTML = html; } }
  /** Los textos se renuevan cuatro veces por segundo, y solo si cambiaron. */
  actualizar(ms: number) {
    this.espera += ms; if (this.espera < 250 || (this.pulsando && ms < 1e4)) return; this.espera = 0;
    const al = this.aldea, a = al.gente.find((g) => g.id === this.elegido);
    this.poner('acopio', MATERIALES.map((m) => `<span>${m.nombre}<b>${al.acopio[m.clave]}</b></span>`).join(''));
    this.poner('gente', al.gente.map((g) => `<button data-id="${g.id}"${g === a ? ' class="elegido"' : ''}><b>${g.nombre}</b><small>${al.describir(g)}${g.lleva ? ` (${g.lleva.cantidad})` : ''}</small></button>`).join(''));
    this.poner('tiempo', [0, ...VELOCIDADES].map((v) => `<button data-v="${v}"${v === this.velocidad ? ' class="elegido"' : ''}${v ? '' : ' aria-label="Pausa"'}>${v ? `x${v}` : 'II'}</button>`).join(''));
    pedir('ordenes').hidden = !a; if (!a) return;
    const hab = Object.entries(HABILIDADES).map(([k, n]) => `${n} ${a.habilidades[k].toFixed(1)}`).join(' · ');
    const obras = EDIFICIOS.filter((e) => !e.alEmpezar).map((t) => {
      const e = al.edificios.find((x) => x.clave === t.clave), falta = e ? al.falta(e) : t.costo;
      const nota = e?.terminado ? 'terminada' : Object.keys(falta).length ? `${e ? 'faltan' : 'pide'} ${Object.entries(falta).map(([m, n]) => `${n} ${m}`).join(' y ')}` : `${Math.round(e!.avance * 100)}% hecha`;
      return `<button data-orden="obra:${t.clave}"${e?.terminado ? ' disabled' : ''}${e && a.trabajo === `construir:${e.id}` ? ' class="elegido"' : ''}>${t.nombre}<small>${nota}</small></button>`;
    }).join('');
    this.poner('ordenes', `<p>${hab}</p><div>${FAENAS.map((f) => `<button data-orden="trabajo:${f.clave}"${a.trabajo === f.clave ? ' class="elegido"' : ''}>${f.nombre}</button>`).join('')}${obras}<button data-orden="trabajo:"${a.trabajo === null ? ' class="elegido"' : ''}>Dejar libre</button></div>`);
  }
}
