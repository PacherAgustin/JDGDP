import calendario from '../datos/calendario.json';
import datos from '../datos/controles.json';
import { type Bocado, FUERZAS, type Juego, type Mover, RUMBOS } from '../sim/juego';
import { estacionDe, fechaDe } from '../sim/reloj';
import { ESTACIONES } from './ambiente';
import type { Acomodo } from './acomodo';
import type { Camara } from './camara';
import { type Graficos, OPCIONES } from './graficos';
import { ico } from './iconos';

const $ = (id: string) => document.getElementById(id)!;
/** Radio del joystick en puntos de la pantalla; hasta dónde no cuenta todavía, y hasta dónde va a la velocidad más baja: de ahí al borde, cuanto más lejos, más rápido. */
const RADIO = 52, MUERTO = 8, CERCA = 14; /** Bastante más afuera que el borde del dibujo empieza el trote: hasta ahí, por más que se pase, camina rápido. Para volver a caminar hay que acercarse un poco más. Si de ese lado se termina la pantalla, empieza antes, pero nunca a menos de "TROTE_MINIMO". */ const TROTE = 84, TROTE_MINIMO = 66, VUELVE = 12; /** Hasta dónde trota cada vez más rápido. */ const TROTE_FIN = 118; /** Con el joystick fijo, hasta qué distancia de su centro cuenta el dedo: bastante más que el dibujo, para no errarle. */ const ALCANCE = 105; /** Radio del dibujo del joystick. */ const BASE = 59;
const JOYSTICK = 'survival-joystick', leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const CARDINALES = ['norte', 'noreste', 'este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste'];
interface Dedo { id: number; x0: number; y0: number; x: number; y: number; t: number; /** Dónde se apoyó, y si ya no puede ser un toque: se movió o llegó otro dedo. */ xa: number; ya: number; movio: boolean }

/**
 * Joysticks, botones y paneles. A la izquierda, el joystick aparece donde se apoya el dedo y queda ahí hasta soltarlo; en Opciones se puede dejar siempre en el mismo lugar, a la vista. El tamaño, la opacidad y el lugar de cada botón los lleva `acomodo.ts`.
 * El de la derecha está siempre en el mismo lugar y hace mirar hacia ese lado. Un dedo en la mitad derecha, fuera de los botones, arrastra la vista; dos dedos acercan y alejan.
 * Arriba de ese aparece un botón con lo que tiene en la mano. Con una herramienta, la usa: apretado golpea hacia el frente y, si se arrastra, hacia ese lado. Con un alimento, lo come: un toque es un bocado y apretado sigue hasta quedar satisfecho.
 * Si en la mano no hay ni una cosa ni la otra, el mismo botón ofrece lo que haya al lado para comer o tomar.
 * Un toque corto en cualquier parte del mundo es para elegir qué hacer con lo que hay ahí: ver `toque.ts`.
 */
