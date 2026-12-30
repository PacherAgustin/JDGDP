import datos from '../datos/controles.json';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!, D = datos.acomodar, GUARDADO = 'survival-botones', VIEJO = 'survival-joystick-lugar';
export type Pieza = keyof typeof D.piezas; const PIEZAS = Object.keys(D.piezas) as Pieza[], entre = (x: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), x));
/** Dónde está el centro de un botón: a cuántos puntos del borde más cercano, o del medio. Así, si la pantalla cambia de medida, sigue en su rincón. */
export interface Lugar { h: 'izq' | 'medio' | 'der'; v: 'arriba' | 'abajo'; x: number; y: number }
/** Lo que se cambió de un botón. Lo que falta, queda como viene. "mide": su medida sin agrandar, para que entre en la pantalla aunque no se lo vea. */
export interface Cambio { lugar?: Lugar; /** Cuántas veces más grande. */ k?: number; /** De 0 a 1. */ o?: number; mide?: [number, number] }
export const anclar = (x: number, y: number, W: number, H: number): Lugar => { const h = x < W * 0.38 ? 'izq' : x > W * 0.62 ? 'der' : 'medio', v = y < H / 2 ? 'arriba' : 'abajo'; return { h, v, x: Math.round(h === 'izq' ? x : h === 'der' ? W - x : x - W / 2), y: Math.round(v === 'arriba' ? y : H - y) }; };
/** Vuelve a puntos de la pantalla, siempre con el botón entero adentro. */
export const desanclar = (l: Lugar, W: number, H: number, w = 0, h = 0): [number, number] => [entre(l.h === 'izq' ? l.x : l.h === 'der' ? W - l.x : W / 2 + l.x, w / 2 + 2, W - w / 2 - 2), entre(l.v === 'arriba' ? l.y : H - l.y, h / 2 + 1, H - h / 2 - 1)];
/** Lo guardado, sin nada roto ni desconocido. */
export function limpiar(texto: string | null): Partial<Record<Pieza, Cambio>> {
  let v: unknown; try { v = JSON.parse(texto ?? ''); } catch { return {}; } const r: Partial<Record<Pieza, Cambio>> = {}, n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x); if (!v || typeof v !== 'object') return r;
  for (const id of PIEZAS) { const c = (v as Record<string, Cambio>)[id], q: Cambio = {}; if (!c || typeof c !== 'object') continue; if (n(c.k)) q.k = entre(c.k, D.tamano[0], D.tamano[1]); if (n(c.o)) q.o = entre(c.o, minimo(id), 1); const l = c.lugar; if (l && n(l.x) && n(l.y) && ['izq', 'medio', 'der'].includes(l.h) && ['arriba', 'abajo'].includes(l.v)) q.lugar = { h: l.h, v: l.v, x: l.x, y: l.y }; if (Array.isArray(c.mide) && c.mide.length === 2 && c.mide.every(n)) q.mide = c.mide; if (Object.keys(q).length) r[id] = q; }
  return r;
}
/** El de opciones no puede desaparecer: por ahí se vuelve a acomodar todo. */ const minimo = (id: Pieza) => (id === 'abrir' ? D.opacidadOpciones : D.opacidad[0]);
const REDONDOS: Pieza[] = ['andar', 'mirar', 'usar', 'correr', 'saltar', 'agachar', 'gestos'];
type Caja = { id: Pieza; x: number; y: number; w: number; h: number };
const seTapan = (a: Caja, b: Caja) => { const ra = REDONDOS.includes(a.id), rb = REDONDOS.includes(b.id); if (ra && rb) return Math.hypot(a.x - b.x, a.y - b.y) < (a.w + b.w) / 2 - 2; if (!ra && !rb) return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 2; const [c, q] = ra ? [a, b] : [b, a]; return Math.hypot(Math.max(0, Math.abs(c.x - q.x) - q.w / 2), Math.max(0, Math.abs(c.y - q.y) - q.h / 2)) < c.w / 2 - 2; };

/**
 * El tamaño, la transparencia y el lugar de cada botón y joystick, a gusto de quien juega. Queda guardado en el teléfono, aparte de la partida: empezar de nuevo no lo cambia.
 * La pantalla de acomodar se abre desde Opciones y mientras tanto el juego espera. Los botones que hay, y de cuánto a cuánto se pueden cambiar, están en `controles.json`.
 */
