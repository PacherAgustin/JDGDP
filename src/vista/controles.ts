import * as THREE from 'three';
import calendario from '../datos/calendario.json';
import { Aldea, Aldeano, Aviso, Cantidades, Edificio, EDIFICIOS, FAENAS, Fuente, GRUPOS, HABILIDADES, material, MATERIALES, Orientacion, Problema, SECCIONES, tipoEdificio, TIPOS_FUENTE, VELOCIDAD_NOCHE, VELOCIDADES } from '../sim/aldea';
import { ORIENTACIONES } from '../sim/obras';
import { ESTACIONES, fechaDe } from '../sim/reloj';
import type { Camara } from './camara';
import type { Fantasma } from './edificios';
import type { Gente } from './gente';
import { ico } from './iconos';
import { Minimapa } from './minimapa';

const pedir = (id: string) => document.getElementById(id)!;
const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);
/** Hasta dónde llega el dedo, en puntos de la pantalla. */
const ALCANCE = 30, ALTO: Record<string, number> = { arbol: 4.5, arbusto: 0.9, junco: 1 };
const ESTILOS = ['oscuro', 'pergamino'], LUGAR_ESTILO = 'aldea-estilo';
const cantidades = (c: Cantidades) => Object.entries(c).map(([m, n]) => `${n} de ${minuscula(material(m).nombre)}`).join(' y ');
const boton = (accion: string, dentro: string, clase = '', extra = '') => `<button data-a="${accion}"${clase ? ` class="${clase}"` : ''}${extra}>${dentro}</button>`;

/** Lo que se está por colocar. */
interface Puesto { clave: string; este: number; sur: number; orientacion: Orientacion; motivo: string | null; despejar: number[] }

