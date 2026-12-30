import type { Acomodo } from './acomodo';
import { type Cantidades, construccion, CONSTRUCCIONES, cosaPedida, costoDe, esBolsa, LLEVAR, material, MATERIALES, receta, RECETAS, VIDA } from '../sim/cosas';
import { alcanza, cuantos } from '../sim/inventario';
import datosControles from '../datos/controles.json';
import type { Causa, Juego, Orden } from '../sim/juego';
import { type Obra, type Orientacion, ORIENTACIONES, terminada } from '../sim/obras';
import { diaDe, horaDe, TICKS, TICKS_DIA } from '../sim/reloj';
import { alientoMaximo, porVenir } from '../sim/cuerpo';
import type { Camara } from './camara';
import { ico } from './iconos';
import { Llevo } from './llevo';

const $ = (id: string) => document.getElementById(id)!;
/** Los seis círculos, en orden: qué miden, su dibujo y su color. Se vacían a medida que falta algo; el del veneno, al revés, se llena. El de la temperatura está partido: desde arriba, el frío crece hacia la izquierda y el calor hacia la derecha. */
const CIRCULOS = [['salud', 'vida', '#e5544b', 'Salud'], ['comida', 'hambre', '#e79a34', 'Hambre'], ['agua', 'sed', '#3f97ea', 'Sed'], ['calor', 'frio', '#8fdcf7', 'Temperatura'], ['energia', 'rayo', '#b79bea', 'Cansancio'], ['veneno', 'veneno', '#9ccc3c', 'Envenenamiento']] as const;
const DER = 'M18 5A13 13 0 0 1 18 31', IZQ = 'M18 5A13 13 0 0 0 18 31', TEMPERATURA = `<path class="fondo helado" d="${IZQ}"/><path class="fondo caliente" d="${DER}"/><path class="va helado" d="${IZQ}"/><path class="va caliente" d="${DER}"/><path class="corte" d="M18 2.600V7.400M18 28.600V33.400"/>`;
const CAUSAS: Record<Causa, string> = { comida: 'el hambre', agua: 'la sed', calor: 'el frío', energia: 'el cansancio', veneno: 'el agua sucia', acalorado: 'el calor' };
/** De qué murió, dicho en el cartel. */ const MOTIVO: Record<Causa, string> = { comida: 'de hambre', agua: 'de sed', calor: 'de frío', energia: 'de cansancio', veneno: 'por tomar agua sucia', acalorado: 'por un golpe de calor' };
const CERO: Record<Causa, string> = { comida: 'Te quedaste sin comer', agua: 'Te quedaste sin tomar agua', calor: 'Te congelaste', energia: 'No dabas más de cansancio', veneno: 'El agua sucia te envenenó', acalorado: 'Te dio un golpe de calor' };
/** Lo que se avisa con palabras, porque es respuesta a algo que se pidió. */
const NOTAS: Record<string, string> = { 'mochila llena': 'No te entra nada más', 'muy pesado': 'No podés con tanto peso', 'no entra': 'Ahí no entra', ocupado: 'Ahí ya hay otra cosa', 'pila llena': 'No entran más en ese lugar', 'bolsa rota': 'Está rota: hay que remendarla', 'vaciala antes': 'Vaciala antes de guardarla', 'mucho peso ahí': 'Es mucho peso para ahí', 'en la mano no hace falta': 'En la barra no hace falta girarlo', 'girado no entra': 'Girado no entra', 'sacala antes': 'Sacátela antes', 'no se divide': 'Hay uno solo: no se puede dividir', 'sin lugar para dividir': 'No hay lugar para la otra mitad', 'se gastada': 'Una bolsa está muy gastada: remendala', 'se rota': 'Se rompió la bolsa y se cayó lo que tenía', 'acopio lleno': 'No entra más acá', 'faltan materiales': 'Faltan materiales', 'sin sueño': 'Todavía no tenés sueño', 'sin hambre': 'No tenés hambre', 'sin sed': 'No tenés sed', 'sin hacha': 'Necesitás un hacha', 'sin leña': 'No tenés ramas para quemar', 'fuego lleno': 'No entra más leña', 'sin camino': 'No hay por dónde llegar', 'en el agua': 'En el agua no se puede', 'sin lugar': 'Acá no hay lugar', 'hondo para saltar': 'Con tanta agua no se puede saltar', 'hondo para agacharse': 'Con tanta agua no se puede agachar', 'muy alto': 'Es demasiado alto', 'primero bajate': 'Primero bajá de ahí', 'despierta comida': 'Te despertó el hambre', 'despierta agua': 'Te despertó la sed', 'despierta calor': 'Te despertó el frío' };
const momento = (tick: number) => { const h = horaDe(tick); return `Día ${diaDe(tick) + 1}, ${h < 6 ? 'de madrugada' : h < 12.5 ? 'a la mañana' : h < 19.5 ? 'a la tarde' : 'a la noche'}`; };
const uno = (n: number, s: string, p = `${s}s`) => `${n} ${n === 1 ? s : p}`;