export class Controles {
  /** Mientras se elige el personaje no se mueve nada. */ activo = false; /** Estación que se muestra a la fuerza, para probar. */ mirando: () => number | null = () => null; alCambiarGraficos: () => void = () => {};
  /** Avisa que se tocó el mundo: se cierran los paneles. */ alTocar: () => void = () => {}; /** Un toque corto en el mundo, y dónde. */ alElegir: (x: number, y: number) => void = () => {};
  private reloj = 0; private anda: Dedo | null = null; private sueltos = new Map<number, Dedo>(); private mira: Dedo | null = null; /** El botón de la herramienta: es un joystick escondido. */ private usando: (Dedo & { frente: number }) | null = null; private teclas = new Set<string>(); private esprinta = false; private trotando = false; private puesto: Record<string, string> = {}; private espera = 0; private flecha = false; private fijo = false; private cartel = 0;
  /** La rueda del mouse con Mayúsculas: cambia lo que tiene en la mano. Sola, acerca. */ alGirarRueda: (d: number) => void = () => {};
  constructor(private juego: () => Juego, private cam: Camara, private grafs: Graficos, lienzo: HTMLElement, private acomodo: Acomodo) {
    const dedo = (e: PointerEvent): Dedo => ({ id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp, xa: e.clientX, ya: e.clientY, movio: false }), mueve = (d: Dedo, e: PointerEvent) => { d.x = e.clientX; d.y = e.clientY; if (Math.hypot(d.x - d.xa, d.y - d.ya) > datos.quieto) d.movio = true; };
    lienzo.addEventListener('pointerdown', (e) => {
      if (!this.activo) return; e.preventDefault(); lienzo.setPointerCapture(e.pointerId); const d = dedo(e), a = this.anda; d.movio = ['opciones', 'fabricar', 'guardado', 'llevo', 'radial'].some((id) => !$(id).hidden); /* cerrar un panel no elige nada */ this.panel(false); this.alTocar(); if (this.sueltos.size) { d.movio = true; for (const x of this.sueltos.values()) x.movio = true; }
      // Un segundo dedo enseguida del primero, sin haber movido todavía, es para acercar o alejar.
      if (a && !this.sueltos.size && e.timeStamp - a.t < 350 && Math.hypot(a.x - a.x0, a.y - a.y0) < MUERTO) { this.anda = null; a.movio = d.movio = true; this.sueltos.set(a.id, a).set(d.id, d); }
      else if (!a && !this.sueltos.size && (this.fijo || e.clientX < innerWidth / 2) && this.agarra(d)) this.anda = d; else this.sueltos.set(d.id, d);
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (this.anda?.id === e.pointerId) { mueve(this.anda, e); return; }
      const d = this.sueltos.get(e.pointerId); if (!d) return; const o = [...this.sueltos.values()].find((x) => x !== d), antes = o && Math.hypot(d.x - o.x, d.y - o.y); mueve(d, e);
      if (o) this.juntos = e.timeStamp; if (o && antes! > 10) this.cam.zoom(antes! / Math.max(10, Math.hypot(d.x - o.x, d.y - o.y)));
    });
    const mirar = $('mirar');
    mirar.addEventListener('pointerdown', (e) => { if (!this.activo || this.mira) return; e.preventDefault(); mirar.setPointerCapture(e.pointerId); const r = mirar.getBoundingClientRect(); this.mira = { ...dedo(e), x0: r.left + r.width / 2, y0: r.top + r.height / 2 }; });
    mirar.addEventListener('pointermove', (e) => { if (this.mira?.id === e.pointerId) { this.mira.x = e.clientX; this.mira.y = e.clientY; } });
    lienzo.addEventListener('pointerup', (e) => { const d = this.anda?.id === e.pointerId ? this.anda : this.sueltos.get(e.pointerId); if (!d || d.movio || e.timeStamp - d.t > datos.corto) return; if (d === this.anda && this.fijo && Math.hypot(d.xa - d.x0, d.ya - d.y0) < BASE * this.acomodo.escala('andar')) return; this.alElegir(d.xa, d.ya); });
    const usar = $('usar');
    usar.addEventListener('pointerdown', (e) => {
      if (!this.activo || this.usando) return; e.preventDefault(); usar.setPointerCapture(e.pointerId); const r = usar.getBoundingClientRect(), j = this.juego(), g = j.persona.mira; if (!j.herramienta) { const b = this.ofrece; if (b && !this.boca) { this.boca = { id: e.pointerId, b }; j.ordenar({ tipo: 'consumir', que: b.que, sigue: true }); } return; }
      this.usando = { ...dedo(e), x0: r.left + r.width / 2, y0: r.top + r.height / 2, frente: ((Math.round(((Math.PI - g) / (2 * Math.PI)) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS }; if (j.herramienta) j.ordenar({ tipo: 'usar', rumbo: this.alUsar()! }); // enseguida: un toque corto también golpea
    });
    usar.addEventListener('pointermove', (e) => { if (this.usando?.id === e.pointerId) { this.usando.x = e.clientX; this.usando.y = e.clientY; } });
    const soltar = (e: PointerEvent) => { if (this.boca?.id === e.pointerId) this.boca = null; if (this.usando?.id === e.pointerId) this.usando = null; if (this.anda?.id === e.pointerId) this.anda = null; if (this.mira?.id === e.pointerId) this.mira = null; this.sueltos.delete(e.pointerId); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) { for (const x of [lienzo, mirar, usar]) x.addEventListener(t, soltar); }
    // Safari agranda la página o abre la lupa si no se lo impide.
    for (const x of [lienzo, mirar, usar]) x.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.soltarTodo(); }); addEventListener('blur', () => this.soltarTodo());
    // Para probar desde una computadora.
    lienzo.addEventListener('wheel', (e) => { e.preventDefault(); if (e.shiftKey) { this.alGirarRueda(Math.sign(e.deltaY || e.deltaX)); return; } this.cam.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    addEventListener('keydown', (e) => { if (e.key === 'Shift') { if (!e.repeat) this.esprintar(!this.esprinta); } else if (e.key === ' ') { if (!e.repeat && this.activo) this.saltar(); } else if (e.key.toLowerCase() === 'x') { if (!e.repeat && this.activo) this.juego().ordenar({ tipo: 'agachar' }); } else this.teclas.add(e.key.toLowerCase()); }); addEventListener('keyup', (e) => this.teclas.delete(e.key.toLowerCase()));

    this.esprintar(false); $('correr').addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.activo) this.esprintar(!this.esprinta); });
    $('saltar').innerHTML = ico('saltar', 36); $('saltar').addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.activo) this.saltar(); });
    $('agachar').innerHTML = ico('agachar', 34); $('agachar').addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.activo) this.juego().ordenar({ tipo: 'agachar' }); });
    $('abrir').innerHTML = ico('engranaje', 22); $('cerrar-opciones').innerHTML = ico('mal', 18);
    $('abrir').onclick = () => this.panel(!!$('opciones').hidden); $('cerrar-opciones').onclick = () => this.panel(false);
    $('arco').onclick = () => { this.cartel = $('fecha').hidden ? 3500 : 0; this.espera = 0; };
    for (const b of document.querySelectorAll<HTMLElement>('[data-joystick]')) b.onclick = () => this.fijar(b.dataset.joystick === 'fijo'); this.fijar(leer(JOYSTICK) === 'fijo'); this.alAcomodar();
    $('graficos').innerHTML = OPCIONES.map((o) => `<button data-g="${o.clave}">${o.nombre}</button>`).join(''); $('graficos').onclick = (e) => { const g = (e.target as HTMLElement).closest<HTMLElement>('[data-g]')?.dataset.g; if (!g || g === this.grafs.opcion.clave) return; this.grafs.elegir(g); this.marcar(); setTimeout(() => this.alCambiarGraficos(), 30); }; this.marcar();
    $('comienzo').onclick = () => { this.flecha = !this.flecha; this.espera = 0; };
  }
  private marcar() { for (const b of $('graficos').children) b.classList.toggle('si', (b as HTMLElement).dataset.g === this.grafs.opcion.clave); }
  /** Joystick de moverse: siempre en el mismo lugar y a la vista, o donde se apoye el dedo. */
  private fijar(si: boolean) { this.fijo = si; this.anda = null; try { localStorage.setItem(JOYSTICK, si ? 'fijo' : 'libre'); } catch { /* sin permiso */ } for (const b of document.querySelectorAll<HTMLElement>('[data-joystick]')) b.classList.toggle('si', (b.dataset.joystick === 'fijo') === si); const a = $('andar'); a.classList.toggle('fijo', si); this.acomodo.fijo = si; this.acomodo.poner('andar'); }
  /** Mientras se acomodan los botones el juego espera, y el joystick se muestra aunque aparezca bajo el dedo. Si ahí se lo mueve, queda fijo. */
  private alAcomodar() {
    const A = this.acomodo; A.alAbrir = () => { this.soltarTodo(); this.dibujar(); this.panel(false); this.alTocar(); A.fijoAntes = this.fijo; A.fijo = true; $('andar').classList.add('fijo'); A.poner('andar'); }; A.alCerrar = () => { this.soltarTodo(); this.fijar(A.fijoAntes || A.movido); };
  }
  /** Si ese dedo toma el joystick. Fijo, la dirección se cuenta desde su centro. */
  private agarra(d: Dedo): boolean { if (!this.fijo) return true; const r = $('andar').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (Math.hypot(d.x - x, d.y - y) > ALCANCE * this.acomodo.escala('andar')) return false; d.x0 = x; d.y0 = y; return true; }
  panel(si: boolean) { $('opciones').hidden = !si; if (si) this.espera = 0; }
  /** El botón pasa de caminar a esprintar y al revés. Muestra lo que va a hacer si se lo toca, no lo que está haciendo. El trote no tiene botón: está más allá del borde del joystick. */
  private esprintar(si: boolean) { this.esprinta = si; const b = $('correr'); b.innerHTML = ico(si ? 'caminar' : 'esprintar', 34); b.setAttribute('aria-label', si ? 'Caminar' : 'Esprintar'); b.classList.toggle('mas', si); }
  private saltar() { this.juego().ordenar({ tipo: 'saltar' }); const b = $('saltar'); b.classList.add('si'); setTimeout(() => b.classList.remove('si'), 160); }
  soltarTodo() { this.anda = this.mira = this.usando = this.boca = null; this.sueltos.clear(); this.teclas.clear(); }
  private poner(id: string, html: string) { if (this.puesto[id] !== html) $(id).innerHTML = this.puesto[id] = html; }

  /** Hacia dónde se pide ir en la pantalla, y a cuántos puntos del centro está el dedo, en la medida de siempre: con el joystick más grande hay que ir más lejos. */
  private pedido(): { x: number; y: number; lejos: number } | null {
    const a = this.anda; if (a) { const x = a.x - a.x0, y = a.y - a.y0, l = Math.hypot(x, y), lejos = l / this.acomodo.escala('andar'); return lejos < MUERTO ? null : { x: x / l, y: y / l, lejos }; }
    const t = this.teclas, x = Number(t.has('d') || t.has('arrowright')) - Number(t.has('a') || t.has('arrowleft')), y = Number(t.has('s') || t.has('arrowdown')) - Number(t.has('w') || t.has('arrowup')), l = Math.hypot(x, y); return l ? { x: x / l, y: y / l, lejos: t.has('t') ? TROTE_FIN : RADIO } : null;
  }
  /** A cuántos puntos del centro empieza el trote hacia ese lado: donde siempre, salvo que antes se termine la pantalla. */
  private trote(p: { x: number; y: number }): number { const a = this.anda; if (!a) return TROTE; const hasta = Math.min(p.x < 0 ? -a.x0 / p.x : p.x > 0 ? (innerWidth - a.x0) / p.x : 1e9, p.y < 0 ? -a.y0 / p.y : p.y > 0 ? (innerHeight - a.y0) / p.y : 1e9) / this.acomodo.escala('andar'); return Math.min(TROTE, Math.max(Math.min(TROTE_MINIMO, Math.max(RADIO + 4, hasta - 4)), hasta - 14)); }
  /** Pasa una dirección de la pantalla a un rumbo del mundo. Con el dedo apenas inquieto, deja el que estaba. */
  private rumbo(x: number, y: number, antes: number | null): number {
    const m = this.cam.alMundo(x, y), exacto = (Math.atan2(m.este, -m.sur) / (2 * Math.PI)) * RUMBOS;
    if (antes !== null) { let d = exacto - antes; d -= Math.round(d / RUMBOS) * RUMBOS; if (Math.abs(d) < 0.8) return antes; }
    return ((Math.round(exacto) % RUMBOS) + RUMBOS) % RUMBOS;
  }
  /** Hacia dónde usa la herramienta: para donde se arrastró el botón; si no, hacia donde va o hacia donde miraba. */
  private alUsar(): number | null { const u = this.usando; if (!u) return null; const j = this.juego(), x = u.x - u.x0, y = u.y - u.y0, l = Math.hypot(x, y); if (Math.hypot(u.x - u.xa, u.y - u.ya) > MUERTO && l > MUERTO * 1.5) u.movio = true; return u.movio ? (l < MUERTO ? j.usa ?? u.frente : this.rumbo(x, y, j.usa)) : j.pide.rumbo ?? u.frente; }
  /** En cada cuadro, antes de avanzar la simulación: pasa los joysticks a órdenes. Solo anota una cuando algo cambió. */
  mandar() {
    const j = this.juego(), p = this.activo ? this.pedido() : null, antes = j.pide; let o: Mover;
    if (!p) { o = { ...antes, rumbo: null }; this.trotando = false; }
    else {
      const borde = this.trote(p); this.trotando = !this.esprinta && p.lejos > borde - (this.trotando ? VUELVE : 0); const paso = this.esprinta ? 3 : this.trotando ? 2 : 1, [de, a] = this.trotando ? [borde, borde + TROTE_FIN - TROTE] : [CERCA, RADIO - 2];
      // Con el dedo apenas inquieto, la fuerza queda como estaba.
      const exacta = FUERZAS * Math.min(1, Math.max(0, (p.lejos - de) / (a - de))), igual = antes.rumbo !== null && antes.paso === paso && Math.abs(exacta - antes.fuerza) < 0.75 && exacta > 0 && exacta < FUERZAS;
      o = { tipo: 'mover', rumbo: this.rumbo(p.x, p.y, antes.rumbo), paso, fuerza: igual ? antes.fuerza : Math.round(exacta) };
    }
    if (o.rumbo !== antes.rumbo || (o.rumbo !== null && (o.paso !== antes.paso || o.fuerza !== antes.fuerza))) j.ordenar(o);
    const v = this.mira, x = v ? v.x - v.x0 : 0, y = v ? v.y - v.y0 : 0, l = Math.hypot(x, y), tira = l < MUERTO ? null : this.rumbo(x, y, j.usa ?? j.apunta), con = datos.joystickUsa ? j.herramienta : null;
    const tiene = !!j.herramienta && this.activo, usa = con ? tira : tiene ? this.alUsar() : null, mira = con ? null : tira; if (!tiene) this.usando = null; if (usa !== j.usa) j.ordenar({ tipo: 'usar', rumbo: usa }); if (usa === null && (mira !== null || j.accion?.que !== 'golpe') && mira !== j.apunta) j.ordenar({ tipo: 'mirar', rumbo: mira });
    if (con !== this.con) { this.con = con; $('mirar').querySelector('i')!.innerHTML = ico(con ?? 'ojo', con ? 34 : 26); }
    const bajo = !!j.persona.agachado; if (bajo !== this.bajo) { this.bajo = bajo; const b = $('agachar'); b.classList.toggle('si', bajo); b.setAttribute('aria-label', bajo ? 'Pararse' : 'Agacharse'); }
    // Sin herramienta, el botón es para comer lo de la mano, o comer o tomar lo que haya al lado. Mientras lo hace no se va.
    if (j.consume && !this.boca) j.ordenar({ tipo: 'consumir', que: null }); const come = j.accion && (j.accion.bocado || j.accion.que === 'comer' || j.accion.que === 'beber'); if (tiene || !this.activo) this.ofrece = null; else if (!this.boca && (--this.mirara <= 0 || j.mano !== this.manoDe)) { this.mirara = 8; this.manoDe = j.mano; this.ofrece = this.loQueOfrece(j) ?? (come ? this.ofrece : null); }
    const algo = this.boca?.b ?? this.ofrece, que = tiene ? j.enMano : algo?.icono ?? null, no = !tiene && !!algo && !come && j.lleno(algo.que); $('usar').classList.toggle('no', no); if (que !== this.util) { this.util = que; const b = $('usar'); b.hidden = !que; if (que) { b.querySelector('i')!.innerHTML = ico(que, 34); b.setAttribute('aria-label', tiene ? 'Usar la herramienta' : algo!.que === 'comer' ? 'Comer' : 'Tomar'); } }
    // Un solo dedo, apoyado en la mitad derecha, arrastra la vista. Al soltarlo, vuelve.
    const s = this.sueltos.size === 1 ? [...this.sueltos.values()][0] : null; this.cam.arrastrar(s?.movio && s.xa > innerWidth / 2 !== this.acomodo.cambiado && s.t > this.juntos ? { x: (s.x - s.xa) / innerHeight, y: (s.y - s.ya) / innerHeight } : null);
    this.dibujar();
  }
  /** Lo de la mano primero. Si no, lo de al lado: lo que todavía le hace falta y, si le faltan las dos cosas, lo más cercano. */
  private loQueOfrece(j: Juego): Bocado | null {
    const c = j.bocado('comer'), b = j.bocado('beber'); if (!c || !b || c.de === 'mano') return c ?? b; if (j.lleno('comer') !== j.lleno('beber')) return j.lleno('comer') ? b : c; const p = j.persona, d = (x: Bocado) => Math.hypot(x.este - p.este, x.sur - p.sur); return d(c) <= d(b) ? c : b;
  }
  /** Lo que se comería o tomaría con el botón, y el dedo que lo está apretando. */ private ofrece: Bocado | null = null; private boca: { id: number; b: Bocado } | null = null; private mirara = 0; private manoDe: number | null = null;
  private bajo = false; private con: string | null | undefined = undefined; private util: string | null = null; /** Cuándo hubo dos dedos por última vez: el que queda al levantar el otro no arrastra. */ private juntos = -1;
  private dibujar() {
    const a = this.anda, base = $('andar'), bola = (de: HTMLElement, d: Dedo | null, hasta = RADIO) => { const e = this.acomodo.escala(de.id as 'andar'), x = d ? (d.x - d.x0) / e : 0, y = d ? (d.y - d.y0) / e : 0, k = Math.min(1, hasta / (Math.hypot(x, y) || 1)); (de.querySelector('i') as HTMLElement).style.transform = `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`; };
    base.hidden = !a && !(this.fijo && this.activo); base.classList.toggle('si', !!a); if (a && !this.fijo) { base.style.left = `${a.x0}px`; base.style.top = `${a.y0}px`; } base.classList.toggle('trota', this.trotando); base.classList.toggle('esprinta', this.esprinta); bola(base, a, this.trotando ? TROTE : RADIO); bola($('mirar'), this.mira); $('mirar').classList.toggle('si', !!this.mira); bola($('usar'), this.usando?.movio ? this.usando : null, 40); $('usar').classList.toggle('si', !!this.usando); $('usar').classList.toggle('come', !!this.boca);
  }
  /** Lo que se muestra: cambia de a poco, así que alcanza con mirarlo algunas veces por segundo. */
  actualizar(ms: number) {
    this.cartel = Math.max(0, this.cartel - ms); if ((this.espera -= ms) > 0) return; this.espera = 250;
    const j = this.juego(), f = fechaDe(j.tick), estacion = this.mirando() ?? estacionDe(j.tick); this.arco((f.dia - 1 + f.hora / 24) / calendario.diasPorEstacion, estacion);
    $('fecha').hidden = !this.cartel; this.poner('fecha', this.mirando() === null ? `${ESTACIONES[estacion]}, día ${f.dia}` : ESTACIONES[estacion]);
    const x = j.inicio.este - j.persona.este, y = j.inicio.sur - j.persona.sur, d = Math.hypot(x, y), rumbo = CARDINALES[((Math.round((Math.atan2(x, -y) / (2 * Math.PI)) * 8) % 8) + 8) % 8], lejos = d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
    if (!$('opciones').hidden) { this.poner('donde', d < 6 ? 'Estás donde empezaste' : `Empezaste a ${lejos} de acá, hacia el ${rumbo}`); $('comienzo').classList.toggle('si', this.flecha); }
    $('vuelta').hidden = !this.flecha; if (this.flecha) { const c = Math.cos(this.cam.giro), s = Math.sin(this.cam.giro), px = x * c - y * s, py = (x * s + y * c) * 0.66; this.poner('vuelta', d < 6 ? 'Acá empezaste' : `<svg viewBox="-12 -12 24 24" width="20" height="20" style="transform:rotate(${Math.round((Math.atan2(px, -py) * 180) / Math.PI)}deg)"><path d="M0-10 7 8 0 4-7 8Z" fill="currentColor"/></svg>${lejos}`); }
  }
  /** El arco de la estación: una marca por día y una flecha que avanza hasta el cambio. */
  private arco(va: number, estacion: number) {
    const D = calendario.diasPorEstacion, punto = (k: number, r: number) => { const g = Math.PI * (1 - k); return `${(44 + Math.cos(g) * r).toFixed(1)},${(42 - Math.sin(g) * r).toFixed(1)}`; };
    const tramo = (k0: number, k1: number, clase: string) => `<path class="${clase}" d="M${punto(k0, 32)} A32,32 0 0 1 ${punto(k1, 32)}"/>`, paso = Math.round(va * 56) / 56;
    this.poner('arco', `<svg class="curva" viewBox="0 0 88 46" width="74" height="39">${tramo(0, 1, 'fondo')}${paso > 0 ? tramo(0, paso, 'hecho') : ''}${Array.from({ length: D - 1 }, (_, i) => `<path class="raya" d="M${punto((i + 1) / D, 27.5)} L${punto((i + 1) / D, 36.5)}"/>`).join('')}<path class="flecha" d="M${punto(paso, 29)} L${punto(paso - 0.045, 42)} L${punto(paso + 0.045, 42)} Z"/></svg>${ico(`arbol${estacion}`, 27)}`);
  }
  avisar(texto: string, ms = 3500) { const a = $('aviso'); a.textContent = texto; a.hidden = false; clearTimeout(this.reloj); this.reloj = window.setTimeout(() => { a.hidden = true; }, ms); }
}
