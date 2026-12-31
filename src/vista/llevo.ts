import datosFicha from '../datos/ficha.json';
import { type Clase, esBolsa, LLEVAR, material, type Parte, tipoBolsa } from '../sim/cosas';
import { type A, alcanza, type Bolsa, casillas, type De, formaEn, girar, mover, otroGiro, type Pila, pilaEn, pesoDe, pesoDeBolsa, pesoDelAgua, pesoVacia, ponerse, type Puesto, rota, montonDe, sacarse, vacia } from '../sim/inventario';
import type { Juego, Orden } from '../sim/juego';
import { balanza, carga, habilidades, personaje, salud } from './ficha';
import { cosaEnCasillas, ico } from './iconos';
import type { Examen, Lugares } from './retrato';
import { lista, males, parteTocada, tratar, vital } from './salud';
import { Taller } from './taller';

const $ = (id: string) => document.getElementById(id)!, entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const coma = (n: number, d: number) => n.toFixed(d).replace('.', ','), limpio = (n: number) => coma(n, 1).replace(',0', '');
/** Un peso, dicho corto: en gramos si es muy poco. */
export const kilos = (n: number): string => (n < 0.0995 ? `${Math.max(1, Math.round(n * 1000))} g` : `${coma(n, n < 9.95 ? 2 : 1)} kg`);
const igual = (a: Origen | null, b: Origen | null) => JSON.stringify(a) === JSON.stringify(b);
/** De dónde sale lo que se arrastra: un lugar de siempre, o una bolsa puesta. */
type Origen = De | { puesta: number };
const esPuesta = (o: Origen): o is { puesta: number } => typeof o === 'object' && 'puesta' in o;
/** Dónde caería lo que se arrastra. */
type Destino = { a: A; caja?: HTMLElement; mal: boolean; ancho?: number; alto?: number } | { cuerpo: string; mal: boolean } | 'suelo' | 'guardar' | null;
interface Dedo { id: number; de: Origen; e: HTMLElement; x: number; y: number; va: boolean; /** Desde dónde se agarró, en casillas. */ gx: number; gy: number; gira: number; /** Dónde está ahora. */ ex: number; ey: number; /** Está encima del botón de girar. */ enGirar: boolean }
export type Hoja = 'personaje' | 'salud' | 'heridas' | 'mochila' | 'habilidades' | 'hacer';
const HOJAS: [Hoja, string, string][] = [['personaje', 'Personaje', 'persona'], ['salud', 'Salud', 'pulso'], ['heridas', 'Heridas', 'venda'], ['mochila', 'Mochila', 'mochila'], ['habilidades', 'Habilidades', 'destreza'], ['hacer', 'Fabricación', 'martillo']];
/** Lo que se puede resaltar en la mochila, con su dibujo. */ const CLASES: [Clase, string, string][] = [['salud', 'Salud', 'venda'], ['comida', 'Comida', 'bayas'], ['herramientas', 'Herramientas', 'hachaLisa'], ['materiales', 'Materiales', 'madera'], ['llevar', 'Para llevar', 'bolsa']];
/** La figura de la hoja de heridas, de los dos lados. */ const LADOS = [['frente', 'Frente'], ['espalda', 'Espalda']] as const;
/** Cuántas casillas antes de una cuadrícula ya cuenta como si estuviera adentro. */ const ANTES = 1.5;

/**
 * Lo que lleva encima y lo que se sabe del personaje, en seis hojas; la de hacer cosas está en `taller.ts`. En la de la mochila: la figura con lo que lleva puesto, las cuadrículas de los bolsillos y las bolsas, y los datos de lo que se elige.
 * También lleva el dedo, en la hoja y en la barra: tocar elige, y arrastrar mueve, cambia, junta, pone y saca. Mientras se arrastra, tocar con otro dedo en cualquier lado gira lo que se lleva; entre o no, siempre se puede. Para dejar algo en el suelo se lo lleva hasta "Soltar" o, con la hoja cerrada, de la barra al mundo.
 * Ocupa toda la pantalla, y mientras está abierta el juego espera: las órdenes valen igual, porque mover cosas no lleva tiempo. Solo lee la partida: cada cambio sale como una orden.
 */