export class Acomodo {
  private cambios: Partial<Record<Pieza, Cambio>> = {}; private elegida: Pieza | null = null; private dedo: { id: number; dx: number; dy: number; xa: number; ya: number; va: boolean } | null = null; private obra = false; private seguro = 0; private todos: { k: number | null; o: number | null } = { k: null, o: null };
  /** El joystick de moverse está siempre en su lugar; si no, aparece bajo el dedo y solo cuentan su tamaño y su transparencia. */ fijo = false; /** Se movió el joystick de lugar en esta pantalla. */ movido = false; alAbrir: () => void = () => {}; alCerrar: () => void = () => {};
  constructor() {
    try { this.cambios = limpiar(localStorage.getItem(GUARDADO)); if (!localStorage.getItem(GUARDADO)) { const l = JSON.parse(localStorage.getItem(VIEJO) ?? 'null'); if (Number.isFinite(l?.x) && Number.isFinite(l?.y)) this.cambios.andar = { lugar: anclar(l.x, innerHeight - l.y, innerWidth, innerHeight), mide: [118, 118] }; } } catch { /* sin permiso o dañado */ }
    this.ponerTodo(); addEventListener('resize', () => { this.ponerTodo(); if (this.abierto) this.marcar(); }); this.escuchar();
  }
  get abierto(): boolean { return !$('acomodar').hidden; }
  /** Cuántas veces más grande que como viene. */ escala(id: Pieza): number { return this.cambios[id]?.k ?? 1; }
  /** El joystick de moverse quedó en la mitad derecha: ahí la vista se arrastra desde la izquierda. */ get cambiado(): boolean { const l = this.cambios.andar?.lugar; return this.fijo && !!l && desanclar(l, innerWidth, innerHeight)[0] > innerWidth / 2; }
  private guardar() { try { localStorage.setItem(GUARDADO, JSON.stringify(this.cambios)); } catch { /* sin permiso */ } }
  private ponerTodo() { for (const id of PIEZAS) this.poner(id); }
  poner(id: Pieza) {
    const e = $(id), s = e.style, c = this.cambios[id], k = c?.k ?? 1, l = id === 'andar' && !this.fijo ? undefined : c?.lugar; s.setProperty('--op', String(c?.o ?? D.piezas[id].opacidad)); s.scale = k === 1 ? '' : String(k); e.classList.toggle('suelto', !!l);
    if (!l) { for (const x of ['left', 'right', 'top', 'bottom', 'margin', 'transform', 'translate', 'transformOrigin'] as const) s[x] = ''; if (id === 'centro') e.classList.remove('sube'); if (id === 'mochila') for (const x of ['left', 'top', 'bottom'] as const) $('lugar').style[x] = ''; return; }
    const [w, h] = this.medir(id), W = innerWidth, H = innerHeight, [x, y] = desanclar(l, W, H, w * k, h * k); s.left = `${x}px`; s.right = 'auto'; s.margin = '0'; s.transform = 'none'; s.top = `${y}px`; s.bottom = 'auto'; s.translate = '-50% -50%';
    // Debajo de la estación salen carteles: crecen hacia el medio de la pantalla sin correrla.
    if (id === 'centro') { const sube = y > H / 2; e.classList.toggle('sube', sube); s.translate = '-50% 0'; s.transformOrigin = sube ? '50% 100%' : '50% 0'; if (sube) { s.top = 'auto'; s.bottom = `${H - y - (h * k) / 2}px`; } else s.top = `${y - (h * k) / 2}px`; }
    if (id === 'mochila') { const q = $('lugar').style, alto = y - (h * k) / 2, baja = alto < 64; q.left = `${entre(x, 130, W - 130)}px`; q.top = baja ? `${y + (h * k) / 2 + 12}px` : 'auto'; q.bottom = baja ? 'auto' : `${H - alto + 12}px`; }
  }
  /** La medida sin agrandar. */
  private medir(id: Pieza): [number, number] { const e = $(id === 'centro' ? 'arco' : id); return e.offsetWidth ? [e.offsetWidth, e.offsetHeight] : this.cambios[id]?.mide ?? [60, 60]; }
  private caja(id: Pieza): Caja { const r = $(id === 'centro' ? 'arco' : id).getBoundingClientRect(); return { id, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }
  /** Los que se ven ahora: al elegir dónde va una obra, sus tres botones ocupan el lugar de la mochila. */
  private get aca(): Pieza[] { return PIEZAS.filter((id) => (this.obra ? id !== 'mochila' && id !== 'inventario' : id !== 'colocar')); }
  /** Lo deja con el centro en ese punto de la pantalla. */
  private mover(id: Pieza, x: number, y: number) { const c = (this.cambios[id] ??= {}); if (!c.lugar) $(id).classList.add('suelto'); const m = (c.mide = this.medir(id)), k = c.k ?? 1; c.lugar = anclar(...desanclar({ h: 'izq', v: 'arriba', x, y }, innerWidth, innerHeight, m[0] * k, m[1] * k), innerWidth, innerHeight); this.poner(id); if (id === 'andar') this.movido = true; }
  private cambiar(que: 'k' | 'o', v: number) {
    this.todos[que] = this.elegida ? this.todos[que] : v;
    for (const id of this.elegida ? [this.elegida] : PIEZAS) {
      if (que === 'o') { (this.cambios[id] ??= {}).o = Math.max(minimo(id), v); this.poner(id); continue; }
      const c = (this.cambios[id] ??= {}), m = this.medir(id), a = this.caja(id); c.k = Math.min(v, (innerWidth - 6) / m[0], (innerHeight - 6) / m[1]); const movido = this.movido; if (a.w && !(id === 'andar' && !movido && !c.lugar)) this.mover(id, a.x, a.y); else this.poner(id); this.movido = movido;
    }
    this.marcar();
  }
  abrir() { this.hoja = null; this.movido = this.obra = false; this.elegida = null; this.todos = { k: null, o: null }; if (!$('usar').querySelector('i')!.innerHTML) $('usar').querySelector('i')!.innerHTML = ico('hacha', 34); if (!$('fijada').innerHTML) $('fijada').innerHTML = `${ico('fuego', 26)}<span><i class="hay">${ico('piedra', 18)}6/6</i><i>${ico('ramas', 18)}2/5</i></span>`; this.alAbrir(); $('acomodar').hidden = false; document.body.classList.add('acomodando'); document.body.classList.remove('con-obra'); this.marcar(); }
  cerrar() { this.guardar(); $('acomodar').hidden = true; document.body.classList.remove('acomodando', 'con-obra'); this.alCerrar(); }
  private elegir(id: Pieza | null) { this.elegida = id; this.seguro = 0; this.marcar(); }
  /** Los contornos, y lo que dice la hoja. */
  private marcar() {
    const l = this.aca.map((id) => this.caja(id)), e = this.elegida, tapan = new Set<Pieza>(); l.forEach((a, i) => { for (const b of l.slice(i + 1)) if (seTapan(a, b)) tapan.add(a.id).add(b.id); });
    $('marcos').innerHTML = l.map((q) => `<i class="${q.id === e ? 'va' : ''} ${tapan.has(q.id) ? 'choca' : ''}" style="left:${(q.x - q.w / 2 - 4).toFixed(1)}px;top:${(q.y - q.h / 2 - 4).toFixed(1)}px;width:${(q.w + 8).toFixed(1)}px;height:${(q.h + 8).toFixed(1)}px;border-radius:${REDONDOS.includes(q.id) ? '50%' : '8px'}"></i>`).join('');
    $('cual').textContent = e ? D.piezas[e].nombre : 'Todos los botones'; $('ayuda').textContent = e && tapan.has(e) ? 'Se tapa con otro botón' : e === 'andar' && !this.fijoAntes && !this.movido ? 'Aparece donde apoyás el dedo. Si lo movés, queda fijo ahí' : e ? 'Arrastralo adonde quieras' : 'Tocá uno para cambiarlo solo. Esta hoja también se arrastra';
    for (const que of ['k', 'o'] as const) { const t = document.querySelector<HTMLElement>(`#ajuste [data-tira="${que}"]`)!, [a, b] = que === 'k' ? D.tamano : D.opacidad, v = e ? this.cambios[e]?.[que] ?? (que === 'k' ? 1 : D.piezas[e].opacidad) : this.todos[que]; t.style.setProperty('--va', String(v === null ? 0.5 : entre((v - a) / (b - a), 0, 1))); t.classList.toggle('sin', v === null); t.parentElement!.querySelector('b')!.textContent = v === null ? '' : `${Math.round(v * 100)} %`; }
    $('uno-antes').toggleAttribute('disabled', !e || !this.cambios[e]); $('todos-antes').textContent = this.seguro ? '¿Seguro? Tocá otra vez' : 'Todos como antes'; $('otra-tanda').textContent = this.obra ? 'Ver la barra' : 'Ver los de ubicar'; this.correrHoja();
  }
  /** Cómo estaba el joystick al abrir. */ fijoAntes = false;
  /** Dónde se dejó la hoja, si se la arrastró de su cabecera. */ private hoja: [number, number] | null = null;
  /** La hoja se va para donde no tape al que se está acomodando y tape lo menos posible de los demás. */
  private correrHoja() {
    const a = $('ajuste'), w = a.offsetWidth, h = a.offsetHeight, W = innerWidth, H = innerHeight, en = (x: number, y: number): [number, number] => [entre(x, w / 2 + 4, W - w / 2 - 4), entre(y, h / 2 + 2, H - h / 2 - 2)], l = this.aca.map((id) => this.caja(id)); let mejor = en(W / 2, H * 0.47), menos = 1e12;
    const pisa = (x: number, y: number) => l.reduce((s, q) => s + (q.id === this.elegida ? 20 : 1) * Math.max(0, Math.min(x + w / 2, q.x + q.w / 2) - Math.max(x - w / 2, q.x - q.w / 2)) * Math.max(0, Math.min(y + h / 2, q.y + q.h / 2) - Math.max(y - h / 2, q.y - q.h / 2)), 0);
    if (this.hoja) mejor = en(...this.hoja); else if (this.elegida) for (const y of [0.47, 0, 1]) for (const x of [0.5, 0.4, 0.6, 0.3, 0.7, 0, 1]) { const q = en(W * x, H * y), s = pisa(...q); if (s < menos - 60) { menos = s; mejor = q; } }
    a.style.left = `${mejor[0]}px`; a.style.top = `${mejor[1]}px`;
  }
  private escuchar() {
    const f = $('acomodar'), hoja = $('ajuste'), cabeza = hoja.querySelector('h3')!; let lleva: { id: number; dx: number; dy: number } | null = null;
    cabeza.addEventListener('pointerdown', (e) => { e.preventDefault(); cabeza.setPointerCapture(e.pointerId); lleva = { id: e.pointerId, dx: parseFloat(hoja.style.left) - e.clientX, dy: parseFloat(hoja.style.top) - e.clientY }; }); cabeza.addEventListener('pointermove', (e) => { if (lleva?.id !== e.pointerId) return; this.hoja = [e.clientX + lleva.dx, e.clientY + lleva.dy]; this.correrHoja(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) cabeza.addEventListener(t, () => { lleva = null; });
    f.addEventListener('touchstart', (e) => { if (!(e.target as HTMLElement).closest('button')) e.preventDefault(); }, { passive: false });
    f.addEventListener('pointerdown', (e) => {
      if (hoja.contains(e.target as Node) || this.dedo || lleva) return; e.preventDefault(); const l = this.aca.map((id) => this.caja(id)).filter((q) => Math.abs(e.clientX - q.x) < q.w / 2 + 9 && Math.abs(e.clientY - q.y) < q.h / 2 + 9).sort((a, b) => Number(b.id === this.elegida) - Number(a.id === this.elegida) || a.w * a.h - b.w * b.h), q = l[0]; this.elegir(q?.id ?? null); if (!q) return;
      f.setPointerCapture(e.pointerId); this.dedo = { id: e.pointerId, dx: q.x - e.clientX, dy: q.y - e.clientY, xa: e.clientX, ya: e.clientY, va: false };
    });
    f.addEventListener('pointermove', (e) => { const d = this.dedo; if (d?.id !== e.pointerId || !this.elegida) return; if (!d.va && Math.hypot(e.clientX - d.xa, e.clientY - d.ya) < 6) return; d.va = true; hoja.classList.add('lejos'); this.mover(this.elegida, e.clientX + d.dx, e.clientY + d.dy); this.marcar(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) f.addEventListener(t, (e) => { if (this.dedo?.id !== e.pointerId) return; this.dedo = null; hoja.classList.remove('lejos'); this.guardar(); this.marcar(); });
    for (const t of document.querySelectorAll<HTMLElement>('#ajuste [data-tira]')) {
      const que = t.dataset.tira as 'k' | 'o', [a, b] = que === 'k' ? D.tamano : D.opacidad, pone = (e: PointerEvent) => { const r = t.getBoundingClientRect(), v = a + entre((e.clientX - r.left - 13) / (r.width - 26), 0, 1) * (b - a); this.cambiar(que, Math.round(v * 20) / 20); };
      t.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); t.setPointerCapture(e.pointerId); pone(e); }); t.addEventListener('pointermove', (e) => { if (t.hasPointerCapture(e.pointerId)) pone(e); }); t.addEventListener('pointerup', () => this.guardar());
    }
    $('uno-antes').onclick = () => { const id = this.elegida; if (!id) return; delete this.cambios[id]; if (id === 'andar') this.movido = false; this.poner(id); this.guardar(); this.marcar(); };
    $('todos-antes').onclick = () => { if (!this.seguro) { this.seguro = 1; return this.marcar(); } this.cambios = {}; this.movido = false; this.todos = { k: null, o: null }; this.ponerTodo(); this.guardar(); this.elegir(null); };
    $('otra-tanda').onclick = () => { this.obra = !this.obra; document.body.classList.toggle('con-obra', this.obra); this.elegir(null); }; $('listo').onclick = () => this.cerrar(); $('acomodar-ya').onclick = () => this.abrir();
  }
}
