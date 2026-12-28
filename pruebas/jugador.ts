// Un jugador automático para la aldea en tiempo real: da las órdenes que daría una persona tranquila y mide el ritmo.
import { Aldea, EDIFICIOS, FAENAS, Orientacion, TICKS, tipoEdificio, VELOCIDAD_NOCHE } from '../src/sim/aldea';
import { Azar } from '../src/sim/azar';
import { fechaDe, TICKS_DIA, TICKS_HORA } from '../src/sim/reloj';
import datosMapa from '../src/datos/mapa.json';

const ORIENTACIONES: Orientacion[] = ['sur', 'este', 'oeste', 'norte'];
/** Todo lo que existe de un material y ya se juntó: guardado, en las manos, en las pilas y puesto en las obras. */
export const juntado = (a: Aldea, m: string): number => a.guardado(m) + a.gente.reduce((n, g) => n + (g.lleva?.material === m ? g.lleva.cantidad : 0) + (g.vianda?.material === m ? g.vianda.cantidad : 0), 0)
  + a.fuentes.reduce((n, f) => n + (f.tipo === 'pila' && !f.fuera && f.material === m ? f.queda : 0), 0) + a.edificios.reduce((n, e) => n + (e.puesto[m] ?? 0), 0);

/** Formas de jugar, para comparar. Las reservas están en días de comida y en maderas. */
export interface Estilo { nombre: string; plan: string[]; comida: [number, number]; lena: number; /** Desde qué día del año junta leña de reserva. */ desde: number; pesca: boolean; socorre: boolean; /** Deja de dar órdenes desde este día. */ hasta?: number }
const TODO = ['fogata', 'refugio', 'almacen'];
export const ESTILOS: Estilo[] = [
  { nombre: 'Precavida', plan: TODO, comida: [2, 5], lena: 40, desde: 12, pesca: true, socorre: true },
  { nombre: 'Común', plan: TODO, comida: [0.9, 1.6], lena: 15, desde: 18, pesca: true, socorre: true },
  { nombre: 'Común, sin almacén', plan: ['fogata', 'refugio'], comida: [0.9, 1.6], lena: 15, desde: 18, pesca: true, socorre: true },
  { nombre: 'Común, sin refugio', plan: ['fogata', 'almacen'], comida: [0.9, 1.6], lena: 15, desde: 18, pesca: true, socorre: true },
  { nombre: 'A último momento', plan: TODO, comida: [0.2, 0.8], lena: 4, desde: 21, pesca: true, socorre: true },
  { nombre: 'No pesca', plan: TODO, comida: [2, 5], lena: 40, desde: 12, pesca: false, socorre: true },
  { nombre: 'Se olvida de la leña', plan: TODO, comida: [0.9, 1.6], lena: 0, desde: 99, pesca: true, socorre: true },
  { nombre: 'Sin fogata', plan: ['refugio', 'almacen'], comida: [0.9, 1.6], lena: 0, desde: 99, pesca: true, socorre: true },
  { nombre: 'Deja sola la aldea en otoño', plan: TODO, comida: [0.9, 1.6], lena: 15, desde: 12, pesca: true, socorre: false, hasta: 17 },
  { nombre: 'No junta comida', plan: TODO, comida: [-1, -1], lena: 15, desde: 18, pesca: false, socorre: false },
];

export class Jugador {
  private az: Azar; private obra: number | null = null;
  /** Momentos en que hubo algo para decidir, en segundos reales a x1 con la noche acelerada. */
  readonly decisiones: number[] = [0];
  private reloj = 0; private vistos = new Set<string>(); private aviso = 0;
  private plan: string[]; caidas = 0; salvados = 0; private contado: number;
  constructor(readonly a: Aldea, plan: string[] | Estilo, semilla = 1) { this.az = new Azar(semilla); this.estilo = Array.isArray(plan) ? { ...ESTILOS[1], plan } : plan; this.plan = [...this.estilo.plan]; this.contado = a.avisos[a.avisos.length - 1]?.numero ?? 0; }
  readonly estilo: Estilo;
  /** Avanza un segundo de juego y decide. */
  segundo() {
    const a = this.a; this.reloj += a.todosDuermen() ? 1 / VELOCIDAD_NOCHE : 1;
    for (let i = 0; i < TICKS; i++) a.avanzar();
    // Algo para decidir: un problema nuevo o un aviso.
    const ahora = new Set(a.problemas().filter((p) => (p.clave !== 'hambre' && p.clave !== 'frio') || p.grave).map((p) => `${p.clave}${p.edificio ?? ''}${p.aldeano ?? ''}`)), ultimo = a.avisos[a.avisos.length - 1]?.numero ?? 0;
    if ([...ahora].some((k) => !this.vistos.has(k)) || ultimo !== this.aviso) this.anotar();
    for (const v of a.avisos) if (v.numero > this.contado) { if (v.clave === 'caido') this.caidas++; if (v.clave === 'salvado') this.salvados++; } this.contado = Math.max(this.contado, ultimo);
    this.vistos = ahora; this.aviso = ultimo;
    if (Math.round(a.tick / TICKS) % 4 === 0) this.pensar();
  }
  private anotar() { if (this.reloj - this.decisiones[this.decisiones.length - 1] > 1) this.decisiones.push(this.reloj); }
  /** La espera más larga sin nada para decidir, en segundos reales a x1, hasta el momento dado o hasta el final. */
  espera(hasta = Infinity): number { const l = [...this.decisiones.filter((x) => x < hasta), Math.min(this.reloj, hasta)]; return Math.max(...l.slice(1).map((x, i) => x - l[i])); }
  private ordenar(id: number, trabajo: string | null) { const g = this.a.gente.find((x) => x.id === id)!; if (g.trabajo === trabajo) return; if (trabajo?.startsWith('construir:')) this.a.ordenar({ tipo: 'obra', edificio: Number(trabajo.slice(10)), aldeano: id }); else this.a.ordenar({ tipo: 'trabajo', aldeano: id, trabajo }); this.anotar(); }