export class Llevo {
  /** Lo elegido en la hoja: algo, una de las bolsas, o un lugar vacío del cuerpo. */ private elegido: De | null = null; private bolsa: number | null = null; private ranura: string | null = null;
  /** A dónde se mandó lo elegido, para seguir teniéndolo elegido cuando llegue. */ private va: A | null = null; private hoja: Hoja = 'mochila';
  private dedo: Dedo | null = null; private puesto: Record<string, string> = {};
  /** Lo que está girado en cada lugar de la barra: ahí no cambia nada, pero así va a caer. */ private giradas: ([que: string, giro: number] | null)[] = [];
  /** Lo que se giró en su cuadrícula y así no entra: se lo ve encima, en rojo, hasta que se lo lleve a otro lado. */ private pendiente: { de: De; gira: number } | null = null;
  /** Cómo se ve ahora lo que se arrastra. */ private forma = ''; /** Hasta cuándo no valen los toques: los que hizo el otro dedo al girar. */ private sordo = 0; private foto = '';
  /** Lo que se resalta; lo demás se apaga. */ private filtro: Clase | null = null;
  /** Lo elegido en la hoja de heridas. */ private mal: string | null = null;
  /** Lo construido que está abierto, para guardar ahí. */ obra: number | null = null; /** Tocar la barra con la hoja cerrada. */ alTocar: (i: number) => void = () => {}; alCerrar: () => void = () => {}; /** Algo cambió: hay que volver a dibujar ya. */ yaMismo: () => void = () => {};
  /** Dibuja al personaje con lo que lleva puesto. */ retratar: (lienzo: HTMLCanvasElement, puesto: string[]) => void = () => {}; /** Lo mismo, con sus heridas. */ examinar: (lienzo: HTMLCanvasElement, puesto: string[], e: Examen) => Lugares = () => ({}); private lugares: Partial<Record<Examen['cara'], Lugares>> = {};
  /** La hoja de hacer cosas. */ readonly taller = new Taller(); /** Se eligió hacer algo: qué clase de cosa y cuál. */ alHacer: (que: string, cual: string) => void = () => {};
  constructor(private juego: () => Juego) {
    $('lugares').innerHTML = Array.from({ length: LLEVAR.barra.lugares }, (_, i) => `<button data-i="${i}" aria-label="Lugar ${i + 1}"></button>`).join('');
    const h = $('llevo'); h.innerHTML = `<h3><nav>${HOJAS.map(([k, n, i]) => `<button data-hoja="${k}">${ico(i, 18)}<span>${n}</span></button>`).join('')}</nav><small></small></h3><button class="cerrar" aria-label="Cerrar">${ico('mal', 18)}</button><div class="cuerpo"><div class="figura"><canvas></canvas><div class="ranuras"></div><input id="nombre" type="text" maxlength="20" placeholder="Tu nombre" aria-label="Nombre del personaje" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div><div class="bolsas"></div><div class="datos"></div><div class="examen"><div class="cuadro">${LADOS.map(([k, n]) => `<figure data-lado="${k}"><canvas></canvas><small>${n}</small></figure>`).join('')}</div><div class="vital"></div><div class="males"><div class="tiene"></div><div class="tratar"></div></div></div><div class="ficha"></div><div class="ficha otra"></div><div class="taller" id="fabricar" hidden></div></div>`;
    for (const id of ['lugares', 'llevo']) {
      const c = $(id); c.addEventListener('pointerdown', (e) => this.apoya(c, e)); c.addEventListener('pointermove', (e) => { if (this.dedo?.id === e.pointerId) this.arrastra(e.clientX, e.clientY); }); for (const t of ['pointerup', 'pointercancel'] as const) c.addEventListener(t, (e) => this.suelta(e, t === 'pointerup'));
    }
    /* El toque que la abrió no cuenta: al soltarlo, el dedo queda justo encima de algún botón de la hoja. */ h.addEventListener('pointerdown', () => { this.suyo = true; }, true); h.addEventListener('click', (e) => { if (!this.suyo && e.detail) return; this.suyo = false; this.boton(e.target as HTMLElement, e); });
    // Con el dedo adentro de la hoja no se corre la página ni se agranda.
    h.addEventListener('touchstart', (e) => { if ((e.target as HTMLElement).closest('.casillas, .figura canvas, .ranura')) e.preventDefault(); }, { passive: false });
    // Mientras se arrastra, otro dedo gira lo que se lleva, y ese toque no vale para nada más.
    const otro = () => this.abierta && !!this.dedo?.va;
    addEventListener('pointerdown', (e) => { if (!otro()) { this.sordo = 0; return; } if (e.pointerId === this.dedo!.id) return; e.preventDefault(); e.stopPropagation(); this.sordo = performance.now() + 450; this.girarYa(); }, true);
    addEventListener('touchstart', (e) => { if (otro() && e.touches.length > 1) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, passive: false }); addEventListener('click', (e) => { if (performance.now() < this.sordo) { e.preventDefault(); e.stopPropagation(); } }, true);
    $('lugares').addEventListener('wheel', (e) => { e.preventDefault(); this.rueda(Math.sign(e.deltaY)); }, { passive: false });
    addEventListener('keydown', (e) => { if (this.abierta && !e.repeat && e.key === 'r') { if (this.dedo?.va) this.girarYa(); else this.hacer('girar'); } });
    const nombre = $('nombre') as HTMLInputElement; for (const t of ['keydown', 'keyup'] as const) nombre.addEventListener(t, (e) => { e.stopPropagation(); if (e.key === 'Enter') nombre.blur(); }); nombre.addEventListener('blur', () => { this.anotarNombre(); scrollTo(0, 0); });
  }
  private anotarNombre() { const n = ($('nombre') as HTMLInputElement).value; if (n.trim() !== this.juego().nombre) this.manda({ tipo: 'nombrar', nombre: n }); }
  get abierta(): boolean { return !$('llevo').hidden; }
  /** La hoja que se está viendo, si hay alguna. */ get viendo(): Hoja | null { return this.abierta ? this.hoja : null; }
  abrir(si: boolean, hoja: Hoja = 'mochila') {
    if (si === this.abierta) { if (si && hoja !== this.hoja) { this.soltarDedo(); this.nada(); this.ir(hoja); this.yaMismo(); } return; } if (!si && document.activeElement === $('nombre')) $('nombre').blur(); $('llevo').hidden = !si; $('inventario').classList.toggle('si', si); document.body.classList.toggle('en-mochila', si); this.nada(); this.va = null; this.foto = ''; this.soltarDedo(); this.suyo = false; this.ir(hoja); if (!si) this.obra = null; this.yaMismo();
  }
  private ir(h: Hoja) { this.hoja = h; this.mal = null; this.foto = ''; $('llevo').dataset.hoja = h; $('fabricar').hidden = h !== 'hacer' || !this.abierta; document.body.classList.toggle('en-ficha', this.abierta && h !== 'mochila'); for (const b of document.querySelectorAll<HTMLElement>('#llevo [data-hoja]')) b.classList.toggle('si', b.dataset.hoja === h); for (const f of document.querySelectorAll('#llevo .ficha')) f.scrollTop = 0; if (h === 'personaje') ($('nombre') as HTMLInputElement).value = this.juego().nombre; }
  /** El toque empezó adentro de la hoja. */ private suyo = false;
  private nada() { this.elegido = this.bolsa = this.ranura = this.pendiente = null; }
  /** La mano pasa a lo que sigue en la barra, salteando los lugares vacíos. */
  rueda(d: number) { if (!d) return; const j = this.juego(), n = LLEVAR.barra.lugares, desde = j.mano ?? (d > 0 ? -1 : n); for (let k = 1; k <= n; k++) { const i = (desde + d * k + n * 2) % n; if (!j.inv.barra[i]) continue; if (i !== j.mano) this.manda({ tipo: 'elegir', lugar: i }); return; } }
  /** Lo que lleva tiempo cierra la hoja, así el juego sigue y se ve. */ private yHacer(o: Orden) { this.manda(o); this.alCerrar(); }
  private manda(o: Orden) { this.juego().ordenar(o); this.yaMismo(); }