/** Botones, paneles y toques. Solo da órdenes; nunca cambia la aldea por su cuenta. */
export class Controles {
  elegido: number | null = null; edificio: number | null = null; velocidad = 1; puesto: Puesto | null = null;
  private lista = false; private grupo: string | null = null; private plegada = false; private seccion: string | null = null; private confirmar = ''; private anterior = 1; private espera = 0; private escrito = new Map<string, string>(); private cierre = 0; private pulsando = false; private minimapa: Minimapa;
  /** Último aviso contado, y si algo importante cortó la noche acelerada. */
  private avisado: number; private desvelo = false;
  constructor(private aldea: Aldea, private cam: Camara, private gente: Gente, private fantasma: Fantasma, private altura: (e: number, s: number) => number, private anotar: (t: string) => void, private contar: (que: string) => void) {
    this.avisado = aldea.avisos[aldea.avisos.length - 1]?.numero ?? 0; this.minimapa = new Minimapa(pedir('minimapa') as HTMLCanvasElement, aldea, cam);
    cam.alTocar = (x, y) => this.tocar(x, y); cam.alApoyar = (x, y) => this.agarrar(x, y);
    // Todos los botones dicen qué hacen en "data-a": acción y con qué, separados por ":".
    pedir('hud').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) this.hacer(b.dataset.a!); });
    // Mientras hay un dedo sobre un botón no se lo vuelve a escribir: si no, el toque se perdería.
    pedir('hud').addEventListener('pointerdown', () => { this.pulsando = true; });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { this.pulsando = false; }, 80));
    let estilo = ''; try { estilo = localStorage.getItem(LUGAR_ESTILO) ?? ''; } catch { /* sin permiso */ } this.vestir(ESTILOS.includes(estilo) ? estilo : ESTILOS[0]);
    this.ya();
  }
  private vestir(estilo: string) { document.body.dataset.estilo = estilo; for (const b of document.querySelectorAll<HTMLElement>('[data-a^="estilo:"]')) b.classList.toggle('si', b.dataset.a === `estilo:${estilo}`); }
  private ya() { this.actualizar(1e4); }
  /** Velocidad que corre ahora: cuando todos duermen, la noche se acelera sola. */
  get ritmo(): number { return this.velocidad && !this.desvelo && this.aldea.todosDuermen() ? Math.max(this.velocidad, VELOCIDAD_NOCHE) : this.velocidad; }

  private hacer(accion: string) {
    const [que, x = '', y = ''] = accion.split(':'), a = this.aldea, pregunta = this.confirmar; this.confirmar = '';
    if (que === 'v') this.correr(Number(x));
    else if (que === 'persona') this.elegir(this.elegido === Number(x) ? null : Number(x));
    else if (que === 'cerrar') this.elegir(null);
    else if (que === 'opciones') { pedir('opciones').hidden = !pedir('opciones').hidden; this.elegir(null); }
    else if (que === 'estilo') { this.vestir(x); try { localStorage.setItem(LUGAR_ESTILO, x); } catch { /* sin permiso */ } }
    else if (que === 'estacion') this.contarEstacion();
    else if (que === 'reserva') this.grupo = this.grupo === x ? null : x;
    else if (que === 'barra') { this.plegada = !this.plegada; this.seccion = null; }
    else if (que === 'gente') { this.lista = !this.lista; this.seccion = null; }
    else if (que === 'material') this.avisar(`${material(x).nombre}: ${a.guardado(x)} de ${a.capacidad()} que entran. ${material(x).alimento ? `Con lo guardado comen ${a.diasDeComida().toFixed(1).replace('.', ',')} días. ` : ''}${material(x).detalle ?? ''}`, 5000);
    else if (que === 'problema') this.irAlProblema(a.problemas()[Number(x)]);
    else if (que === 'seccion') { const s = SECCIONES.find((z) => z.clave === x)!; if (s.falta) { this.seccion = null; this.avisar(s.falta); } else { this.seccion = this.seccion === x ? null : x; this.lista = false; this.elegido = this.edificio = null; } }
    else if (que === 'poner') this.empezarAColocar(x);
    else if (que === 'girar' && this.puesto) this.mover(this.puesto.este, this.puesto.sur, ORIENTACIONES[(ORIENTACIONES.indexOf(this.puesto.orientacion) + 1) % 4]);
    else if (que === 'listo') this.colocar();
    else if (que === 'dejar') this.dejarDeColocar();
    else if (que === 'trabajo') this.mandar({ tipo: 'trabajo', aldeano: this.elegido!, trabajo: x || null });
    else if (que === 'obra') { const g = a.gente.find((z) => z.id === Number(y))!; this.mandar(g.trabajo === `construir:${x}` ? { tipo: 'trabajo', aldeano: g.id, trabajo: null } : { tipo: 'obra', edificio: Number(x), aldeano: g.id }); }
    else if (que === 'derribar') { if (pregunta !== accion) this.confirmar = accion; else if (a.ordenar({ tipo: 'derribar', edificio: Number(x) })) { this.edificio = null; this.avisar('Listo. Lo que se recuperó quedó en el suelo.'); } }
    this.ya();
  }
  private correr(v: number) {
    if (v === 0 && this.velocidad === 0) v = this.anterior; // tocar pausa de nuevo sigue como antes
    if (this.velocidad) this.anterior = this.velocidad;
    this.velocidad = v; this.anotar(v ? `velocidad x${v}` : 'pausa');
  }
  private elegir(persona: number | null, edificio: number | null = null) { this.elegido = persona; this.edificio = edificio; this.confirmar = ''; this.lista = false; if (persona !== null || edificio !== null) this.seccion = null; this.ya(); }
  private mandar(o: Parameters<Aldea['ordenar']>[0]) {
    if (!this.aldea.ordenar(o) || (o.tipo !== 'trabajo' && o.tipo !== 'obra')) return;
    const g = this.aldea.gente.find((x) => x.id === o.aldeano)!, luego = g.rutina === 'trabajar' ? '' : ' cuando termine de ' + g.rutina;
    this.avisar(o.tipo === 'obra' ? `${g.nombre} construye: ${minuscula(tipoEdificio(this.aldea.edificio(o.edificio)!.clave).nombre)}${luego}` : o.trabajo ? `${g.nombre}: ${minuscula(FAENAS.find((f) => f.clave === o.trabajo)!.nombre)}${luego}` : `${g.nombre} queda libre`);
  }
  avisar(texto: string, dura = 3200) { const c = pedir('aviso'); c.textContent = texto; c.hidden = false; clearTimeout(this.cierre); this.cierre = window.setTimeout(() => { c.hidden = true; }, dura); }
  private contarEstacion() {
    const f = fechaDe(this.aldea.tick), faltan = calendario.diasPorEstacion - f.dia + 1, que = ESTACIONES[(f.estacion + 1) % ESTACIONES.length].nombre;
    this.avisar(`${ESTACIONES[f.estacion].nombre}, día ${f.dia} de ${calendario.diasPorEstacion}. ${faltan === 1 ? 'Mañana empieza' : `En ${faltan} días empieza`} ${que === 'Primavera' ? 'la' : 'el'} ${minuscula(que)}. Año ${f.ano}.`, 5000);
  }
  private irAlProblema(p: Problema | undefined) {
    if (!p) return; const e = this.aldea.edificio(p.edificio), g = this.aldea.gente.find((x) => x.id === p.aldeano), donde = e ?? g; if (!donde) return;
    this.cam.irA(donde.este, donde.sur); this.avisar(p.texto, 5000); this.elegir(g && !e ? g.id : null, e?.id ?? null);
  }

  // --- Colocar ---
  private empezarAColocar(clave: string) {
    const c = this.cam.centro; this.seccion = null; this.lista = false; this.elegido = this.edificio = null; pedir('opciones').hidden = true; this.puesto = { clave, este: c.x, sur: c.z, orientacion: 'sur', motivo: null, despejar: [] };
    // Empieza en el lugar que sirva más cercano al medio de la vista, si puede ser sin talar.
    let mejor: [number, number] | null = null;
    for (let r = 0; r < 12 && !mejor; r += 0.8) for (let i = 0; i < (r ? 12 : 1); i++) { const e = c.x + Math.cos((i / 12) * 6.283) * r, s = c.z + Math.sin((i / 12) * 6.283) * r, l = this.aldea.evaluar(clave, e, s, 'sur'); if (!l.motivo && !l.despejar.length) { mejor = [e, s]; break; } }
    this.mover(...(mejor ?? [c.x, c.z]), 'sur');
  }
  private mover(este: number, sur: number, orientacion: Orientacion) {
    const p = this.puesto!, l = this.aldea, x = (v: number, tope: number) => Math.round(Math.min(tope, Math.max(0, v)) * 100) / 100; este = x(este, l.ancho); sur = x(sur, l.alto);
    Object.assign(p, { este, sur, orientacion }, l.evaluar(p.clave, este, sur, orientacion)); this.fantasma.mostrar(p.clave, este, sur, orientacion, !p.motivo, p.despejar.map((id) => l.fuentes[id]));
    this.escribirPuesto();
  }
  private agarrar(x: number, y: number): ((x: number, y: number) => void) | null {
    const p = this.puesto, d = p && this.cam.enSuelo(x, y); if (!p || !d) return null;
    const t = tipoEdificio(p.clave), c = this.cam.aPantalla(new THREE.Vector3(p.este, this.altura(p.este, p.sur) + 0.5, p.sur)), radio = Math.max(t.ancho, t.alto) / 2 + 0.8;
    if (Math.hypot(d.x - p.este, d.z - p.sur) > radio && Math.hypot(c.x - x, c.y - y) > 48) return null;
    const dx = p.este - d.x, dz = p.sur - d.z; return (nx, ny) => { const q = this.cam.enSuelo(nx, ny); if (q && this.puesto) this.mover(q.x + dx, q.z + dz, this.puesto.orientacion); };
  }
  private colocar() {
    const p = this.puesto; if (!p) return; const { clave, este, sur, orientacion } = p;
    if (!this.aldea.ordenar({ tipo: 'colocar', clave, este, sur, orientacion })) { this.mover(este, sur, orientacion); return this.avisar(this.puesto!.motivo ?? 'Ahí no se puede'); }
    this.dejarDeColocar(); this.elegir(null, this.aldea.edificios[this.aldea.edificios.length - 1].id); this.avisar('Elegí quién lo construye');
  }
  private dejarDeColocar() { this.puesto = null; this.fantasma.ocultar(); }
  private escribirPuesto() {
    const p = this.puesto!, t = tipoEdificio(p.clave), cuenta: Record<string, number> = {}; for (const id of p.despejar) { const n = TIPOS_FUENTE[this.aldea.fuentes[id].tipo].nombre; cuenta[n] = (cuenta[n] ?? 0) + 1; }
    const saca = Object.entries(cuenta).map(([n, c]) => `${c} × ${minuscula(n)}`).join(', ');
    this.poner('colocar', `<p><b>${t.nombre}</b><span class="${p.motivo ? 'malo' : ''}">${p.motivo ?? (saca ? `Primero sacan: ${saca}` : 'Se puede. Arrastralo para moverlo.')}</span></p>${boton('girar', ico('girar'), '', ' aria-label="Girar"')}${boton('listo', `${ico('bien')}Colocar`, 'si', p.motivo ? ' disabled' : '')}${boton('dejar', ico('mal'), '', ' aria-label="Cancelar"')}`);
  }

  // --- Toques en el mapa ---
  private tocar(x: number, y: number) {
    if (this.puesto) { const d = this.cam.enSuelo(x, y); if (d) this.mover(d.x, d.z, this.puesto.orientacion); return; }
    const opciones = pedir('opciones'); if (!opciones.hidden || this.seccion || this.lista) { opciones.hidden = true; this.seccion = null; this.lista = false; return this.ya(); }
    const v = new THREE.Vector3(), lejos = (p: THREE.Vector3) => { const q = this.cam.aPantalla(p); return Math.hypot(q.x - x, q.y - y); };
    // Primero la gente, que es chica y se mueve; después los edificios, y al final árboles, piedras y demás.
    let quien: Aldeano | null = null, mejor = ALCANCE;
    for (const a of this.aldea.gente) { const l = this.gente.lugar.get(a.id); if (!l || a.adentro !== null) continue; const d = lejos(v.set(l.x, l.y + 0.9, l.z)); if (d < mejor) { mejor = d; quien = a; } }
    if (quien) { this.contar('persona'); return this.elegir(quien.id); }
    const g = this.aldea.gente.find((z) => z.id === this.elegido), e = this.edificioEn(x, y);
    if (e) { this.contar('edificio'); if (g && !e.terminado) return this.mandar({ tipo: 'obra', edificio: e.id, aldeano: g.id }); return this.elegir(null, e.id); }
    let cual: Fuente | null = null; mejor = ALCANCE;
    for (const f of this.aldea.fuentes) {
      if (f.fuera) continue;
      const h = this.altura(f.este, f.sur), a = this.cam.aPantalla(v.set(f.este, h, f.sur)); if (Math.abs(a.x - x) > 90 || Math.abs(a.y - y) > 260) continue;
      // Distancia del dedo al tronco entero, no solo al pie.
      const b = this.cam.aPantalla(v.set(f.este, h + (ALTO[f.tipo] ?? 0.3), f.sur)), dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if (d < mejor) { mejor = d; cual = f; }
    }
    this.contar(cual ? TIPOS_FUENTE[(cual as Fuente).tipo].nombre.toLowerCase() : 'nada');
    if (!cual) return this.elegir(null);
    const f = cual as Fuente, t = TIPOS_FUENTE[f.tipo], que = f.material ? `${f.queda} de ${minuscula(material(f.material).nombre)}` : `quedan ${f.queda} ${t.unidad}`;
    if (!g) return this.avisar(`${t.nombre}: ${que}. Elegí a alguien para que venga acá.`);
    const faena = FAENAS.find((z) => (f.material ? z.material === f.material : z.fuentes.includes(f.tipo)));
    if (!faena || !f.queda) return this.avisar(`${t.nombre}: no queda nada para juntar${t.repone ? '. Vuelve a crecer con los días' : ''}`);
    this.aldea.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: faena.clave, fuente: f.id }); this.avisar(`${g.nombre} va a este lugar (${minuscula(t.nombre)}, ${que})`); this.ya();
  }
  /** El edificio que está bajo el dedo, contando que tiene altura. */
  private edificioEn(x: number, y: number): Edificio | undefined {
    for (const sube of [0, 0.7, 1.4]) { const d = this.cam.enSuelo(x, y, sube), e = d && this.aldea.edificios.find((o) => (!sube || tipoEdificio(o.clave).alto > 2) && Math.abs(d.x - o.este) < o.ancho / 2 + 0.3 && Math.abs(d.z - o.sur) < o.alto / 2 + 0.3); if (e) return e; }
    return undefined;
  }

  // --- Lo que se muestra ---
  private poner(id: string, html: string) { if (this.escrito.get(id) !== html) { this.escrito.set(id, html); pedir(id).innerHTML = html; } }
  /** Cuenta los avisos nuevos. */
  private contarAvisos() {
    if (!this.aldea.todosDuermen()) this.desvelo = false;
    const nuevos = this.aldea.avisos.filter((v) => v.numero > this.avisado); if (!nuevos.length) return; this.avisado = nuevos[nuevos.length - 1].numero;
    if (nuevos.some((v) => v.importante)) this.desvelo = true;
    const v = nuevos.reduce((a: Aviso, b) => (b.importante || !a.importante ? b : a)); this.avisar(v.texto, 5000);
  }
  /** Los textos se renuevan cuatro veces por segundo, y solo si cambiaron. */
  actualizar(ms: number) {
    this.espera += ms; if (this.espera < 250) return; this.espera = 0; this.contarAvisos(); this.minimapa.dibujar();
    if (this.pulsando && ms < 1e4) return;
    const al = this.aldea, f = fechaDe(al.tick), elegidos = this.elegido !== null || this.edificio !== null;
    if (this.edificio !== null && !al.edificio(this.edificio)) this.edificio = null;
    pedir('construir').hidden = !!this.puesto; pedir('gente').hidden = !this.lista; pedir('avisos').hidden = this.lista; pedir('colocar').hidden = !this.puesto; pedir('panel').hidden = !elegidos || !!this.puesto;
    if (this.puesto) this.mover(this.puesto.este, this.puesto.sur, this.puesto.orientacion);
    this.poner('datos', boton('gente', `<span class="retrato">${ico('gente', 42)}</span><b>${al.gente.length}</b>`, this.lista ? 'si' : '', ' aria-label="Gente de la aldea"'));
    // Lo guardado va por grupos, uno por medallón. Con el borde rojo avisa que algo está lleno o que queda poca comida.
    const tope = al.capacidad(), del = (g: string) => MATERIALES.filter((m) => (m.grupo ?? GRUPOS[0].clave) === g), poco = al.diasDeComida() < 0.7;
    const medallas = GRUPOS.map((g) => { const l = del(g.clave), mal = l.some((m) => al.guardado(m.clave) >= tope) || (poco && l.some((m) => m.alimento)); return boton(`reserva:${g.clave}`, ico(g.clave, 36), `medalla${this.grupo === g.clave ? ' si' : ''}${mal ? ' poco' : ''}`, ` aria-label="${g.nombre}"`); }), medio = Math.ceil(medallas.length / 2);
    this.poner('medallas1', medallas.slice(0, medio).join('')); this.poner('medallas2', medallas.slice(medio).join('')); pedir('reserva').hidden = !this.grupo;
    if (this.grupo) { this.poner('reserva-nombre', GRUPOS.find((g) => g.clave === this.grupo)!.nombre); this.poner('cosas', del(this.grupo).map((m) => { const n = al.guardado(m.clave); return boton(`material:${m.clave}`, `${ico(m.clave, 28)}<b>${n}</b>`, n >= tope ? 'lleno' : '', ` aria-label="${m.nombre}"`); }).join('')); }
    pedir('aviso').classList.toggle('bajo', !!this.grupo); pedir('barra-obras').hidden = this.plegada; this.poner('pestana', ico('martillo', 25)); this.poner('cerrar-opciones', ico('mal', 16));
    this.poner('estacion-nombre', ESTACIONES[f.estacion].nombre); this.arco(f);
    this.poner('tiempo', `${[0, ...VELOCIDADES].map((v) => boton(`v:${v}`, v ? `x${v}` : ico('pausa', 18), v === this.velocidad ? 'si' : '', v ? '' : ' aria-label="Pausa"')).join('')}${boton('opciones', ico('engranaje', 25), '', ' aria-label="Opciones"')}`);
    pedir('noche').hidden = this.ritmo === this.velocidad;
    const icono = { libre: 'libre', 'sin-gente': 'trabajo', falta: 'alerta', lleno: 'guardar', hambre: 'bayas', 'sin-camino': 'alerta' };
    this.poner('avisos', al.problemas().slice(0, 3).map((p, i) => boton(`problema:${i}`, ico(icono[p.clave], 25), p.clave === 'hambre' ? 'poco' : '', ` aria-label="${p.texto}"`)).join(''));
    if (this.lista) this.poner('gente', al.gente.map((g) => boton(`persona:${g.id}`, `<b>${g.nombre}</b><small>${al.describir(g)}${g.lleva ? ` (${g.lleva.cantidad})` : ''}</small>${this.barra(g.saciedad / 100, 'hambre')}`, g.id === this.elegido ? 'si' : '')).join(''));
    this.poner('secciones', SECCIONES.map((s) => boton(`seccion:${s.clave}`, `${ico(s.clave, 42)}${s.falta ? `<i>${ico('candado', 18)}</i>` : ''}`, `${s.falta ? 'cerrada' : ''}${this.seccion === s.clave ? ' si' : ''}`, ` aria-label="${s.nombre}"`)).join(''));
    const s = SECCIONES.find((x) => x.clave === this.seccion); this.poner('rotulo', s?.nombre ?? 'Construir'); pedir('edificios').hidden = !s;
    if (s) this.poner('edificios', EDIFICIOS.filter((t) => t.seccion === s.clave && !t.alEmpezar).map((t) => boton(`poner:${t.clave}`, `${ico(t.clave, 40)}<span><b>${t.nombre}</b>${this.costo(t.costo)}<small>${t.detalle ?? ''}</small></span>`)).join(''));
    if (this.elegido !== null) this.panelPersona(al.gente.find((x) => x.id === this.elegido)!); else if (this.edificio !== null) this.panelEdificio(al.edificio(this.edificio)!);
  }
  private barra(k: number, clase: string) { return `<u class="barra ${clase}"><s style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></s></u>`; }
  private costo(c: Cantidades) { return `<em class="costo">${Object.entries(c).map(([m, n]) => `<span class="${this.aldea.guardado(m) < n ? 'falta' : ''}">${ico(m, 18)}${n}</span>`).join('')}</em>`; }
  /** El arco de la estación: una marca por día y una flecha que avanza hasta el cambio. */
  private arco(f: ReturnType<typeof fechaDe>) {
    const D = calendario.diasPorEstacion, va = (f.dia - 1 + f.hora / 24) / D, punto = (k: number, r: number) => { const g = Math.PI * (1 - k); return `${(44 + Math.cos(g) * r).toFixed(1)},${(42 - Math.sin(g) * r).toFixed(1)}`; };
    const tramo = (k0: number, k1: number, clase: string) => `<path class="${clase}" d="M${punto(k0, 32)} A32,32 0 0 1 ${punto(k1, 32)}"/>`, paso = Math.round(va * 56) / 56;
    this.poner('arco', `<svg class="curva" viewBox="0 0 88 46" width="88" height="46">${tramo(0, 1, 'fondo')}${paso > 0 ? tramo(0, paso, 'hecho') : ''}${Array.from({ length: D - 1 }, (_, i) => `<path class="raya" d="M${punto((i + 1) / D, 27.5)} L${punto((i + 1) / D, 36.5)}"/>`).join('')}<path class="flecha" d="M${punto(paso, 29)} L${punto(paso - 0.045, 42)} L${punto(paso + 0.045, 42)} Z"/></svg>${ico(`arbol${f.estacion}`, 32)}`);
  }
  private panelPersona(g: Aldeano) {
    const al = this.aldea, faltan = al.edificios.filter((e) => !e.terminado), sueno = g.descanso >= 1 ? 'Durmió bien' : g.descanso > 0.85 ? 'Durmió junto al fuego: un poco más lento' : 'Durmió en el suelo: más lento';
    const hab = Object.entries(HABILIDADES).map(([k, n]) => `${n} ${g.habilidades[k].toFixed(1).replace('.', ',')}`).join(' · ');
    this.poner('panel', `<h3>${g.nombre}, ${g.edad} años</h3>${boton('cerrar', ico('mal', 18), 'cerrar', ' aria-label="Cerrar"')}<p>${al.describir(g)}</p>
      <div class="estado"><span>Panza</span>${this.barra(g.saciedad / 100, 'hambre')}</div><small>${ico('descanso', 14)} ${sueno}<br>${hab}</small>
      <div class="grilla">${FAENAS.map((f) => boton(`trabajo:${f.clave}`, `${ico(f.material, 22)}${f.corto}`, g.trabajo === f.clave ? 'si' : '')).join('')}${faltan.map((e) => boton(`obra:${e.id}:${g.id}`, `${ico('trabajo', 22)}${tipoEdificio(e.clave).nombre.split(' ')[0]}`, g.trabajo === `construir:${e.id}` ? 'si' : '')).join('')}${boton('trabajo:', 'Dejar libre', g.trabajo === null ? 'si' : '')}</div>`);
  }
  private panelEdificio(e: Edificio) {
    const al = this.aldea, t = tipoEdificio(e.clave), quitar = al.sePuedeDerribar(e) ? boton(`derribar:${e.id}`, this.confirmar === `derribar:${e.id}` ? `¿Seguro? Vuelve: ${cantidades(al.recupera(e)) || 'nada'}` : `${ico('derribar', 18)}${e.terminado ? 'Derribar' : 'Cancelar la obra'}`, 'ancho') : '';
    const cabeza = `<h3>${t.nombre}</h3>${boton('cerrar', ico('mal', 18), 'cerrar', ' aria-label="Cerrar"')}`;
    if (!e.terminado) {
      const pide = Object.entries(t.costo).map(([m, n]) => `<span class="${(e.puesto[m] ?? 0) < n ? 'falta' : ''}">${ico(m, 18)}${e.puesto[m] ?? 0}/${n}</span>`).join('');
      this.poner('panel', `${cabeza}<p>${e.despejar.length ? `Primero hay que despejar el lugar: quedan ${e.despejar.length}` : Object.keys(al.falta(e)).length ? 'Faltan materiales' : `Construido: ${Math.round(e.avance * 100)}%`}</p><em class="costo">${pide}</em>
        <small>¿Quién lo construye?</small><div class="grilla">${al.gente.map((g) => boton(`obra:${e.id}:${g.id}`, `${ico('trabajo', 22)}${g.nombre}`, g.trabajo === `construir:${e.id}` ? 'si' : '')).join('')}</div>${quitar}`); return;
    }
    const guarda = t.capacidad ? `<em class="costo">${MATERIALES.map((m) => `<span class="${(e.guarda[m.clave] ?? 0) >= t.capacidad! ? 'falta' : ''}">${ico(m.clave, 18)}${e.guarda[m.clave] ?? 0}/${t.capacidad}</span>`).join('')}</em>` : '';
    const duermen = t.camas ? `<p>Duermen acá: ${al.gente.filter((g) => g.casa === e.id).map((g) => g.nombre).join(' y ') || 'nadie todavía'}</p>` : '';
    this.poner('panel', `${cabeza}<small>${t.detalle ?? ''}</small>${guarda}${duermen}${quitar || '<small>No se puede derribar: es el único lugar para guardar.</small>'}`);
  }
}
