import { esBolsa, LLEVAR, material, tipoBolsa, VIDA } from '../sim/cosas';
import { type A, alcanza, type Bolsa, casillas, type De, mover, type Pila, pilaEn, pesoDe, pesoDeBolsa, pesoVacia, type Puesto, rota, topeEnBarra, topeEnParte } from '../sim/inventario';
import type { Juego, Orden } from '../sim/juego';
import type { Acomodo } from './acomodo';
import { cosaEnCasillas, ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!, entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const coma = (n: number, d: number) => n.toFixed(d).replace('.', ','), limpio = (n: number) => coma(n, 1).replace(',0', '');
/** Un peso, dicho corto: en gramos si es muy poco. */
export const kilos = (n: number): string => (n < 0.0995 ? `${Math.max(1, Math.round(n * 1000))} g` : `${coma(n, n < 9.95 ? 2 : 1)} kg`);
const FORMAS = { cilindro: 'Redonda y larga', elipsoide: 'Redondeada', caja: 'Cuadrada' }, igual = (a: De | null, b: De | null) => JSON.stringify(a) === JSON.stringify(b);
/** Dónde caería lo que se arrastra. */
type Destino = { a: A; caja?: HTMLElement; mal: boolean; ancho?: number; alto?: number } | 'suelo' | 'guardar' | null;

/**
 * Lo que lleva encima, a la vista: la hoja con las cuadrículas de los bolsillos, la bolsa y la mochila, y los datos de lo que se elige. También lleva el dedo, en la hoja y en la barra: tocar elige, y arrastrar mueve, cambia, junta o deja en el suelo.
 * El juego sigue andando mientras está abierta. Solo lee la partida: cada cambio sale como una orden.
 */
export class Llevo {
  /** Lo elegido en la hoja: algo, o una de las bolsas. */ private elegido: De | null = null; private bolsa: number | null = null; /** Cuántas se mueven o se dejan; sin nada, todas. */ private n: number | null = null;
  /** A dónde se mandó lo elegido, para seguir teniéndolo elegido cuando llegue. */ private va: { a: A; tick: number } | null = null;
  private dedo: { id: number; de: De; e: HTMLElement; x: number; y: number; va: boolean; /** Desde dónde se agarró, en casillas. */ gx: number; gy: number } | null = null; private puesto: Record<string, string> = {};
  /** Lo construido que está abierto, para guardar ahí. */ obra: number | null = null; /** Tocar la barra con la hoja cerrada. */ alTocar: (i: number) => void = () => {}; alCerrar: () => void = () => {}; /** Algo cambió: hay que volver a dibujar ya. */ yaMismo: () => void = () => {};
  constructor(private juego: () => Juego, private acomodo: Acomodo) {
    $('lugares').innerHTML = Array.from({ length: LLEVAR.barra.lugares }, (_, i) => `<button data-i="${i}" aria-label="Lugar ${i + 1}"></button>`).join('');
    for (const id of ['lugares', 'llevo']) {
      const c = $(id); c.addEventListener('pointerdown', (e) => this.apoya(c, e)); c.addEventListener('pointermove', (e) => this.arrastra(e)); for (const t of ['pointerup', 'pointercancel'] as const) c.addEventListener(t, (e) => this.suelta(e, t === 'pointerup'));
    }
    $('llevo').addEventListener('click', (e) => this.boton(e.target as HTMLElement));
    // Con el dedo adentro de la hoja no se corre la página ni se agranda.
    $('llevo').addEventListener('touchstart', (e) => { if ((e.target as HTMLElement).closest('.casillas')) e.preventDefault(); }, { passive: false });
    $('lugares').addEventListener('wheel', (e) => { e.preventDefault(); this.rueda(Math.sign(e.deltaY)); }, { passive: false });
    addEventListener('keydown', (e) => { if (this.abierta && !e.repeat && e.key === 'r') this.hacer('girar'); });
  }
  get abierta(): boolean { return !$('llevo').hidden; }
  abrir(si: boolean) { if (si === this.abierta) return; $('llevo').hidden = !si; $('inventario').classList.toggle('si', si); this.elegido = this.bolsa = this.n = null; this.va = null; this.soltarDedo(); if (!si) this.obra = null; this.yaMismo(); }
  /** La mano pasa a lo que sigue en la barra, salteando los lugares vacíos. */
  rueda(d: number) { if (!d) return; const j = this.juego(), n = LLEVAR.barra.lugares, desde = j.mano ?? (d > 0 ? -1 : n); for (let k = 1; k <= n; k++) { const i = (desde + d * k + n * 2) % n; if (!j.inv.barra[i]) continue; if (i !== j.mano) this.manda({ tipo: 'elegir', lugar: i }); return; } }
  private manda(o: Orden) { this.juego().ordenar(o); this.yaMismo(); }

  // ---- El dedo.
  private de(e: HTMLElement): De { const { i, bolsa, parte, id } = e.dataset; return i !== undefined ? Number(i) : { bolsa: Number(bolsa), parte: Number(parte), id: Number(id) }; }
  private apoya(c: HTMLElement, e: PointerEvent) {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-i], .pila'); if (this.dedo) return;
    if (!b) { const k = t.closest<HTMLElement>('.casillas'); if (k) { e.preventDefault(); this.casilla(k, e.clientX, e.clientY); } return; }
    e.preventDefault(); c.setPointerCapture(e.pointerId); const r = b.getBoundingClientRect(), lado = this.lado(); this.dedo = { id: e.pointerId, de: this.de(b), e: b, x: e.clientX, y: e.clientY, va: false, gx: (e.clientX - r.left) / lado, gy: (e.clientY - r.top) / lado };
  }
  /** Lo que mide una casilla en la pantalla. */
  private lado(): number { const c = document.querySelector<HTMLElement>('#llevo .casillas'); return c?.offsetWidth ? c.getBoundingClientRect().width / Number(c.dataset.ancho) : 27; }
  private arrastra(e: PointerEvent) {
    const d = this.dedo; if (d?.id !== e.pointerId) return; const x = e.clientX - d.x, y = e.clientY - d.y, j = this.juego(), p = pilaEn(j.inv, d.de); if (!d.va) {
      if (!p || Math.hypot(x, y) < (typeof d.de === 'number' ? 14 : 8)) return; d.va = true; if (!igual(this.elegido, d.de)) this.n = null; if (this.abierta) { this.elegido = d.de; this.bolsa = null; } d.e.classList.add('va'); const c = casillas(p.que, (p as Puesto).gira), l = this.lado(); if (typeof d.de === 'number') { d.gx = c.ancho / 2; d.gy = c.alto / 2; }
      const f = $('arrastrado'), n = Math.min(this.n ?? p.n, p.n), k = this.abierta ? 1 : this.acomodo.escala('mochila'), barra = !this.abierta || c.ancho > 12 || c.alto > 12, w = barra ? d.e.offsetWidth * (typeof d.de === 'number' ? this.acomodo.escala('mochila') : 1) : c.ancho * l, h = barra ? d.e.offsetHeight * (typeof d.de === 'number' ? this.acomodo.escala('mochila') : 1) : c.alto * l; void k;
      f.style.width = `${w}px`; f.style.height = `${h}px`; f.innerHTML = `${barra ? ico(material(p.que).icono, 30) : cosaEnCasillas(p.que, !!(p as Puesto).gira)}${n > 1 ? `<b>${n}</b>` : ''}`; f.hidden = false; if (barra) { d.gx = w / 2 / l; d.gy = h / 2 / l; }
    }
    if (!p) return this.soltarDedo(); const l = this.lado(); $('arrastrado').style.transform = `translate(${(e.clientX - d.gx * l).toFixed(1)}px, ${(e.clientY - d.gy * l).toFixed(1)}px)`; const q = this.destino(e.clientX, e.clientY, d.de, p, d); this.marcar(q); $('arrastrado').classList.toggle('mal', !!q && typeof q === 'object' && q.mal); $('arrastrado').classList.toggle('suelo', q === 'suelo');
  }
  /** Muestra dónde va a caer. */
  private marcar(q: Destino) {
    for (const x of document.querySelectorAll('#llevo .huella')) x.remove(); for (const x of $('lugares').children) x.classList.remove('aca'); if (!q || typeof q !== 'object') return; if (typeof q.a === 'number') { $('lugares').children[q.a].classList.add('aca'); return; }
    const h = document.createElement('i'); h.className = `huella${q.mal ? ' mal' : ''}`; h.style.cssText = `--x:${q.a.x};--y:${q.a.y};--w:${q.ancho};--h:${q.alto}`; q.caja!.append(h);
  }
  /** Dónde cae si se suelta ahí. Si como está no entra y girado sí, va girado: antes de soltar se ve. */
  private destino(x: number, y: number, de: De, p: Pila, d: { gx: number; gy: number } | null): Destino {
    const j = this.juego(), aca = document.elementFromPoint(x, y), l = this.lado(), n = this.n ?? undefined, prueba = (a: A) => mover(structuredClone(j.inv), de, a, n), caja = aca?.closest<HTMLElement>('.casillas');
    if (caja) {
      const r = caja.getBoundingClientRect(), W = Number(caja.dataset.ancho), H = Number(caja.dataset.alto), base = !!(p as Puesto).gira; let peor: Destino = null;
      for (const gira of [base, !base]) { const c = casillas(p.que, gira), gx = d && gira === base && c.ancho <= 12 ? d.gx : c.ancho / 2, gy = d && gira === base && c.alto <= 12 ? d.gy : c.alto / 2, a = { bolsa: Number(caja.dataset.bolsa), parte: Number(caja.dataset.parte), x: entre(Math.round((x - r.left) / l - gx), 0, Math.max(0, W - c.ancho)), y: entre(Math.round((y - r.top) / l - gy), 0, Math.max(0, H - c.alto)), ...(gira ? { gira } : {}) }, no = prueba(a), q = { a, caja, mal: !!no, ancho: Math.min(c.ancho, W), alto: Math.min(c.alto, H) }; if (!no) return q; peor ??= q; }
      return peor;
    }
    const m = $('lugares').getBoundingClientRect(); if (y > m.top - 20 && y < m.bottom + 24 && x > m.left - 30 && x < m.right + 30) { let mejor = 0, cerca = 1e9; [...$('lugares').children].forEach((c, i) => { const q = c.getBoundingClientRect(), k = Math.abs(q.left + q.width / 2 - x); if (k < cerca) { cerca = k; mejor = i; } }); if (mejor === de) return null; return { a: mejor, mal: !!prueba(mejor) }; }
    return aca?.closest('#guardado') ? 'guardar' : aca?.closest('#llevo, #inventario, #armar') ? null : 'suelo';
  }
  private soltarDedo() { this.dedo?.e.classList.remove('va'); this.dedo = null; $('arrastrado').hidden = true; this.marcar(null); }
  private suelta(e: PointerEvent, bien: boolean) {
    const d = this.dedo; if (d?.id !== e.pointerId) return; const p = pilaEn(this.juego().inv, d.de), q = d.va && p && bien ? this.destino(e.clientX, e.clientY, d.de, p, d) : null; this.soltarDedo(); if (!bien) return;
    if (!d.va) return this.tocar(d.de, !!p); if (q === 'suelo') return this.manda({ tipo: 'dejar', lugar: d.de, ...this.cuantas() }); if (q === 'guardar') { if (this.obra !== null) this.manda({ tipo: 'guardar', obra: this.obra, lugar: d.de }); return; } if (q) this.llevar(d.de, q.a); else this.yaMismo();
  }
  private cuantas(): { n?: number } { return this.n === null ? {} : { n: this.n }; }
  private llevar(de: De, a: A) { this.va = this.abierta ? { a, tick: this.juego().tick } : null; const n = this.cuantas(); this.n = null; this.manda({ tipo: 'cambiar', de, a, ...n }); }
  /** Un toque sin arrastrar. */
  private tocar(de: De, hay: boolean) {
    if (!this.abierta) { if (typeof de === 'number') this.alTocar(de); return; }
    if (!hay) { if (this.elegido !== null && typeof de === 'number') this.llevar(this.elegido, de); return; } this.bolsa = null; this.n = null; this.elegido = igual(this.elegido, de) ? null : de; this.yaMismo();
  }
  /** Un toque en una casilla vacía: lo elegido va ahí. */
  private casilla(c: HTMLElement, x: number, y: number) { const p = this.elegido === null ? null : pilaEn(this.juego().inv, this.elegido); if (!p) return; const l = this.lado(), q = this.destino(x, y, this.elegido!, p, { gx: 0.5, gy: 0.5 }) as Exclude<Destino, string>; void c; void l; if (q) this.llevar(this.elegido!, q.a); }

  // ---- Los botones de la hoja.
  private boton(t: HTMLElement) { if (t.closest('.cerrar')) return this.alCerrar(); const b = t.closest<HTMLElement>('[data-hace]'); if (b) return this.hacer(b.dataset.hace!); const g = t.closest<HTMLElement>('[data-lleva]'); if (g) { this.elegido = this.n = null; const id = Number(g.dataset.lleva); this.bolsa = this.bolsa === id ? null : id; this.yaMismo(); } }
  private hacer(que: string) {
    const j = this.juego(), de = this.elegido; if (que === 'ordenar') { this.elegido = this.n = null; return this.manda({ tipo: 'ordenar' }); } if (this.bolsa !== null) { if (que === 'sacarse') { this.manda({ tipo: 'sacarse', bolsa: this.bolsa }); this.bolsa = null; } else if (que === 'remendar') this.manda({ tipo: 'remendar', bolsa: this.bolsa }); return; }
    const p = de === null ? null : pilaEn(j.inv, de); if (!p || de === null) return;
    if (que === 'menos' || que === 'mas') { const n = entre((this.n ?? p.n) + (que === 'mas' ? 1 : -1), 1, p.n); this.n = n === p.n ? null : n; return this.yaMismo(); } if (que === 'mitad') { this.n = this.n === null ? Math.max(1, Math.floor(p.n / 2)) : null; return this.yaMismo(); }
    if (que === 'girar') return this.manda({ tipo: 'rotar', lugar: de }); if (que === 'dejar') { this.manda({ tipo: 'dejar', lugar: de, ...this.cuantas() }); this.n = null; return; } if (que === 'comer') return this.manda({ tipo: 'comer', lugar: de }); if (que === 'ponerse') { this.elegido = null; return this.manda({ tipo: 'ponerse', lugar: de }); }
    if (que === 'guardar' && this.obra !== null) return this.manda({ tipo: 'guardar', obra: this.obra, lugar: de }); if (que === 'mano') { if (typeof de === 'number') return this.manda({ tipo: 'elegir', lugar: j.mano === de ? null : de }); const i = j.inv.barra.indexOf(null); if (i >= 0) { this.llevar(de, i); j.ordenar({ tipo: 'elegir', lugar: i }); } }
  }

  // ---- Lo que se ve.
  private poner(e: HTMLElement, clave: string, html: string) { if (this.puesto[clave] === html) return; this.puesto[clave] = e.innerHTML = html; }
  /** Cada vez que algo pudo cambiar. */
  dibujar() {
    const j = this.juego(), inv = j.inv, peso = pesoDe(inv), m = $('lugares'), pesada = peso > VIDA.peso.libre;
    inv.barra.forEach((p, i) => { const b = m.children[i] as HTMLElement, html = p ? `${ico(material(p.que).icono, 30)}${p.n > 1 ? `<b>${p.n}</b>` : ''}` : ''; if (b.dataset.hay !== html) { b.dataset.hay = html; b.innerHTML = html; } b.classList.toggle('si', j.mano === i); b.classList.toggle('elegido', this.abierta && this.elegido === i); });
    m.classList.toggle('pesada', pesada); const boton = $('inventario'); boton.classList.toggle('pesada', pesada); const cuanto = `${ico('mochila', 30)}<b>${Math.round(peso)} kg</b>`; this.poner(boton, 'boton', cuanto); if (!this.abierta) return;
    if (this.va && j.tick > this.va.tick) { const a = this.va.a; this.va = null; if (typeof a === 'number') this.elegido = inv.barra[a] ? a : null; else { const p = inv.puestas.find((b) => b.id === a.bolsa)?.partes[a.parte].find((q) => { const c = casillas(q.que, q.gira); return a.x >= q.x && a.x < q.x + c.ancho && a.y >= q.y && a.y < q.y + c.alto; }); if (p) this.elegido = { bolsa: a.bolsa, parte: a.parte, id: p.id }; } }
    if (this.elegido !== null && !pilaEn(inv, this.elegido)) this.elegido = this.n = null; if (this.bolsa !== null && !inv.puestas.some((b) => b.id === this.bolsa)) this.bolsa = null; const p = this.elegido === null ? null : pilaEn(inv, this.elegido); if (p && this.n !== null && this.n >= p.n) this.n = null;
    const h = $('llevo'); if (!h.children.length) { h.innerHTML = `<h3><span>Lo que llevás</span> <small></small></h3><button class="cerrar" aria-label="Cerrar">${ico('mal', 18)}</button><div class="cuerpo"><div class="bolsas"></div><div class="datos"></div></div>`; }
    this.poner(h.querySelector('h3 small')!, 'peso', `<span class="${pesada ? 'mucho' : ''}">${coma(peso, 1)} kg de ${LLEVAR.pesoMaximo}</span>${pesada ? ` · te frena` : ''}`);
    if (!this.dedo?.va) this.poner(h.querySelector('.bolsas')!, 'bolsas', [...inv.puestas].sort((a, b) => ORDEN.indexOf(tipoBolsa(a.clave).lugar) - ORDEN.indexOf(tipoBolsa(b.clave).lugar)).map((b) => this.cuadros(b)).join('') + (['hombro', 'espalda'] as const).filter((l) => !inv.puestas.some((b) => tipoBolsa(b.clave).lugar === l)).map((l) => `<div class="falta">${ico(l === 'hombro' ? 'bolsa' : 'mochila', 34)}<small>${l === 'hombro' ? 'Nada en el hombro' : 'Nada en la espalda'}</small></div>`).join(''));
    this.poner(h.querySelector('.datos')!, 'datos', this.bolsa !== null ? this.deBolsa(j, inv.puestas.find((b) => b.id === this.bolsa)!) : p ? this.deCosa(j, p, this.elegido!) : `<p>Tocá algo para ver sus medidas.</p><p>Arrastralo para moverlo, o afuera de la hoja para dejarlo en el suelo.</p><p>La barra es lo que llevás en las manos: ahí va lo grande.</p><div class="botones"><button data-hace="ordenar">Ordenar todo</button></div>`);
  }
  private cuadros(b: Bolsa): string {
    const t = tipoBolsa(b.clave), carga = pesoDeBolsa(b) - pesoVacia(b.clave), tope = t.partes.reduce((s, x) => s + x.kilos, 0);
    return `<div class="bolsa ${rota(b) ? 'rota' : ''}" data-clave="${b.clave}"><button data-lleva="${b.id}" class="${this.bolsa === b.id ? 'si' : ''}"><b>${t.nombre}</b><small>${rota(b) ? 'Rota' : `${limpio(carga)} de ${limpio(tope)} kg`}</small>${t.vida ? `<i style="--va:${(1 - b.uso).toFixed(2)}" class="${b.uso >= LLEVAR.gasto.avisa ? 'poco' : ''}"></i>` : ''}</button><div class="partes">${t.partes.map((q, i) => `<div class="casillas" data-bolsa="${b.id}" data-parte="${i}" data-ancho="${q.ancho}" data-alto="${q.alto}" aria-label="${q.nombre}" style="--w:${q.ancho};--h:${q.alto}">${b.partes[i].map((p) => { const c = casillas(p.que, p.gira); return `<div class="pila ${igual(this.elegido, { bolsa: b.id, parte: i, id: p.id }) ? 'elegido' : ''}" data-bolsa="${b.id}" data-parte="${i}" data-id="${p.id}" data-que="${p.que}" style="--x:${p.x};--y:${p.y};--w:${c.ancho};--h:${c.alto}">${cosaEnCasillas(p.que, !!p.gira)}${p.n > 1 ? `<b>${p.n}</b>` : ''}</div>`; }).join('')}</div>`).join('')}</div></div>`;
  }
  private deCosa(j: Juego, p: Pila, de: De): string {
    const m = material(p.que), c = casillas(p.que), n = this.n ?? p.n, t = typeof de === 'number' ? null : tipoBolsa(j.inv.puestas.find((b) => b.id === de.bolsa)!.clave).partes[de.parte], tope = t ? topeEnParte(t, p.que) : topeEnBarra(p.que), peso = p.bolsa ? pesoDeBolsa(p.bolsa) : m.peso, entra = c.ancho <= 12 && c.alto <= 12;
    const notas = [m.blando ? 'Se amolda a donde la metas.' : '', m.fragil ? 'Se aplasta si va con algo duro.' : '', !entra ? 'Muy larga: solo en la barra.' : '', p.bolsa ? (pesoDeBolsa(p.bolsa) > pesoVacia(p.que) + 1e-6 ? 'Tiene cosas adentro.' : '') : ''].filter(Boolean).join(' ');
    return `<h4>${ico(m.icono, 30)}<span>${m.nombre}</span></h4><dl><dt>Largo</dt><dd>${limpio(m.largo)} cm</dd><dt>Ancho</dt><dd>${limpio(m.ancho)} cm</dd><dt>Alto</dt><dd>${limpio(m.alto)} cm</dd><dt>Ocupa</dt><dd>${coma(m.litros, m.litros < 0.1 ? 2 : 1)} l</dd><dt>Pesa</dt><dd>${kilos(peso)}</dd>${p.n > 1 ? `<dt>Las ${p.n}</dt><dd>${kilos(peso * p.n)}</dd>` : '<dt></dt><dd></dd>'}<dt>Casillas</dt><dd>${c.ancho} × ${c.alto}</dd><dt>Entran</dt><dd>${tope} acá</dd></dl><small>${FORMAS[m.forma]}${c.ancho !== c.alto && entra ? ', se gira' : ''}. ${notas}</small>
      ${p.n > 1 ? `<div class="cuantas"><button data-hace="menos" aria-label="Menos">−</button><button data-hace="mitad">${this.n === null ? `Todas: ${p.n}` : `${n} de ${p.n}`}</button><button data-hace="mas" aria-label="Más">+</button></div>` : ''}<div class="botones">${this.obra !== null ? '<button data-hace="guardar" class="principal">Guardar</button>' : ''}${esBolsa(p.que) ? '<button data-hace="ponerse" class="principal">Ponerse</button>' : ''}${m.alimento ? '<button data-hace="comer">Comer</button>' : ''}${t && c.ancho !== c.alto ? '<button data-hace="girar">Girar</button>' : ''}<button data-hace="mano" class="${j.mano === de ? 'si' : ''}">En la mano</button><button data-hace="dejar">Dejar</button></div>`;
  }
  private deBolsa(j: Juego, b: Bolsa): string {
    const t = tipoBolsa(b.clave), m = t.fijo ? null : material(b.clave), carga = pesoDeBolsa(b) - pesoVacia(b.clave), tope = t.partes.reduce((s, x) => s + x.kilos, 0), litros = t.partes.reduce((s, x) => s + (x.ancho * x.alto * LLEVAR.casilla ** 2 * x.fondo) / 1000, 0), r = t.remienda;
    return `<h4>${ico(t.fijo ? 'pantalon' : b.clave, 30)}<span>${t.nombre}</span></h4><dl>${m ? `<dt>Largo</dt><dd>${limpio(m.largo)} cm</dd><dt>Ancho</dt><dd>${limpio(m.ancho)} cm</dd><dt>Alto</dt><dd>${limpio(m.alto)} cm</dd>` : `<dt>Bolsillos</dt><dd>${t.partes.length}</dd>`}<dt>Vacía</dt><dd>${kilos(pesoVacia(b.clave))}</dd><dt>Aguanta</dt><dd>${limpio(tope)} kg</dd><dt>Lleva</dt><dd>${kilos(carga)}</dd><dt>Adentro</dt><dd>${limpio(litros)} l</dd>${t.vida ? `<dt>Estado</dt><dd>${Math.round((1 - b.uso) * 100)} %</dd>` : ''}</dl><small>${rota(b) ? 'Está rota: no guarda nada hasta que la remiendes.' : t.vida ? 'Se gasta al andar, y más si va llena.' : 'Entra lo chico: ramitas cortas, fibras y bayas.'}</small>
      <div class="botones">${r && b.uso > 0.02 ? `<button data-hace="remendar" class="ancho" ${alcanza(j.inv, r.costo) && !j.accion ? '' : 'disabled'}>Remendar ${Object.entries(r.costo).map(([q, n]) => `${ico(material(q).icono, 18)}${n}`).join('')}</button>` : ''}${t.fijo ? '' : '<button data-hace="sacarse">Sacarse</button>'}<button data-hace="ordenar">Ordenar todo</button></div>`;
  }
}
const ORDEN = ['piernas', 'hombro', 'espalda'];