  // ---- El dedo.
  private de(e: HTMLElement): Origen { const { i, bolsa, parte, id, puesta } = e.dataset; return puesta !== undefined ? { puesta: Number(puesta) } : i !== undefined ? Number(i) : { bolsa: Number(bolsa), parte: Number(parte), id: Number(id) }; }
  /** Lo que hay ahí. Una bolsa puesta es una bolsa. */
  private lo(o: Origen): Pila | null { const inv = this.juego().inv; if (!esPuesta(o)) return pilaEn(inv, o); const b = inv.puestas.find((x) => x.id === o.puesta); return b ? { que: b.clave, n: 1, bolsa: b } : null; }
  /** Para qué lado está. */
  private gira(o: Origen): number { if (esPuesta(o)) return 0; if (typeof o === 'number') { const p = this.juego().inv.barra[o], g = this.giradas[o]; return p && g?.[0] === p.que ? g[1] : 0; } return this.pendiente && igual(this.pendiente.de, o) ? this.pendiente.gira : (this.lo(o) as Puesto | null)?.gira ?? 0; }
  private apoya(c: HTMLElement, e: PointerEvent) {
    const t = e.target as HTMLElement; if (this.dedo) return; if (this.hoja === 'personaje' && this.abierta) { const v = t.closest<HTMLElement>('.ranura'); if (!v) return; e.preventDefault(); const { puesta, lugar } = v.dataset; this.ir('mochila'); this.nada(); if (puesta !== undefined) this.bolsa = Number(puesta); else this.ranura = lugar!; return this.yaMismo(); } const b = t.closest<HTMLElement>('[data-i], .pila, [data-puesta]');
    // La figura no se agarra: lo puesto se toma de su cuadradito. Así, tocar al personaje no arrastra nada.
    if (!b) { const v = t.closest<HTMLElement>('.ranura'); if (v) { e.preventDefault(); return this.vacio(v.dataset.lugar!); } const k = t.closest<HTMLElement>('.casillas'); if (k) { e.preventDefault(); if (this.elegido !== null) return this.casilla(e.clientX, e.clientY); const c = this.cercana(k, e.clientX, e.clientY); if (c) this.tocar(this.de(c), true); } return; }
    e.preventDefault(); c.setPointerCapture(e.pointerId); const r = b.getBoundingClientRect(), lado = this.lado(), de = this.de(b); this.dedo = { id: e.pointerId, de, e: b, x: e.clientX, y: e.clientY, va: false, gx: (e.clientX - r.left) / lado, gy: (e.clientY - r.top) / lado, gira: this.gira(de), ex: e.clientX, ey: e.clientY, enGirar: false };
  }
  /** Lo que está al lado de donde se tocó: en el teléfono, un puñado de bayas queda más chico que el dedo. */
  private cercana(k: HTMLElement, x: number, y: number): HTMLElement | null { let r: HTMLElement | null = null, cerca = 13; for (const p of k.querySelectorAll<HTMLElement>('.pila')) { const q = p.getBoundingClientRect(), d = Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)); if (d < cerca) { cerca = d; r = p; } } return r; }
  private parteDe(de: De) { if (typeof de === 'number') return null; const b = this.juego().inv.puestas.find((x) => x.id === de.bolsa); return b ? tipoBolsa(b.clave).partes[de.parte] : null; }
  /** Lo que mide una casilla en la pantalla. */
  private lado(): number { const c = document.querySelector<HTMLElement>('#llevo .casillas:not([data-ata])'); return c?.offsetWidth ? c.clientWidth / Number(c.dataset.ancho) : 27; }
  private arrastra(ex: number, ey: number) {
    const d = this.dedo; if (!d) return; const p = this.lo(d.de); d.ex = ex; d.ey = ey; if (!d.va) {
      if (!p || Math.hypot(ex - d.x, ey - d.y) < (typeof d.de === 'number' ? 14 : 8)) return; if (esPuesta(d.de) && tipoBolsa(p.que).fijo) { this.soltarDedo(); return this.manda({ tipo: 'sacarse', bolsa: d.de.puesta }); } d.va = true; if (this.abierta) { const pend = this.pendiente; this.nada(); if (esPuesta(d.de)) this.bolsa = d.de.puesta; else { this.elegido = d.de; if (pend && igual(pend.de, d.de)) this.pendiente = pend; } this.yaMismo(); this.resaltar(); } for (const x of this.agarrados(d.de)) x.classList.add('va'); document.body.classList.toggle('llevando', this.abierta); if (typeof d.de === 'number' || esPuesta(d.de)) { const c = casillas(p.que, d.gira); d.gx = c.ancho / 2; d.gy = c.alto / 2; } this.forma = ''; $('arrastrado').hidden = false;
    }
    if (!p) return this.soltarDedo(); const girar = !!document.elementFromPoint(ex, ey)?.closest('[data-hace="girar"]'); if (girar !== d.enGirar) { d.enGirar = girar; if (girar) return this.girarYa(); }
    const q = this.destino(ex, ey, d.de, p, d), [gx, gy] = this.vestir(q, p, d), f = $('arrastrado'); f.style.transform = `translate(${(ex - gx).toFixed(1)}px, ${(ey - gy).toFixed(1)}px)`; this.marcar(q); f.classList.toggle('mal', !!q && typeof q === 'object' && q.mal); f.classList.toggle('suelo', q === 'suelo');
  }
  /** Mientras se arrastra, los cuadros no se rehacen: se les cambia solo qué está elegido. Al soltar se rehacen. */
  private resaltar() {
    const q = document.querySelectorAll<HTMLElement>('#llevo .ranura, #llevo [data-lleva], #llevo .pila'); for (const x of q) { const { puesta, lleva, id } = x.dataset, bolsa = puesta ?? lleva; x.classList.toggle(lleva !== undefined ? 'si' : 'elegido', bolsa !== undefined ? Number(bolsa) === this.bolsa : id !== undefined && igual(this.de(x), this.elegido)); }
    delete this.puesto.bolsas; delete this.puesto.ranuras;
  }
  /** Los dibujos de lo que se agarró, aunque se hayan vuelto a hacer. */
  private agarrados(o: Origen): Element[] { return typeof o === 'number' ? [$('lugares').children[o]] : [...document.querySelectorAll(esPuesta(o) ? `#llevo .ranura[data-puesta="${o.puesta}"]` : `#llevo .pila[data-id="${o.id}"]`)]; }
  /** Da un cuarto de vuelta a lo que va con el dedo, alrededor del dedo. */
  private girarYa() { const d = this.dedo, p = d && this.lo(d.de); if (!d || !p) return; const va = otroGiro(p.que, d.gira); for (; d.gira !== va; d.gira = (d.gira + 1) & 3) [d.gx, d.gy] = [casillas(p.que, d.gira).alto - d.gy, d.gx]; this.arrastra(d.ex, d.ey); }
  /** Lo que va con el dedo: sobre las casillas, y desde un poco antes, con su tamaño de verdad, por grande que sea; en cualquier otro lado, un cuadrado como los de la barra. Devuelve por dónde se lo lleva, en puntos de la pantalla. */
  private vestir(q: Destino, p: Pila, d: Dedo): [number, number] {
    const f = $('arrastrado'), c = casillas(p.que, d.gira), real = !!q && typeof q === 'object' && 'a' in q && !!q.caja && !q.caja.dataset.ata, b = $('lugares').children[0] as HTMLElement, r = b.getBoundingClientRect(), l = this.lado(), w = real ? c.ancho * l : r.width, h = real ? c.alto * l : r.height, forma = `${real}/${d.gira}/${w}/${h}`;
    if (forma !== this.forma) { this.forma = forma; f.style.setProperty('--c', `${l}px`); f.style.width = `${w}px`; f.style.height = `${h}px`; f.classList.toggle('real', real); f.style.setProperty('--giro', real ? '0' : `${d.gira * 90}deg`); f.innerHTML = `${real ? cosaEnCasillas(p.que, d.gira) : ico(material(p.que).icono, Math.round((30 * r.width) / (b.offsetWidth || r.width)))}${p.n > 1 ? `<b>${p.n}</b>` : ''}`; }
    return real ? [d.gx * l, d.gy * l] : [w / 2, h / 2];
  }
  /** Muestra dónde va a caer. */
  private marcar(q: Destino) {
    for (const x of document.querySelectorAll('#llevo .huella')) x.remove(); for (const x of document.querySelectorAll('#lugares .aca, .ranura.aca')) x.classList.remove('aca'); document.querySelector('#llevo [data-hace="soltar"]')?.classList.toggle('aca', q === 'suelo'); if (!q || typeof q !== 'object') return;
    if ('cuerpo' in q) { document.querySelector(`#llevo .ranura[data-lugar="${q.cuerpo}"]`)?.classList.add('aca'); return; } if (typeof q.a === 'number') { $('lugares').children[q.a].classList.add('aca'); return; }
    const h = document.createElement('i'); h.className = `huella${q.mal ? ' mal' : ''}`; h.style.cssText = `--x:${q.a.x};--y:${q.a.y};--w:${q.ancho};--h:${q.alto}`; q.caja!.append(h);
  }
  /** La cuadrícula en la que está el dedo, o la más cercana si está por entrar. */
  private cuadricula(x: number, y: number, l: number): HTMLElement | null { let mejor: HTMLElement | null = null, cerca = ANTES * l; for (const c of document.querySelectorAll<HTMLElement>('#llevo .casillas')) { const r = c.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < cerca) { cerca = d; mejor = c; } } return mejor; }
  /** Dónde cae si se suelta ahí, para el lado que está. */
  private destino(x: number, y: number, de: Origen, p: Pila, d: { gx: number; gy: number; gira: number }): Destino {
    const j = this.juego(), aca = document.elementFromPoint(x, y), l = this.lado(), prueba = (a: A) => (esPuesta(de) ? sacarse(structuredClone(j.inv), de.puesta, a) : mover(structuredClone(j.inv), de, a)), m = $('lugares').getBoundingClientRect(), dentro = (r: DOMRect) => x > r.left && x < r.right && y > r.top && y < r.bottom;
    if (this.abierta) {
      if (!esPuesta(de) && esBolsa(p.que) && dentro(document.querySelector('#llevo .figura')!.getBoundingClientRect())) return { cuerpo: tipoBolsa(p.que).lugar, mal: !!ponerse(structuredClone(j.inv), de) };
      const caja = aca?.closest('.datos, .figura') || y > m.top - 4 ? null : this.cuadricula(x, y, l);
      if (caja) { if (caja.dataset.ata) { const a = { bolsa: Number(caja.dataset.bolsa), parte: Number(caja.dataset.parte), x: 0, y: 0 }; return { a, caja, mal: !!prueba(a), ancho: 1, alto: 1 }; } const r = caja.getBoundingClientRect(), W = Number(caja.dataset.ancho), H = Number(caja.dataset.alto), c = casillas(p.que, d.gira), a = { bolsa: Number(caja.dataset.bolsa), parte: Number(caja.dataset.parte), x: entre(Math.round((x - r.left) / l - d.gx), 0, Math.max(0, W - c.ancho)), y: entre(Math.round((y - r.top) / l - d.gy), 0, Math.max(0, H - c.alto)), ...(d.gira ? { gira: d.gira } : {}) }; return { a, caja, mal: !!prueba(a), ancho: Math.min(c.ancho, W), alto: Math.min(c.alto, H) }; }
    }
    if (y > m.top - 20 && y < m.bottom + 24 && x > m.left - 30 && x < m.right + 30) { let mejor = 0, cerca = 1e9; [...$('lugares').children].forEach((c, i) => { const q = c.getBoundingClientRect(), k = Math.abs(q.left + q.width / 2 - x); if (k < cerca) { cerca = k; mejor = i; } }); if (mejor === de) return null; return { a: mejor, mal: !!prueba(mejor) }; }
    if (this.abierta) return aca?.closest('[data-hace="soltar"]') ? 'suelo' : null; return aca?.closest('#guardado') ? 'guardar' : aca?.closest('#inventario, #armar') ? null : 'suelo';
  }
  private soltarDedo() { if (this.dedo) for (const x of this.agarrados(this.dedo.de)) x.classList.remove('va'); this.dedo = null; document.body.classList.remove('llevando'); $('arrastrado').hidden = true; this.marcar(null); }
  private suelta(e: PointerEvent, bien: boolean) {
    const d = this.dedo; if (d?.id !== e.pointerId) return; const p = this.lo(d.de), q = d.va && p && bien ? this.destino(e.clientX, e.clientY, d.de, p, d) : null; this.soltarDedo(); if (!bien) return this.yaMismo();
    if (!d.va) return this.tocar(d.de, !!p); if (typeof d.de === 'number' && p) this.giradas[d.de] = d.gira ? [p.que, d.gira] : null;
    if (q === 'suelo') return this.manda(esPuesta(d.de) ? { tipo: 'sacarse', bolsa: d.de.puesta, a: 'suelo' } : { tipo: 'dejar', lugar: d.de }); if (q === 'guardar') { if (this.obra !== null && !esPuesta(d.de)) this.manda({ tipo: 'guardar', obra: this.obra, lugar: d.de }); return; }
    if (!q) return this.yaMismo(); if ('cuerpo' in q) { if (!esPuesta(d.de)) this.ponerse(d.de); return; } this.llevar(d.de, q.a, d.gira);
  }
  private llevar(de: Origen, a: A, gira: number) {
    this.va = this.abierta ? a : null; this.pendiente = null; const p = this.lo(de); if (typeof a === 'number' && p) { const otra = typeof de === 'number' ? this.giradas[a] : null; this.giradas[a] = gira ? [p.que, gira] : null; if (typeof de === 'number') this.giradas[de] = otra; }
    this.bolsa = null; this.manda(esPuesta(de) ? { tipo: 'sacarse', bolsa: de.puesta, a } : { tipo: 'cambiar', de, a });
  }
  private ponerse(de: De) { const p = this.lo(de); this.nada(); this.manda({ tipo: 'ponerse', lugar: de }); this.bolsa = this.juego().inv.puestas.find((b) => b.id === p?.bolsa?.id)?.id ?? null; this.yaMismo(); }
  /** Un toque sin arrastrar. */
  private tocar(de: Origen, hay: boolean) {
    if (!this.abierta) { if (typeof de === 'number') this.alTocar(de); return; }
    if (esPuesta(de)) { const x = this.bolsa === de.puesta; this.nada(); if (!x) this.bolsa = de.puesta; return this.yaMismo(); }
    if (!hay) { if (this.elegido !== null && typeof de === 'number') this.llevar(this.elegido, de, this.gira(this.elegido)); return; } const x = igual(this.elegido, de); this.nada(); if (!x) this.elegido = de; this.yaMismo();
  }
  /** Un toque en una casilla vacía: lo elegido va ahí. */
  private casilla(x: number, y: number) { const de = this.elegido, p = de === null ? null : this.lo(de); if (!p) return; const gira = this.gira(de!), q = this.destino(x, y, de!, p, { gx: 0.5, gy: 0.5, gira }); if (q && typeof q === 'object' && 'a' in q) this.llevar(de!, q.a, gira); }

  // ---- Los botones de la hoja.
  private boton(t: HTMLElement, e: MouseEvent) {
    if (t.closest('.cerrar')) return this.alCerrar(); const h = t.closest<HTMLElement>('[data-hoja]:not(#llevo)'); if (h) { this.soltarDedo(); this.nada(); this.ir(h.dataset.hoja as Hoja); return this.yaMismo(); } if (this.hoja === 'heridas') return this.tocarHerida(t, e); if (this.hoja === 'hacer') return this.enTaller(t); const b = t.closest<HTMLElement>('[data-hace]'); if (b) return this.hacer(b.dataset.hace!);
    const g = t.closest<HTMLElement>('[data-lleva]'); if (g) return this.tocar({ puesta: Number(g.dataset.lleva) }, true);
  }
  /** Un toque en la hoja de hacer cosas. */
  private enTaller(t: HTMLElement) { const b = t.closest<HTMLElement>('button'), T = this.taller; if (!b) return; const { clase, elige, anota, hacer, que } = b.dataset; if (clase) { T.verClase(clase); $('fabricar').querySelector('.hacibles')!.scrollTop = 0; } else if (elige) T.elegir(elige); else if (anota) T.anotar(T.anotado === anota ? null : anota); else if (hacer) return this.alHacer(hacer, que ?? ''); this.yaMismo(); }
  /** Un toque en la hoja de heridas: elige algo de la lista o del cuerpo, abre un renglón del menú, o cierra lo abierto. */
  private tocarHerida(t: HTMLElement, e: MouseEvent) {
    let mal = t.closest<HTMLElement>('[data-mal]')?.dataset.mal ?? null; const f = t.closest<HTMLElement>('.examen figure'); if (f) { const r = f.querySelector('canvas')!.getBoundingClientRect(); const cara = f.dataset.lado as Examen['cara']; mal = parteTocada(this.juego(), cara, (100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height, this.lugares[cara] ?? {}, r.width / r.height); }
    this.mal = mal === this.mal ? null : mal; this.yaMismo(); document.querySelector('#llevo .tiene .si')?.scrollIntoView({ block: 'nearest' });
  }
  /** Un lugar del cuerpo sin nada: si lo elegido va ahí, se lo pone; si no, cuenta para qué es. */
  private vacio(lugar: string) { const de = this.elegido, p = de === null ? null : this.lo(de); if (p?.bolsa && tipoBolsa(p.que).lugar === lugar) return this.ponerse(de!); const x = this.ranura === lugar; this.nada(); if (!x) this.ranura = lugar; this.yaMismo(); }
  /** Gira lo elegido donde está. Si así no entra, queda girado a la vista, en rojo, para llevarlo a otro lado. */
  private girar(de: De, p: Pila) {
    if (typeof de === 'number') { const g = otroGiro(p.que, this.gira(de)); this.giradas[de] = g ? [p.que, g] : null; } else if (this.parteDe(de)?.ata) return; else if (this.pendiente) { const g = otroGiro(p.que, this.pendiente.gira); this.pendiente = g === ((p as Puesto).gira ?? 0) ? null : { de, gira: g }; } else if (girar(structuredClone(this.juego().inv), de)) this.pendiente = { de, gira: otroGiro(p.que, (p as Puesto).gira) }; else this.juego().ordenar({ tipo: 'rotar', lugar: de }); this.yaMismo();
  }
  private hacer(que: string) {
    const de = this.elegido; if (que.startsWith('ver-')) { const c = que.slice(4) as Clase; this.filtro = this.filtro === c ? null : c; return this.yaMismo(); } if (que === 'ordenar') { this.nada(); return this.manda({ tipo: 'ordenar' }); }
    if (this.bolsa !== null) { const bolsa = this.bolsa; if (que === 'sacarse') { this.nada(); this.manda({ tipo: 'sacarse', bolsa }); } else if (que === 'soltar') { this.nada(); this.manda({ tipo: 'sacarse', bolsa, a: 'suelo' }); } else if (que === 'remendar') this.yHacer({ tipo: 'remendar', bolsa }); return; }
    const p = de === null ? null : this.lo(de); if (de === null || !p) return;
    if (que === 'dividir') return this.manda({ tipo: 'dividir', lugar: de }); if (que === 'girar') return this.girar(de, p); if (que === 'soltar') return this.manda({ tipo: 'dejar', lugar: de }); if (que === 'comer') return this.yHacer({ tipo: 'comer', lugar: de });
    if (que === 'ponerse') return this.ponerse(de); if (que === 'guardar' && this.obra !== null) return this.manda({ tipo: 'guardar', obra: this.obra, lugar: de });
  }

  // ---- Lo que se ve.
  private poner(e: HTMLElement, clave: string, html: string) { if (this.puesto[clave] === html) return; this.puesto[clave] = e.innerHTML = html; }
  /** Cada vez que algo pudo cambiar. */
  dibujar() {
    const j = this.juego(), inv = j.inv, peso = pesoDe(inv), m = $('lugares'), C = carga(j), pesada = C.que !== 'bien';
    inv.barra.forEach((p, i) => { const b = m.children[i] as HTMLElement, html = p ? `${ico(material(p.que).icono, 30)}${p.n > 1 ? `<b>${p.n}</b>` : ''}` : ''; if (this.giradas[i] && this.giradas[i]![0] !== p?.que) this.giradas[i] = null; if (b.dataset.hay !== html) { b.dataset.hay = html; b.innerHTML = html; } b.classList.toggle('si', j.mano === i); b.style.setProperty('--giro', `${this.abierta ? (this.giradas[i]?.[1] ?? 0) * 90 : 0}deg`); b.classList.toggle('elegido', this.abierta && this.elegido === i); });
    m.classList.toggle('pesada', pesada); const boton = $('inventario'); boton.classList.toggle('pesada', pesada); const cuanto = `${ico('mochila', 30)}<b>${Math.round(peso)} kg</b>`; this.poner(boton, 'boton', cuanto); if (!this.abierta) return;
    if (this.va !== null) { const a = this.va; this.va = null; if (typeof a === 'number') this.elegido = inv.barra[a] ? a : null; else { const p = inv.puestas.find((b) => b.id === a.bolsa)?.partes[a.parte].find((q) => { const c = casillas(q.que, q.gira); return a.x >= q.x && a.x < q.x + c.ancho && a.y >= q.y && a.y < q.y + c.alto; }); if (p) this.elegido = { bolsa: a.bolsa, parte: a.parte, id: p.id }; } }
    if (this.elegido !== null && !pilaEn(inv, this.elegido)) this.elegido = null; if (this.pendiente && !igual(this.pendiente.de, this.elegido)) this.pendiente = null; if (this.bolsa !== null && !inv.puestas.some((b) => b.id === this.bolsa)) this.bolsa = null; const p = this.elegido === null ? null : pilaEn(inv, this.elegido);
    const h = $('llevo'), en = (s: string) => h.querySelector<HTMLElement>(s)!; this.poner(en('h3 small'), 'peso', `<span class="${pesada ? 'mucho' : ''}"><b>${coma(peso, 1)} kg</b><i>${C.texto}</i></span>`);
    this.retrato(inv.puestas); const ranuras = () => this.poner(en('.ranuras'), 'ranuras', datosFicha.ranuras.map((r) => { const b = inv.puestas.find((x) => tipoBolsa(x.clave).lugar === r.lugar); return `<div class="ranura ${r.lado} ${b ? '' : r.falta ? 'falta' : 'vacia'} ${(b ? this.bolsa === b.id : this.ranura === r.lugar) ? 'elegido' : ''}" data-lugar="${r.lugar}" ${b ? `data-puesta="${b.id}"` : ''} role="button" aria-label="${r.nombre}">${ico(b && !tipoBolsa(b.clave).fijo ? material(b.clave).icono : r.icono, 26)}<small>${r.nombre}</small></div>`; }).join(''));
    if (this.hoja === 'heridas') { this.poner(en('.vital'), 'vital', vital(j)); this.poner(en('.tiene'), 'lista', lista(j, this.mal)); this.poner(en('.tratar'), 'tratar', tratar(j, this.mal)); return; } if (this.hoja === 'hacer') return this.poner($('fabricar'), 'taller', this.taller.html(j));
    if (this.hoja === 'personaje') { ranuras(); const [a, b] = personaje(j); this.poner(en('.ficha'), 'ficha', a); return this.poner(en('.ficha.otra'), 'otra', b); } if (this.hoja !== 'mochila') return this.poner(en('.ficha'), 'ficha', this.hoja === 'salud' ? salud(j) : habilidades(j));
    if (!this.dedo?.va) {
      const puestas = [...inv.puestas].sort((a, b) => ORDEN.indexOf(tipoBolsa(a.clave).lugar) - ORDEN.indexOf(tipoBolsa(b.clave).lugar)), sitio = puestas.map((b) => columnas(b).map((l) => [Math.max(...l.map(({ t }) => (t.ata ? 2 : t.ancho))), l.reduce((s, { t }) => s + (t.ata ? 2 : t.alto), 0), l.length]));
      // Con esto la página calcula cuánto mide una casilla para que entre todo: casillas de ancho y de alto, y cuántos huecos hay entre medio.
      h.style.setProperty('--columnas', `${sitio.flat().reduce((s, x) => s + x[0], 0)}`); h.style.setProperty('--juntas', `${sitio.reduce((s, x) => s + x.length - 1, 0)}`); h.style.setProperty('--bolsas', `${puestas.length}`); h.style.setProperty('--filas', `${Math.max(...sitio.flat().map((x) => x[1]))}`); h.style.setProperty('--rotulos', `${Math.max(...sitio.flat().map((x) => x[2]))}`); this.poner(en('.bolsas'), 'bolsas', puestas.map((b) => this.cuadros(b)).join('')); ranuras();
    }
    en('.bolsas').dataset.ver = this.filtro ?? '';
    const vacia = datosFicha.ranuras.find((r) => r.lugar === this.ranura), libres = inv.puestas.filter((b) => !rota(b)).reduce((s, b) => s + tipoBolsa(b.clave).partes.reduce((q, t, k) => q + (t.ata ? 0 : t.ancho * t.alto - b.partes[k].reduce((n, x) => n + casillas(x.que).celdas.length, 0)), 0), 0), moja = Math.max(0, ...inv.puestas.map((b) => b.mojada ?? 0));
    this.poner(en('.datos'), 'datos', `<div class="filtros">${CLASES.map(([k, n, i]) => `<button data-hace="ver-${k}" class="de-${k} ${this.filtro === k ? 'si' : ''}" aria-label="Resaltar: ${n}">${ico(i, 20)}</button>`).join('')}</div>${this.bolsa !== null ? this.deBolsa(j, inv.puestas.find((b) => b.id === this.bolsa)!) : p ? this.deCosa(j, p, this.elegido!) : vacia ? `<h4>${ico(vacia.icono, 30)}<span>${vacia.nombre}</span></h4><p>${vacia.falta ?? vacia.vacia}</p>${vacia.falta ? '<p><em>Más adelante.</em></p>' : ''}` : `${balanza(j)}<dl><dt>Casillas libres</dt><dd>${libres}</dd><dt>Humedad</dt><dd class="${moja > 0.4 ? 'mojado' : ''}">${humedad(moja)}</dd></dl><p class="ayudas">Tocá algo para ver qué es, o arrastralo. Con otro dedo, lo girás.</p><div class="botones"><button data-hace="ordenar" class="ancho">Ordenar todo</button></div>`}`);
  }
  /** La figura con lo que lleva puesto; en la hoja de heridas, sin las bolsas y de los dos lados. Se rehace solo si cambió algo; un momento después de abrir, así la hoja aparece enseguida. */
  private retrato(puestas: Bolsa[]) {
    const j = this.juego(), mal = this.hoja === 'heridas', l = puestas.filter((b) => !mal || tipoBolsa(b.clave).fijo).map((b) => b.clave), lienzos = [...document.querySelectorAll<HTMLCanvasElement>(mal ? '#llevo .examen canvas' : '#llevo .figura canvas')], k = Math.min(3, devicePixelRatio || 1), w = Math.round(lienzos[0].clientWidth * k), h = Math.round(lienzos[0].clientHeight * k), m = mal ? males(j).find((x) => x.id === this.mal) : undefined, foto = `${mal}/${l}/${w}/${h}/${j.persona.sexo}/${m?.zona}/${m?.herida}`; if (!w || foto === this.foto) return; this.foto = foto;
    setTimeout(() => { if (!this.abierta || this.foto !== foto) return; lienzos.forEach((c, i) => { c.width = w; c.height = h; try { if (mal) { const cara = LADOS[i][0]; this.lugares[cara] = this.examinar(c, l, { cara, piel: j.cuerpo.piel, heridas: j.cuerpo.heridas ?? [], zona: m?.zona, herida: m?.herida }); } else this.retratar(c, l); } catch (e) { console.error(e); } }); }, 30);
  }
  private cuadros(b: Bolsa): string {
    const t = tipoBolsa(b.clave), lleva = pesoDeBolsa(b) - pesoVacia(b.clave) - pesoDelAgua(b), varias = t.partes.length > 1 && !t.fijo;
    const una = ({ t: q, i }: Seccion) => `${varias ? `<small class="rotulo">${CORTO[q.ata ? 'ata' : q.va ?? 'adentro']}</small>` : ''}<div class="casillas ${q.ata ? 'amarre' : ''}" data-bolsa="${b.id}" data-parte="${i}" data-ancho="${q.ancho}" data-alto="${q.alto}" ${q.ata ? 'data-ata="1"' : ''} aria-label="${q.nombre}" style="--w:${q.ata ? 2 : q.ancho};--h:${q.ata ? 2 : q.alto}">${b.partes[i].map((p) => { const de = { bolsa: b.id, parte: i, id: p.id }, mal = !!this.pendiente && igual(this.pendiente.de, de), gira = mal ? this.pendiente!.gira : p.gira ?? 0, c = formaEn(q, p.que, gira), m = material(p.que); return `<div class="pila ${igual(this.elegido, de) ? 'elegido' : ''} ${mal ? 'mal' : ''}" data-bolsa="${b.id}" data-parte="${i}" data-id="${p.id}" data-que="${p.que}" data-clase="${m.clase}" style="--x:${p.x};--y:${p.y};--w:${q.ata ? 2 : c.ancho};--h:${q.ata ? 2 : c.alto}">${q.ata ? ico(m.icono, 24) : cosaEnCasillas(p.que, gira)}${p.n > 1 ? `<b>${p.n}</b>` : ''}</div>`; }).join('')}</div>`;
    return `<div class="bolsa ${rota(b) ? 'rota' : ''}" data-clave="${b.clave}"><button data-lleva="${b.id}" class="${this.bolsa === b.id ? 'si' : ''}"><b>${t.nombre.split(' ')[0]}</b><small>${rota(b) ? 'Rota' : `${(b.mojada ?? 0) > 0.03 ? ico('sed', 12) : ''}${limpio(lleva)} kg`}</small>${t.vida ? `<i style="--va:${(1 - b.uso).toFixed(2)}" class="${b.uso >= LLEVAR.gasto.avisa ? 'poco' : ''}"></i>` : ''}</button><div class="partes">${columnas(b).map((l) => `<div class="columna">${l.map(una).join('')}</div>`).join('')}</div></div>`;
  }
  private deCosa(j: Juego, p: Pila, de: De): string {
    const m = material(p.que), c = casillas(p.que, this.dedo?.va && igual(this.dedo.de, de) ? this.dedo.gira : this.gira(de)), peso = p.bolsa ? pesoDeBolsa(p.bolsa) : m.peso, libre = !j.accion || j.accion.que === 'golpe', no = (si: boolean) => (si ? '' : 'disabled');
    const notas = [this.pendiente ? '<b>Girado así no entra ahí: llevalo a otro lado.</b>' : '', p.bolsa && !vacia(p.bolsa) ? 'Tiene cosas adentro.' : ''].filter(Boolean).join(' '), extra = `${this.obra !== null ? '<button data-hace="guardar" class="principal">Guardar</button>' : ''}${esBolsa(p.que) ? '<button data-hace="ponerse" class="principal">Ponerse</button>' : ''}${m.alimento ? `<button data-hace="comer" ${no(libre)}>Comer</button>` : ''}`;
    return `<h4>${ico(m.icono, 34)}<span>${m.nombre}</span></h4><p>${m.detalle}${notas ? ` ${notas}` : ''}</p><dl><dt>Peso</dt><dd>${kilos(peso)}</dd><dt>Peso del montón</dt><dd>${kilos(peso * p.n)}</dd><dt>Ocupa</dt><dd>${this.parteDe(de)?.ata ? 'va atado' : c.celdas.length === 1 ? '1 casilla' : `${c.celdas.length} casillas`}</dd><dt>Montón</dt><dd>${m.solo ? 'no se apila' : `${p.n} de ${montonDe(p.que)}`}</dd></dl>
      ${extra ? `<div class="botones">${extra}</div>` : ''}<div class="botones tres"><button data-hace="dividir" ${no(p.n > 1)}>Dividir</button><button data-hace="soltar">Soltar</button><button data-hace="girar">Girar</button></div>`;
  }
  private deBolsa(j: Juego, b: Bolsa): string {
    const t = tipoBolsa(b.clave), m = t.fijo ? null : material(b.clave), agua = pesoDelAgua(b), lleva = pesoDeBolsa(b) - pesoVacia(b.clave) - agua, r = t.remienda;
    return `<h4>${ico(t.fijo ? 'pantalon' : b.clave, 30)}<span>${t.nombre}</span></h4><p>${m ? m.detalle : 'Con cuatro bolsillos, para lo chico.'}</p><dl><dt>Peso sin nada</dt><dd>${kilos(pesoVacia(b.clave))}</dd><dt>Lleva</dt><dd>${lleva ? kilos(lleva) : 'nada'}</dd>${t.vida ? `<dt>Estado</dt><dd>${Math.round((1 - b.uso) * 100)} %</dd>` : ''}<dt>Humedad</dt><dd class="${(b.mojada ?? 0) > 0.4 ? 'mojado' : ''}">${agua > 0.02 ? `+${kilos(agua)}` : 'seca'}</dd></dl>${rota(b) ? '<p><b>Está rota: no guarda nada hasta que la remiendes.</b></p>' : ''}
      <div class="botones">${r && b.uso > 0.02 ? `<button data-hace="remendar" class="ancho" ${alcanza(j.inv, r.costo) && !j.accion ? '' : 'disabled'}>Remendar ${Object.entries(r.costo).map(([q, n]) => `${ico(material(q).icono, 18)}${n}`).join('')}</button>` : ''}${t.fijo ? '' : '<button data-hace="sacarse">Sacarse</button><button data-hace="soltar">Soltar</button>'}<button data-hace="ordenar" class="ancho">Ordenar todo</button></div>`;
  }
}
const ORDEN = ['piernas', 'hombro', 'espalda'], CORTO = { adentro: 'Adentro', frente: 'Adelante', izquierda: 'Lado', derecha: 'Lado', ata: 'Atado' };
const humedad = (x: number) => (x < 0.03 ? 'todo seco' : x < 0.4 ? 'algo húmedo' : x < 0.8 ? 'mojado' : 'empapado');
/** Las partes de una bolsa como se dibujan: el costado izquierdo, el medio y el derecho. Los bolsillos del pantalón, de a dos. */
interface Seccion { t: Parte; i: number }
function columnas(b: Bolsa): Seccion[][] { const t = tipoBolsa(b.clave), l = t.partes.map((q, i) => ({ t: q, i })); return (t.fijo ? [l.filter((x) => x.i % 2 === 0), l.filter((x) => x.i % 2 === 1)] : [l.filter((x) => x.t.va === 'izquierda'), l.filter((x) => !x.t.va || x.t.va === 'adentro' || x.t.va === 'frente'), l.filter((x) => x.t.va === 'derecha')]).filter((x) => x.length); }