  private pensar() {
    const a = this.a, st = this.estilo, dia = Math.floor((a.tick + 7 * TICKS_HORA) / TICKS_DIA); if (st.hasta !== undefined && dia >= st.hasta) return;
    const mal = st.socorre ? a.gente.find((g) => g.caido) : undefined, quien = mal && a.gente.find((g) => !g.caido);
    if (mal && quien) { if (quien.socorre !== mal.id) { a.ordenar({ tipo: 'socorrer', aldeano: quien.id, caido: mal.id }); this.anotar(); } return; }
    if (a.todosDuermen()) return;
    let e = a.edificio(this.obra); if (e?.terminado) { this.obra = null; e = undefined; }
    if (!e && this.plan.length && this.colocar(this.plan[0])) { this.plan.shift(); e = a.edificio(this.obra); }
    const dias = a.diasDeComida(), deComer = this.deComer(), poca = dias < st.comida[0], mucha = dias > st.comida[1] || !deComer || a.guardado(FAENAS.find((f) => f.clave === deComer)!.material) >= a.capacidad() - 4;
    const lena = a.guardado('madera'), falta = dia >= st.desde && lena < Math.min(st.lena, a.capacidad() - 4);
    for (const g of a.gente) {
      if (g.caido || a.horaDeDescanso(g)) continue;
      const come = g.trabajo === 'comida' || g.trabajo === 'pesca', otro = a.gente.some((x) => x !== g && (x.trabajo === 'comida' || x.trabajo === 'pesca'));
      if (come ? !mucha : poca && !otro && !!deComer) { this.ordenar(g.id, deComer!); continue; }
      if (falta && !a.gente.some((x) => x !== g && x.trabajo === 'madera')) { this.ordenar(g.id, 'madera'); continue; }
      this.ordenar(g.id, e ? this.paraLaObra(e.id, g.id) : this.masEscaso());
    }
  }
  /** Bayas mientras haya; después, el río. */
  private deComer(): string | null {
    const a = this.a, hay = (t: string) => a.fuentes.reduce((n, f) => n + (f.tipo === t && !f.fuera ? f.queda : 0), 0);
    if (this.estilo.comida[1] < 0) return null; return hay('arbusto') > 12 && a.guardado('bayas') < a.capacidad() - 4 ? 'comida' : this.estilo.pesca ? 'pesca' : null;
  }
  /** Primero despejar; después juntar lo que falte, sin cambiar a mitad de camino, y al final construir. */
  private paraLaObra(id: number, quien: number): string {
    const a = this.a, e = a.edificio(id)!, actual = a.gente.find((x) => x.id === quien)!.trabajo, falta = Object.entries(tipoEdificio(e.clave).costo).filter(([m, n]) => juntadoPara(a, id, m) < n).map(([m]) => m);
    if (e.despejar.length || !falta.length) return `construir:${id}`;
    const f = FAENAS.find((x) => x.clave === actual); if (f && falta.includes(f.material)) return f.clave;
    const libre = falta.find((m) => !a.gente.some((g) => FAENAS.find((x) => x.clave === g.trabajo)?.material === m)) ?? falta[0];
    return FAENAS.find((x) => x.material === libre)!.clave;
  }
  private masEscaso(): string | null {
    const a = this.a, l = FAENAS.filter((f) => f.clave !== 'comida' && f.clave !== 'pesca' && (f.clave !== 'madera' || this.estilo.lena > 0) && a.guardado(f.material) < a.capacidad() - 4).sort((x, y) => a.guardado(x.material) - a.guardado(y.material)); return l[0]?.clave ?? null;
  }
  private colocar(clave: string): boolean {
    for (let i = 0; i < 60; i++) {
      const g = this.az.entre(0, 6.283), r = this.az.entre(4, 16), este = Math.round((datosMapa.claro.este + Math.cos(g) * r) * 100) / 100, sur = Math.round((datosMapa.claro.sur + Math.sin(g) * r) * 100) / 100, orientacion = ORIENTACIONES[this.az.entero(4)];
      if (this.a.evaluar(clave, este, sur, orientacion).motivo) continue;
      if (!this.a.ordenar({ tipo: 'colocar', clave, este, sur, orientacion })) throw new Error('evaluar y colocar no coinciden');
      this.obra = this.a.edificios[this.a.edificios.length - 1].id; this.anotar(); return true;
    }
    return false;
  }
}
/** Lo que ya está puesto en una obra más lo que se podría llevar. */
const juntadoPara = (a: Aldea, id: number, m: string) => (a.edificio(id)!.puesto[m] ?? 0) + a.guardado(m) + a.gente.reduce((n, g) => n + (g.trabajo === `construir:${id}` && g.lleva?.material === m ? g.lleva.cantidad : 0), 0) + a.fuentes.reduce((n, f) => n + (f.tipo === 'pila' && !f.fuera && f.material === m ? f.queda : 0), 0);

