import * as THREE from 'three';
import calendario from '../datos/calendario.json';
import { Aldea, Aldeano, ATAJOS, Cantidades, Edificio, EDIFICIOS, FAENAS, Fuente, GRUPOS, material, MATERIALES, Orientacion, Problema, SECCIONES, tipoEdificio, TIPOS_FUENTE, VELOCIDAD_NOCHE, VELOCIDADES } from '../sim/aldea';
import { ORIENTACIONES } from '../sim/obras';
import { diaDe, ESTACIONES, fechaDe, TICKS_DIA } from '../sim/reloj';
import type { Camara } from './camara';
import type { Fantasma } from './edificios';
import type { Gente } from './gente';
import { Graficos, OPCIONES } from './graficos';
import { ico } from './iconos';
import { Minimapa } from './minimapa';

const pedir = (id: string) => document.getElementById(id)!;
const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);
/** Hasta dónde llega el dedo, en puntos de la pantalla. */
const ALCANCE = 30, ALTO: Record<string, number> = { arbol: 4.5, arbusto: 0.9, junco: 1 };
const ESTILOS = ['oscuro', 'pergamino'], LUGAR_ESTILO = 'aldea-estilo';
const cantidades = (c: Cantidades) => Object.entries(c).map(([m, n]) => `${n} de ${minuscula(material(m).nombre)}`).join(' y ');
const boton = (accion: string, dentro: string, clase = '', extra = '') => `<button data-a="${accion}"${clase ? ` class="${clase}"` : ''}${extra}>${dentro}</button>`;

const ICONO: Record<Problema['clave'], string> = { caido: 'caido', salud: 'salud', frio: 'frio', lena: 'lena', hambre: 'hambre', libre: 'libre', 'sin-gente': 'trabajo', falta: 'alerta', 'sin-camino': 'alerta', lleno: 'guardar' };

/** Lo que se está por colocar. */
interface Puesto { clave: string; este: number; sur: number; orientacion: Orientacion; motivo: string | null; despejar: number[] }