/** Lo de sobrevivir en la pantalla: los círculos del cuerpo y del veneno, la barra, el botón de la mano, fabricar, construir, guardar, dormir y morir. Solo lee la partida; todo lo que se toca sale como una orden. */
export class Hud {
  /** Lo que se está por construir, si se está eligiendo dónde. */ planta: { clave: string; orientacion: Orientacion } | null = null; /** Avisa que se quiere otra partida. */ otraPartida: () => void = () => {}; /** Avisa que se quiere ir al menú principal. */ alMenu: () => void = () => {}; avisar: (texto: string) => void = () => {};
  private puesto: Record<string, string> = {}; private espera = 0; private chip = { lugar: -1, hasta: 0 }; private abierto: number | null = null; private aprieta = false; private nota: unknown = null; private motivo: string | null = null;
  /** La barra y la hoja de lo que lleva. */ readonly llevo: Llevo;
  constructor(private juego: () => Juego, private cam: Camara, acomodo: Acomodo) {
    const L = (this.llevo = new Llevo(juego, acomodo)); L.alTocar = (i) => this.tocar(i); L.alCerrar = () => this.panel(null); L.yaMismo = () => { this.espera = 0; };
    $('cuerpo').innerHTML = CIRCULOS.map(([k, i, color, nombre]) => `<div class="medidor" data-k="${k}" style="--color:${color}" aria-label="${nombre}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16"/>${k === 'calor' ? TEMPERATURA : `<path class="fondo" d="M18 5A13 13 0 0 1 18 31A13 13 0 0 1 18 5"/>${k === 'veneno' ? '<path class="viene" d="M18 5A13 13 0 0 1 18 31A13 13 0 0 1 18 5"/>' : ''}<path class="va" d="M18 5A13 13 0 0 1 18 31A13 13 0 0 1 18 5"/>`}${k === 'energia' ? '<path class="aire" d="M18 1.500A16.500 16.500 0 0 1 18 34.500A16.500 16.500 0 0 1 18 1.500"/>' : ''}</svg>${ico(i, 14)}${k === 'calor' ? ico('sol', 14) : ''}</div>`).join('');
    for (const [id, i, t] of [['armar', 'martillo', 26], ['girar-obra', 'girar', 28], ['poner-obra', 'bien', 30], ['cancelar-obra', 'mal', 24]] as const) $(id).innerHTML = ico(i, t); $('sueno').innerHTML = `${ico('dormir', 34)}<span>Tocá para levantarte</span>`;
    const toca = (id: string, hacer: () => void) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); hacer(); });
    toca('mano', () => { this.aprieta = true; $('mano').classList.add('si'); this.usarMano(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('mano').addEventListener(t, () => { this.aprieta = false; $('mano').classList.remove('si'); });
    $('mano').addEventListener('pointerdown', (e) => $('mano').setPointerCapture(e.pointerId));
    toca('armar', () => { this.panel($('fabricar').hidden ? 'fabricar' : null); }); toca('inventario', () => this.verLlevo());
    $('lugar').addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-hace]'); if (!b) return; e.preventDefault(); this.juego().ordenar({ tipo: b.dataset.hace as 'comer', lugar: this.chip.lugar } as Orden); this.chip.hasta = b.dataset.hace === 'comer' ? performance.now() + 5000 : 0; this.espera = 0; });
    $('fabricar').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-hacer]'); if ((e.target as HTMLElement).closest('.cerrar')) return this.panel(null); if (!b) return; this.elegido(b.dataset.hacer!, b.dataset.que!); });
    $('guardado').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-saca]'); if ((e.target as HTMLElement).closest('.cerrar')) return this.panel(null); if (b && this.abierto !== null) { this.juego().ordenar({ tipo: 'sacar', obra: this.abierto, que: b.dataset.saca! }); this.espera = 0; } });
    toca('girar-obra', () => { const p = this.planta; if (p) p.orientacion = ORIENTACIONES[(ORIENTACIONES.indexOf(p.orientacion) + 1) % 4]; }); toca('cancelar-obra', () => { this.planta = null; this.espera = 0; });
    toca('poner-obra', () => { const p = this.planta; if (!p || this.motivo) return; this.juego().ordenar({ tipo: 'colocar', ...p }); this.planta = null; this.espera = 0; });
    toca('sueno', () => { this.juego().ordenar({ tipo: 'mano' }); }); $('muerte').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b?.id === 'reaparecer') { this.juego().ordenar({ tipo: 'reaparecer' }); $('muerte').hidden = true; this.espera = 0; } else if (b) this.alMenu(); });
    addEventListener('keydown', (e) => { if (e.repeat) return; const n = Number(e.key); if (n >= 1 && n <= LLEVAR.barra.lugares) this.tocar(n - 1); else if (e.key === 'i') this.verLlevo(); else if (e.key === 'e' && datosControles.botonDeLaMano) { this.aprieta = true; this.usarMano(true); } else if (e.key === 'c') this.panel($('fabricar').hidden ? 'fabricar' : null); }); addEventListener('keyup', (e) => { if (e.key === 'e') this.aprieta = false; });
    addEventListener('blur', () => { this.aprieta = false; });
  }
  private poner(id: string, html: string) { if (this.puesto[id] !== html) $(id).innerHTML = this.puesto[id] = html; }
  private tocar(i: number) {
    const j = this.juego(), p = j.inv.barra[i]; this.espera = 0; if (this.abierto !== null) { if (p) j.ordenar({ tipo: 'guardar', obra: this.abierto, lugar: i }); return; }
    if (!p) { j.ordenar({ tipo: 'elegir', lugar: null }); this.chip.hasta = 0; return; } const ya = j.mano === i; j.ordenar({ tipo: 'elegir', lugar: ya ? null : i }); this.chip = { lugar: i, hasta: ya ? 0 : performance.now() + 5000 };
  }
  /** Abre o cierra la hoja de lo que lleva. Desde el depósito, sirve para guardar lo de los bolsillos y las bolsas. */
  private verLlevo() { const obra = this.abierto; if (this.llevo.abierta) { const o = this.llevo.obra; this.panel(o === null ? null : 'guardado'); this.abierto = o; } else { this.panel('llevo'); this.llevo.obra = obra; } }
  panel(que: 'fabricar' | 'guardado' | 'llevo' | null) { $('fabricar').hidden = que !== 'fabricar'; $('guardado').hidden = que !== 'guardado'; this.llevo.abrir(que === 'llevo'); $('armar').classList.toggle('si', que === 'fabricar'); if (que !== 'guardado') this.abierto = null; if (que) { this.planta = null; this.chip.hasta = 0; } this.espera = 0; }
  get hayPanel(): boolean { return !$('fabricar').hidden || !$('guardado').hidden || this.llevo.abierta; }
  /** Abre lo construido apenas llegue. */ abrirObra(obra: number) { this.porAbrir = obra; } private porAbrir: number | null = null;
  private usarMano(primera: boolean) {
    const j = this.juego(), o = j.opcion(); if (!o || (j.accion && j.accion.que !== 'golpe')) return;
    if (o.que === 'abrir') { if (primera) { this.panel('guardado'); this.abierto = o.id!; } return; }
    if (primera || !['dormir', 'comer'].includes(o.que)) j.ordenar({ tipo: 'mano' }); this.espera = 0;
  }
  private elegido(hacer: string, que: string) {
    const j = this.juego(); if (hacer === 'receta') { j.ordenar({ tipo: 'fabricar', clave: que }); this.panel(null); }
    else if (hacer === 'obra') { this.panel(null); this.planta = { clave: que, orientacion: 'sur' }; } else if (hacer === 'dormir') { j.ordenar({ tipo: 'dormir' }); this.panel(null); } else if (hacer === 'desarmar') { j.ordenar({ tipo: 'desarmar', obra: Number(que) }); this.panel(null); }
    this.espera = 0;
  }
  /** Por qué no entra lo que se está por construir. Lo calcula quien dibuja la muestra, para no hacerlo dos veces. */
  ponerMotivo(m: string | null) { if (m === this.motivo) return; this.motivo = m; ($('poner-obra') as HTMLButtonElement).disabled = !!m; $('motivo').textContent = m ?? ''; $('motivo').hidden = !m; }

  /** En cada cuadro. Lo que cambia de a poco se mira cuatro veces por segundo. */
  actualizar(ms: number) {
    const j = this.juego(); if (this.porAbrir !== null && j.accion?.que !== 'ir') { const o = j.obra(this.porAbrir), id = this.porAbrir; this.porAbrir = null; if (o && terminada(o) && j.cerca(o)) { this.panel('guardado'); this.abierto = id; } }
    if (this.aprieta && !j.accion && !j.duerme) this.usarMano(false);
    if (j.nota && j.nota !== this.nota) { this.nota = j.nota; if (j.tick - j.nota.tick < TICKS) this.avisar(NOTAS[j.nota.que] ?? j.nota.que); }
    if ((this.espera -= ms) > 0) return; this.espera = 200;
    // En el de la temperatura cada mitad se llena con lo suyo, y en el medio va el dibujo del que gana; sin frío ni calor, el de lo que se siente en el aire. Alrededor del cansancio, una línea fina muestra el aire mientras le falta; en el del veneno, lo pálido es lo que todavía va a hacer efecto.
    const c = j.cuerpo, arco = (d: Element, clase: string, x: number, largo: number) => { const va = d.querySelector<SVGPathElement>(clase)!, n = `${(x * largo).toFixed(1)} 110`; if (va.getAttribute('stroke-dasharray') !== n) va.setAttribute('stroke-dasharray', n); };
    for (const d of $('cuerpo').children) { const k = (d as HTMLElement).dataset.k as 'salud', frio = 100 - c.calor, calor = k === 'calor' as string && (Math.max(frio, c.acalorado) < 3 ? j.pierdeCalor(j.persona.este, j.persona.sur) <= 0 : c.acalorado > frio), v = calor ? 100 - c.acalorado : c[k]; if (k !== 'calor' as string) arco(d, '.va', v, 0.8168); else { arco(d, '.va.helado', frio, 0.4084); arco(d, '.va.caliente', c.acalorado, 0.4084); d.classList.toggle('calor', calor); d.setAttribute('aria-label', calor ? 'Calor' : 'Frío'); } if (k === 'veneno' as string) arco(d, '.viene', Math.min(100, v + porVenir(c)), 0.8168); if (k === 'energia' as string) { arco(d, '.aire', c.aliento, 1.0367); d.classList.toggle('repone', c.aliento < alientoMaximo(c, j.carga) - 3); d.classList.toggle('jadea', c.jadea); } const malo = k === 'veneno' as string; d.classList.toggle('bajo', malo ? v > VIDA.veneno.desde - 10 : v < VIDA.aviso); d.classList.toggle('grave', malo ? v > VIDA.veneno.grave : v < VIDA.grave); if (k === 'calor' as string) d.classList.toggle('mojado', c.mojado > 0.15); }
    this.llevo.dibujar();
    const conMano = datosControles.botonDeLaMano, o = conMano ? j.opcion() : null, mano = $('mano'); const ocupado = !!j.accion && j.accion.que !== 'golpe'; mano.hidden = !conMano || !!this.planta || (!o && !ocupado && !this.aprieta); if (o) this.poner('mano', o.falta ? `${ico('martillo', 26)}<span class="falta">${ico(cosaPedida(o.falta).icono, 20)}</span>` : ico(o.icono, 36)); mano.classList.toggle('ocupada', ocupado);
    $('armar').classList.toggle('puede', RECETAS.some((r) => { const q = Object.keys(r.da)[0]; return !cuantos(j.inv, q) && !j.inv.puestas.some((b) => b.clave === q) && alcanza(j.inv, r.costo); }));
    const p = j.inv.barra[this.chip.lugar], chip = !!p && performance.now() < this.chip.hasta && !this.hayPanel && !this.planta; $('lugar').hidden = !chip; if (chip) { const x = material(p!.que); this.poner('lugar', `<span>${x.nombre}</span>${x.alimento ? '<button data-hace="comer">Comer</button>' : ''}${esBolsa(p!.que) ? '<button data-hace="ponerse">Ponerse</button>' : ''}<button data-hace="dejar">Soltar</button>`); }
    $('mochila').hidden = $('inventario').hidden = !!this.planta; $('colocar').hidden = !this.planta; if (!$('fabricar').hidden) this.fabricar(j); if (this.abierto !== null) this.guardado(j, j.obra(this.abierto));
    const b = j.bultos.find((x) => x.muerte), dx = b ? b.este - j.persona.este : 0, dy = b ? b.sur - j.persona.sur : 0, d = Math.hypot(dx, dy); $('bulto').hidden = !b || d < 3; if (b) { const cs = Math.cos(this.cam.giro), sn = Math.sin(this.cam.giro), px = dx * cs - dy * sn, py = (dx * sn + dy * cs) * 0.66; this.poner('bulto', `<svg viewBox="-12 -12 24 24" width="18" height="18" style="transform:rotate(${Math.round((Math.atan2(px, -py) * 180) / Math.PI)}deg)"><path d="M0-10 7 8 0 4-7 8Z" fill="currentColor"/></svg>${ico('otro', 18)}<span>${d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}</span>`); }
    const duerme = !!j.duerme && !j.duerme.despierto; $('sueno').hidden = !duerme || j.accion?.que === 'levantarse'; document.body.classList.toggle('durmiendo', duerme);
    // Primero cae al suelo; recién después sale el cartel.
    const muerto = !!j.muerto; if (muerto !== document.body.classList.contains('muerto')) { document.body.classList.toggle('muerto', muerto); if (muerto) { this.panel(null); this.planta = null; this.chip.hasta = 0; } } if (!muerto) $('muerte').hidden = true; else if (j.yace) { if (j.fin) { if ($('fin').hidden) this.final(j); } else if ($('muerte').hidden) this.despedida(j); }
  }
  private costo(j: Juego, c: Cantidades) { return `<span class="costo">${Object.entries(c).map(([q, n]) => { const t = cuantos(j.inv, q); return `<i class="${t >= n ? 'hay' : ''}" aria-label="${cosaPedida(q).nombre}">${ico(cosaPedida(q).icono, 18)}${Math.min(t, n)}/${n}</i>`; }).join('')}</span>`; }
  private fabricar(j: Juego) {
    const tarjeta = (hacer: string, x: { clave: string; nombre: string; icono: string; detalle: string }, costo: Cantidades, puede: boolean) => `<button data-hacer="${hacer}" data-que="${x.clave}" ${puede ? '' : 'disabled'}>${ico(x.icono, 34)}<span><b>${x.nombre}</b>${this.costo(j, costo)}<small>${x.detalle}</small></span></button>`;
    const cerca = j.obras.filter((o) => j.cerca(o)), extra = [`<button data-hacer="dormir" data-que="">${ico('descanso', 20)}Dormir en el suelo</button>`, ...cerca.slice(0, 2).map((o) => `<button data-hacer="desarmar" data-que="${o.id}">${ico('derribar', 20)}Desarmar: ${construccion(o.clave).nombre.toLowerCase()}</button>`)].join('');
    this.poner('fabricar', `<h3>Hacer</h3><button class="cerrar" aria-label="Cerrar">${ico('mal', 18)}</button><div class="tarjetas">${RECETAS.map((r) => tarjeta('receta', r, r.costo, alcanza(j.inv, r.costo))).join('')}${CONSTRUCCIONES.map((t) => { const c = costoDe(t); return tarjeta('obra', t, c, Object.keys(c).some((q) => cuantos(j.inv, q) > 0)); }).join('')}</div><div class="extra">${extra}</div>`);
  }
  private guardado(j: Juego, o: Obra | undefined) {
    if (!o || !terminada(o) || !j.cerca(o)) return this.panel(null); const cuantas = (q: string) => (o.guarda?.[q] ?? 0) + (o.bolsas?.filter((b) => b.clave === q).length ?? 0), l = MATERIALES.filter((m) => cuantas(m.clave)), n = l.reduce((s, m) => s + cuantas(m.clave), 0);
    this.poner('guardado', `<h3>Guardado <small>${n} de ${construccion(o.clave).capacidad}</small></h3><button class="cerrar" aria-label="Cerrar">${ico('mal', 18)}</button><div class="cosas">${l.map((m) => `<button data-saca="${m.clave}">${ico(m.icono, 30)}<b>${cuantas(m.clave)}</b></button>`).join('') || '<small>Está vacío</small>'}</div><small>Tocá acá para sacar, y en la barra para guardar. Lo de los bolsillos y las bolsas, desde el botón de la mochila</small>`);
  }
  private despedida(j: Juego) { const o = j.dondeReaparece, b = j.bultos.some((x) => x.muerte); this.poner('muerte', `<h1>Moriste ${MOTIVO[j.murio!.causa]}</h1><p>${o ? 'Vas a despertar en el refugio donde dormiste la última vez.' : 'Vas a despertar donde empezaste: todavía no dormiste en ningún refugio que siga en pie.'}${b ? ' Lo que llevabas quedó acá: una flecha te va a traer.' : ''}</p><div class="botones"><button id="reaparecer" class="principal">Reaparecer</button><button id="al-menu">Volver al menú principal</button></div>`); $('muerte').hidden = false; }
  /** El final de una partida con muerte permanente: cuánto duró, qué pasó y por qué. */
  private final(j: Juego) {
    const causa = j.fin!.causa, dias = Math.floor(j.tick / TICKS_DIA), horas = Math.floor((j.tick % TICKS_DIA) / (TICKS_DIA / 24)), cero = j.hechos.filter((h) => h[1] === 'cero' && h[2] === causa).pop(), paso = cero ? Math.max(1, Math.round((j.tick - cero[0]) / (TICKS_DIA / 24))) : 0, q = j.cuenta;
    const nombre = (h: (typeof j.hechos)[number]) => h[1] === 'fabrica' ? `Hiciste tu primera ${receta(h[2]!).nombre.toLowerCase()}` : h[1] === 'construye' ? `Terminaste ${h[2] === 'fogata' ? 'la' : 'el'} ${construccion(h[2]!).nombre.toLowerCase()}` : h[1] === 'tala' ? (h[2] === 'arboles' ? 'Talaste tu primer árbol' : 'Cortaste un arbusto') : h[1] === 'cero' ? CERO[h[2] as Causa] : h[1] === 'muerte' ? 'Fue el final' : '';
    this.panel(null); this.planta = null; $('fin').innerHTML = `<div class="papel"><h3>Hasta acá llegaste</h3><p>Duraste <b>${dias ? `${uno(dias, 'día')} y ` : ''}${uno(horas, 'hora')}</b> y caminaste <b>${(j.persona.andado / 1000).toFixed(1).replace('.', ',')} km</b>.</p><p>Te mató <b>${CAUSAS[causa]}</b>${paso ? `: estuviste ${uno(paso, 'hora')} sin resolverlo` : ''}.</p><p class="cuenta">${[...MATERIALES.filter((m) => q[m.clave]).map((m) => `<i>${ico(m.icono, 20)}${q[m.clave]}</i>`), q.arboles ? `<i>${ico('arbol1', 20)}${uno(q.arboles, 'talado')}</i>` : '', q.suenos ? `<i>${ico('descanso', 20)}${uno(q.suenos, 'noche')}</i>` : ''].join('')}</p><ul>${j.hechos.map((h) => [h[0], nombre(h)] as const).filter(([, t]) => t).map(([t, texto]) => `<li><small>${momento(t)}</small>${texto}</li>`).join('')}</ul><div class="botones"><button id="otra">Empezar otra partida</button><button id="fin-menu">Volver al menú principal</button></div></div>`; $('fin').hidden = false; $('otra').onclick = () => this.otraPartida(); $('fin-menu').onclick = () => this.alMenu();
  }
}