/** Cosas que nunca tienen que pasar. Devuelve la lista de lo que está mal. */
export function revisar(a: Aldea): string[] {
  const mal: string[] = [];
  for (const g of a.gente) {
    if (!a.libre(a.celdaDe(g))) mal.push(`${g.nombre} en un lugar bloqueado: ${a.describir(g)}`);
    if (![g.este, g.sur, g.saciedad, g.descanso, g.calor, g.salud].every(Number.isFinite)) mal.push(`${g.nombre} con un número inválido`);
    if (Math.hypot(g.este - g.antesEste, g.sur - g.antesSur) > 0.2) mal.push(`${g.nombre} pegó un salto`);
    if (g.lleva && (g.lleva.cantidad < 1 || g.lleva.cantidad > 4)) mal.push(`${g.nombre} lleva ${g.lleva.cantidad}`);
    if (g.calor < 0 || g.calor > 100 || g.salud < 0 || g.salud > 100 || (g.salud === 0) !== !!g.caido) mal.push(`${g.nombre}: calor ${g.calor}, salud ${g.salud}`);
    if (g.caido && g.caido.hasta < a.tick) mal.push(`${g.nombre} sigue caído después de su plazo`);
    if (g.saciedad < 0 || g.saciedad > 100) mal.push(`saciedad ${g.saciedad}`);
  }
  for (const e of a.edificios) if (!(e.lena >= 0 && e.lena <= 12)) mal.push(`${e.clave} con ${e.lena} de leña`);
  for (const e of a.edificios) for (const [m, n] of Object.entries(e.guarda)) if (n < 0 || !Number.isInteger(n) || n > (tipoEdificio(e.clave).capacidad ?? 0)) mal.push(`${e.clave} guarda ${n} de ${m}`);
  for (const f of a.fuentes) if (f.queda < 0 || !Number.isInteger(f.queda) || f.queda > f.total) mal.push(`${f.tipo} ${f.id} con ${f.queda} de ${f.total}`);
  return mal;
}
export const resumen = (a: Aldea) => { const f = fechaDe(a.tick); return `${EDIFICIOS.filter((t) => !t.alEmpezar).map((t) => `${t.clave} ${a.edificios.filter((e) => e.clave === t.clave && e.terminado).length}`).join(', ')} · ${f.estacion}/${f.dia}`; };

/** Una partida entera. Devuelve cómo terminó y lo que salió mal, si algo salió mal. */
export function jugar(semilla: number, estilo: Estilo, dias = 28, cada = 7) {
  const a = new Aldea(semilla), j = new Jugador(a, estilo, semilla), mal: string[] = [], ritmo: number[] = []; let antes = 0;
  for (let s = 1; s <= (dias * TICKS_DIA) / TICKS && !a.terminada; s++) {
    j.segundo(); if (s % cada === 0 && mal.length < 5) mal.push(...revisar(a));
    if (s % ((7 * TICKS_DIA) / TICKS) === 0) { const l = j.decisiones.filter((x) => x >= antes); ritmo.push(Math.max(0, ...l.slice(1).map((x, i) => x - l[i])) / 60); antes = j.decisiones[j.decisiones.length - 1]; }
  }
  return { a, j, mal, ritmo, vivos: a.gente.length, dia: Math.floor((a.tick + 7 * TICKS_HORA) / TICKS_DIA) };
}