/** Botones, paneles y toques. Solo da órdenes; nunca cambia la aldea por su cuenta. */
export class Controles {
  elegido: number | null = null; edificio: number | null = null; velocidad = 1; puesto: Puesto | null = null;
  /** Estación que se está mirando con el botón de prueba, o nada si es la de la partida. */
  mirando: () => number | null = () => null;
  private lista = false; private grupo: string | null = null; private plegada = false; private seccion: string | null = null; private confirmar = ''; private anterior = 1; private espera = 0; private escrito = new Map<string, string>(); private cierre = 0; private pulsando = false; private minimapa: Minimapa; private material = ''; private placa = 0; private candado = 0; private cerrada = '';
  /** Último aviso contado, y si algo importante cortó la noche acelerada. */
  private avisado: number; private desvelo = false;
  constructor(private aldea: Aldea, private cam: Camara, private gente: Gente, private fantasma: Fantasma, private altura: (e: number, s: number) => number, private anotar: (t: string) => void, private contar: (que: string) => void, private grafs: Graficos, private alCambiarGraficos: () => void) {
    this.avisado = aldea.avisos[aldea.avisos.length - 1]?.numero ?? 0; this.minimapa = new Minimapa(pedir('minimapa') as HTMLCanvasElement, aldea, cam, () => { pedir('mapa').hidden = true; });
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
    else if (que === 'persona') this.mostrar(Number(x));
    else if (que === 'cerrar') this.elegir(null);
    else if (que === 'opciones') { pedir('opciones').hidden = !pedir('opciones').hidden; this.elegir(null); }
    else if (que === 'estilo') { this.vestir(x); try { localStorage.setItem(LUGAR_ESTILO, x); } catch { /* sin permiso */ } }
    else if (que === 'graficos') { this.grafs.elegir(x); this.alCambiarGraficos(); }
    else if (que === 'estacion') this.placa = this.placa > Date.now() ? 0 : Date.now() + 2500;
    else if (que === 'mapa') { const m = pedir('mapa'); m.hidden = !m.hidden; if (!m.hidden) { this.elegir(null); this.seccion = this.grupo = null; pedir('opciones').hidden = true; this.minimapa.abrir(); } }
    else if (que === 'reserva') { this.grupo = this.grupo === x ? null : x; this.material = ''; }
    else if (que === 'barra') { this.plegada = !this.plegada; this.seccion = null; }
    else if (que === 'gente') { this.lista = !this.lista; this.seccion = null; }
    else if (que === 'material') this.material = this.material === x ? '' : x;
    else if (que === 'problema') this.irAlProblema(x);
    else if (que === 'seccion') { const s = SECCIONES.find((z) => z.clave === x)!; if (s.falta) { this.seccion = null; this.cerrada = x; this.candado = Date.now() + 2000; } else { this.seccion = this.seccion === x ? null : x; this.lista = false; this.elegido = this.edificio = null; } }
    else if (que === 'otra') this.alEmpezarOtra();
    else if (que === 'poner') this.empezarAColocar(x);
    else if (que === 'girar' && this.puesto) this.mover(this.puesto.este, this.puesto.sur, ORIENTACIONES[(ORIENTACIONES.indexOf(this.puesto.orientacion) + 1) % 4]);
    else if (que === 'listo') this.colocar();
    else if (que === 'dejar') this.dejarDeColocar();
    else if (que === 'trabajo') a.ordenar({ tipo: 'trabajo', aldeano: this.elegido!, trabajo: x || null });
    else if (que === 'descanso') a.ordenar({ tipo: 'descanso', aldeano: Number(x) });
    else if (que === 'obra') { const g = a.gente.find((z) => z.id === Number(y))!; a.ordenar(g.trabajo === `construir:${x}` && !(a.horaDeDescanso(g) && g.rutina !== 'trabajar') ? { tipo: 'trabajo', aldeano: g.id, trabajo: null } : { tipo: 'obra', edificio: Number(x), aldeano: g.id }); }
    else if (que === 'socorrer') a.ordenar({ tipo: 'socorrer', aldeano: Number(y), caido: Number(x) });
    else if (que === 'derribar') { if (pregunta !== accion) this.confirmar = accion; else if (a.ordenar({ tipo: 'derribar', edificio: Number(x) })) this.edificio = null; }
    this.ya();
  }
  private correr(v: number) {
    if (v === 0 && this.velocidad === 0) v = this.anterior; // tocar pausa de nuevo sigue como antes
    if (this.velocidad) this.anterior = this.velocidad;
    this.velocidad = v; this.anotar(v ? `velocidad x${v}` : 'pausa');
  }
  private elegir(persona: number | null, edificio: number | null = null) { this.elegido = persona; this.edificio = edificio; this.confirmar = ''; this.lista = false; if (persona !== null || edificio !== null) this.seccion = null; this.ya(); }
  /** Solo para lo que no puede esperar, como una partida dañada. Todo lo demás se ve en los paneles y en los íconos. */
  avisar(texto: string, dura: number) { const c = pedir('aviso'); c.textContent = texto; c.hidden = false; clearTimeout(this.cierre); this.cierre = window.setTimeout(() => { c.hidden = true; }, dura); }
  /** Los avisos de la izquierda: un ícono por cada cosa, con todos los que la tienen. */
  private porIcono(): [string, Problema[]][] { const r = new Map<string, Problema[]>(); for (const p of this.aldea.problemas()) { const i = ICONO[p.clave]; r.set(i, [...(r.get(i) ?? []), p]); } return [...r]; }
  /** Cada toque en el ícono muestra al siguiente. */
  private irAlProblema(icono: string) {
    const l = this.porIcono().find(([i]) => i === icono)?.[1]; if (!l) return;
    const p = l[(l.findIndex((x) => (x.edificio !== undefined ? x.edificio === this.edificio : x.aldeano === this.elegido)) + 1) % l.length], e = this.aldea.edificio(p.edificio);
    if (e) { this.cam.irA(e.este, e.sur); this.elegir(null, e.id); } else if (p.aldeano !== undefined) this.mostrar(p.aldeano);
  }
  /** Elige a alguien y lleva la vista hasta ahí. La vista lo acompaña mientras siga elegido. */
  private mostrar(id: number) {
    this.elegir(id); const g = this.aldea.gente.find((x) => x.id === id);
    if (g) this.cam.seguir(() => (this.elegido !== id ? undefined : this.gente.lugar.get(id) ?? { x: g.este, z: g.sur }));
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
    Object.assign(p, { este, sur, orientacion }, l.evaluar(p.clave, este, sur, orientacion)); this.fantasma.mostrar(p.clave, este, sur, orientacion, !p.motivo, p.despejar.map((id) => l.fuentes[id]), l.proximo);
    this.escribirPuesto();
  }
  /** Vuelve a mostrar lo que se está colocando, si hay algo. */
  remostrar() { const p = this.puesto; if (p) this.mover(p.este, p.sur, p.orientacion); }
  private agarrar(x: number, y: number): ((x: number, y: number) => void) | null {
    const p = this.puesto, d = p && this.cam.enSuelo(x, y); if (!p || !d) return null;
    const t = tipoEdificio(p.clave), c = this.cam.aPantalla(new THREE.Vector3(p.este, this.altura(p.este, p.sur) + 0.5, p.sur)), radio = Math.max(t.ancho, t.alto) / 2 + 0.8;
    if (Math.hypot(d.x - p.este, d.z - p.sur) > radio && Math.hypot(c.x - x, c.y - y) > 48) return null;
    const dx = p.este - d.x, dz = p.sur - d.z; return (nx, ny) => { const q = this.cam.enSuelo(nx, ny); if (q && this.puesto) this.mover(q.x + dx, q.z + dz, this.puesto.orientacion); };
  }
  private colocar() {
    const p = this.puesto; if (!p) return; const { clave, este, sur, orientacion } = p;
    if (!this.aldea.ordenar({ tipo: 'colocar', clave, este, sur, orientacion })) return this.mover(este, sur, orientacion);
    this.dejarDeColocar(); this.elegir(null, this.aldea.edificios[this.aldea.edificios.length - 1].id);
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
    if (e) { this.contar('edificio'); if (g && !e.terminado) { this.aldea.ordenar({ tipo: 'obra', edificio: e.id, aldeano: g.id }); return this.ya(); } return this.elegir(null, e.id); }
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
    const f = cual as Fuente, faena = FAENAS.find((z) => (f.material ? z.material === f.material : z.fuentes.includes(f.tipo)));
    if (g && faena && f.queda) this.aldea.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: faena.clave, fuente: f.id });
    this.ya();
  }
  /** El edificio que está bajo el dedo, contando que tiene altura. */
  private edificioEn(x: number, y: number): Edificio | undefined {
    for (const sube of [0, 0.7, 1.4]) { const d = this.cam.enSuelo(x, y, sube), e = d && this.aldea.edificios.find((o) => (!sube || tipoEdificio(o.clave).alto > 2) && Math.abs(d.x - o.este) < o.ancho / 2 + 0.3 && Math.abs(d.z - o.sur) < o.alto / 2 + 0.3); if (e) return e; }
    return undefined;
  }

  // --- Lo que se muestra ---
  private poner(id: string, html: string) { if (this.escrito.get(id) !== html) { this.escrito.set(id, html); pedir(id).innerHTML = html; } }
  /** Si pasó algo importante mientras dormían, la noche vuelve a la velocidad elegida. No se muestra ningún cartel: avisan los íconos del costado. */
  private contarAvisos() {
    if (!this.aldea.todosDuermen()) this.desvelo = false;
    const nuevos = this.aldea.avisos.filter((v) => v.numero > this.avisado); if (!nuevos.length) return; this.avisado = nuevos[nuevos.length - 1].numero;
    if (nuevos.some((v) => v.importante)) this.desvelo = true;
  }
  /** Los textos se renuevan cuatro veces por segundo, y solo si cambiaron. */
  actualizar(ms: number) {
    this.espera += ms; if (this.espera < 250) return; this.espera = 0; this.contarAvisos(); if (!pedir('mapa').hidden) this.minimapa.dibujar();
    if (this.pulsando && ms < 1e4) return;
    if (this.elegido !== null && !this.aldea.gente.some((x) => x.id === this.elegido)) this.elegido = null; // murió
    if (this.aldea.terminada) this.final();
    const al = this.aldea, f = fechaDe(al.tick), elegidos = this.elegido !== null || this.edificio !== null;
    if (this.edificio !== null && !al.edificio(this.edificio)) this.edificio = null;
    pedir('construir').hidden = !!this.puesto; pedir('gente').hidden = !this.lista; pedir('avisos').hidden = this.lista; pedir('colocar').hidden = !this.puesto; pedir('panel').hidden = !elegidos || !!this.puesto;
    if (this.puesto) this.mover(this.puesto.este, this.puesto.sur, this.puesto.orientacion);
    this.poner('datos', boton('gente', `<span class="retrato">${ico('gente', 34)}</span><b>${al.gente.length}</b>`, this.lista ? 'si' : '', ' aria-label="Gente de la aldea"'));
    // Lo guardado va por grupos, uno por medallón. Con el borde rojo avisa que algo está lleno o que queda poca comida.
    const tope = al.capacidad(), del = (g: string) => MATERIALES.filter((m) => (m.grupo ?? GRUPOS[0].clave) === g), poco = al.diasDeComida() < 0.7;
    const medallas = GRUPOS.map((g) => { const l = del(g.clave), mal = l.some((m) => al.guardado(m.clave) >= tope) || (poco && l.some((m) => m.alimento)); return boton(`reserva:${g.clave}`, ico(g.clave, 29), `medalla${this.grupo === g.clave ? ' si' : ''}${mal ? ' poco' : ''}`, ` aria-label="${g.nombre}"`); }), medio = Math.ceil(medallas.length / 2);
    this.poner('medallas1', medallas.slice(0, medio).join('')); this.poner('medallas2', medallas.slice(medio).join('')); pedir('reserva').hidden = !this.grupo;
    if (this.grupo) { const m = this.material && material(this.material); this.poner('reserva-nombre', m ? `${m.nombre}: ${al.guardado(m.clave)} de ${tope}${m.alimento ? ` · ${al.diasDeComida().toFixed(1).replace('.', ',')} días` : ''}` : GRUPOS.find((g) => g.clave === this.grupo)!.nombre); this.poner('cosas', del(this.grupo).map((m) => { const n = al.guardado(m.clave); return boton(`material:${m.clave}`, `${ico(m.clave, 24)}<b>${n}</b>`, `${n >= tope ? 'lleno' : ''}${this.material === m.clave ? ' si' : ''}`, ` aria-label="${m.nombre}"`); }).join('')); }
    pedir('barra-obras').hidden = this.plegada; this.poner('pestana', ico('martillo', 20)); this.poner('cerrar-opciones', ico('mal', 15)); if (!pedir('opciones').hidden) { this.poner('graficos', OPCIONES.map((o) => boton(`graficos:${o.clave}`, o.nombre, o === this.grafs.opcion ? 'si' : '')).join('')); } this.poner('ver-mapa', ico('mapa', 26));
    const estacion = this.mirando() ?? f.estacion; this.poner('estacion-nombre', `${ESTACIONES[estacion].nombre}${this.placa > Date.now() ? `, día ${f.dia} de ${calendario.diasPorEstacion}` : ''}`); this.arco(f, estacion);
    this.poner('tiempo', `${[0, ...VELOCIDADES].map((v, i) => boton(`v:${v}`, i ? ico(`andar${i}`, 21) : ico('pausa', 16), v === this.velocidad ? 'si' : '', ` aria-label="${v ? `Velocidad ${v}` : 'Pausa'}"`)).join('')}${boton('opciones', ico('engranaje', 20), '', ' aria-label="Opciones"')}`);
    pedir('noche').hidden = this.ritmo === this.velocidad; this.poner('noche', ico('descanso', 18));
    this.poner('avisos', this.porIcono().map(([i, l]) => boton(`problema:${i}`, `${ico(i, 21)}${l.length > 1 ? `<i>${l.length}</i>` : ''}`, l.some((p) => p.grave) ? 'poco' : '', ` aria-label="${l.map((p) => p.texto).join('. ')}"`)).join(''));
    if (this.lista) this.poner('gente', al.gente.map((g) => boton(`persona:${g.id}`, `<b>${g.nombre}</b><small>${al.describir(g)}${g.lleva ? ` (${g.lleva.cantidad})` : ''}</small>`, g.id === this.elegido ? 'si' : '')).join(''));
    this.poner('secciones', SECCIONES.map((s) => boton(`seccion:${s.clave}`, `${ico(s.clave, 33)}${s.falta ? `<i>${ico('candado', 14)}</i>` : ''}`, `${s.falta ? 'cerrada' : ''}${this.seccion === s.clave ? ' si' : ''}`, ` aria-label="${s.nombre}"`)).join(''));
    const s = SECCIONES.find((x) => x.clave === this.seccion); this.poner('rotulo', this.candado > Date.now() ? `${SECCIONES.find((x) => x.clave === this.cerrada)!.nombre}: más adelante` : s?.nombre ?? 'Construir'); pedir('edificios').hidden = !s;
    if (s) this.poner('edificios', EDIFICIOS.filter((t) => t.seccion === s.clave && !t.alEmpezar).map((t) => boton(`poner:${t.clave}`, `${ico(t.clave, 34)}<span><b>${t.nombre}</b>${this.costo(t.costo)}<small>${t.detalle ?? ''}</small></span>`)).join(''));
    const yo = al.gente.find((x) => x.id === this.elegido); if (yo) this.panelPersona(yo); else if (this.edificio !== null) this.panelEdificio(al.edificio(this.edificio)!);
  }
  /** Se terminó: qué pasó, por qué y hasta dónde llegaron. No se puede volver atrás. */
  private final() {
    const al = this.aldea, f = fechaDe(al.tick), dias = diaDe(al.tick) + (al.inicio ? 1 - diaDe(ATAJOS[al.inicio].dia * TICKS_DIA) : 1), hechos = al.edificios.filter((e) => e.terminado && !tipoEdificio(e.clave).alEmpezar).map((e) => minuscula(tipoEdificio(e.clave).nombre));
    for (const id of ['panel', 'construir', 'colocar', 'gente', 'avisos', 'mapa']) pedir(id).hidden = true; pedir('final').hidden = false;
    this.poner('final', `<div class="caja"><h3>La aldea quedó vacía</h3><p>Duró ${dias} ${dias === 1 ? 'día' : 'días'}. Terminó en ${minuscula(ESTACIONES[f.estacion].nombre)}, el día ${f.dia}.</p>${al.muertes.map((m) => { const x = fechaDe(m.tick); return `<p><b>${m.nombre}</b> murió de ${m.causa}: ${minuscula(ESTACIONES[x.estacion].nombre)}, día ${x.dia}.</p>`; }).join('')}<p>Construyeron: ${hechos.join(', ') || 'nada'}.</p><button id="otra" data-a="otra" class="si ancho">Empezar otra aldea</button></div>`);
  }
  /** Lo que hace el botón del final. */
  alEmpezarOtra: () => void = () => {};
  private costo(c: Cantidades) { return `<em class="costo">${Object.entries(c).map(([m, n]) => `<span class="${this.aldea.guardado(m) < n ? 'falta' : ''}">${ico(m, 18)}${n}</span>`).join('')}</em>`; }
  /** El arco de la estación: una marca por día y una flecha que avanza hasta el cambio. */
  private arco(f: ReturnType<typeof fechaDe>, estacion: number) {
    const D = calendario.diasPorEstacion, va = (f.dia - 1 + f.hora / 24) / D, punto = (k: number, r: number) => { const g = Math.PI * (1 - k); return `${(44 + Math.cos(g) * r).toFixed(1)},${(42 - Math.sin(g) * r).toFixed(1)}`; };
    const tramo = (k0: number, k1: number, clase: string) => `<path class="${clase}" d="M${punto(k0, 32)} A32,32 0 0 1 ${punto(k1, 32)}"/>`, paso = Math.round(va * 56) / 56;
    this.poner('arco', `<svg class="curva" viewBox="0 0 88 46" width="74" height="39">${tramo(0, 1, 'fondo')}${paso > 0 ? tramo(0, paso, 'hecho') : ''}${Array.from({ length: D - 1 }, (_, i) => `<path class="raya" d="M${punto((i + 1) / D, 27.5)} L${punto((i + 1) / D, 36.5)}"/>`).join('')}<path class="flecha" d="M${punto(paso, 29)} L${punto(paso - 0.045, 42)} L${punto(paso + 0.045, 42)} Z"/></svg>${ico(`arbol${estacion}`, 27)}`);
  }
  /** Solo quién es, qué hace y qué trabajo tiene. Cómo está no se muestra con números: avisan los íconos de la izquierda. */
  private panelPersona(g: Aldeano) {
    if (g.caido) {
      const al = this.aldea, otros = al.gente.filter((x) => !x.caido), que = g.caido.causa === 'frio' ? 'leña' : 'comida', ayuda = otros.find((x) => x.socorre === g.id);
      this.poner('panel', `<h3>${g.nombre}, ${g.edad} años</h3>${boton('cerrar', ico('mal', 18), 'cerrar', ' aria-label="Cerrar"')}<p class="malo">${al.describir(g)}</p><p>${ayuda ? `${ayuda.nombre}: ${minuscula(al.describir(ayuda))}` : otros.length ? `Hay que llevarle ${que} antes de que pase un día. ¿Quién va?` : 'No queda nadie que pueda ayudar.'}</p><div class="grilla">${otros.map((x) => boton(`socorrer:${g.id}:${x.id}`, `${ico(g.caido!.causa === 'frio' ? 'lena' : 'hambre', 20)}${x.nombre}`, x.socorre === g.id ? 'si' : '')).join('')}</div>`); return;
    }
    const al = this.aldea, faltan = al.edificios.filter((e) => !e.terminado);
    const noche = !al.horaDeDescanso(g) ? '' : g.desvelo ? boton(`descanso:${g.id}`, `${ico('descanso', 18)}Que descanse`, 'ancho') : '<small>Es hora de descansar. Si le das un trabajo, lo hace igual.</small>';
    this.poner('panel', `<h3>${g.nombre}, ${g.edad} años</h3>${boton('cerrar', ico('mal', 18), 'cerrar', ' aria-label="Cerrar"')}<p>${al.describir(g)}</p>
      <div class="grilla">${FAENAS.map((f) => boton(`trabajo:${f.clave}`, `${ico(f.material, 22)}${f.corto}`, g.trabajo === f.clave ? 'si' : '')).join('')}${faltan.map((e) => boton(`obra:${e.id}:${g.id}`, `${ico('trabajo', 22)}${tipoEdificio(e.clave).nombre.split(' ')[0]}`, g.trabajo === `construir:${e.id}` ? 'si' : '')).join('')}${boton('trabajo:', 'Dejar libre', g.trabajo === null ? 'si' : '')}</div>${noche}`);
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
    const fuego = t.fuego ? `<p>${e.prendido ? (e.lena >= al.gastoAhora() ? `Encendida. Leña para unas ${Math.round(e.lena / al.gastoAhora())} horas` : 'Encendida. <span class="malo">Casi no le queda leña</span>') : 'Apagada. Se prende al llevarle leña'}</p>` : '';
    this.poner('panel', `${cabeza}<small>${t.detalle ?? ''}</small>${fuego}${guarda}${duermen}${quitar || '<small>No se puede derribar: es el único lugar para guardar.</small>'}`);
  }
}
