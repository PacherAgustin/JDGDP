// Un jugador automático para la aldea en tiempo real: da las órdenes que daría una persona tranquila y mide el ritmo.
import { Aldea, EDIFICIOS, FAENAS, Orientacion, TICKS, tipoEdificio, VELOCIDAD_NOCHE } from '../src/sim/aldea';
import { Azar } from '../src/sim/azar';
import { fechaDe } from '../src/sim/reloj';
import datosMapa from '../src/datos/mapa.json';

const ORIENTACIONES: Orientacion[] = ['sur', 'este', 'oeste', 'norte'];
/** Todo lo que existe de un material y ya se juntó: guardado, en las manos, en las pilas y puesto en las obras. */
export const juntado = (a: Aldea, m: string): number => a.guardado(m) + a.gente.reduce((n, g) => n + (g.lleva?.material === m ? g.lleva.cantidad : 0) + (g.vianda?.material === m ? g.vianda.cantidad : 0), 0)
  + a.fuentes.reduce((n, f) => n + (f.tipo === 'pila' && !f.fuera && f.material === m ? f.queda : 0), 0) + a.edificios.reduce((n, e) => n + (e.puesto[m] ?? 0), 0);

export class Jugador {
  private az: Azar; private obra: number | null = null;
  /** Momentos en que hubo algo para decidir, en segundos reales a x1 con la noche acelerada. */
  readonly decisiones: number[] = [0];
  private reloj = 0; private vistos = new Set<string>(); private aviso = 0;
  constructor(readonly a: Aldea, private plan: string[], semilla = 1) { this.az = new Azar(semilla); }
  /** Avanza un segundo de juego y decide. */
  segundo() {
    const a = this.a; this.reloj += a.todosDuermen() ? 1 / VELOCIDAD_NOCHE : 1;
    for (let i = 0; i < TICKS; i++) a.avanzar();
    // Algo para decidir: un problema nuevo o un aviso.
    const ahora = new Set(a.problemas().filter((p) => p.clave !== 'hambre' || p.grave).map((p) => `${p.clave}${p.edificio ?? ''}${p.aldeano ?? ''}`)), ultimo = a.avisos[a.avisos.length - 1]?.numero ?? 0;
    if ([...ahora].some((k) => !this.vistos.has(k)) || ultimo !== this.aviso) this.anotar();
    this.vistos = ahora; this.aviso = ultimo;
    if (Math.round(a.tick / TICKS) % 4 === 0) this.pensar();
  }
  private anotar() { if (this.reloj - this.decisiones[this.decisiones.length - 1] > 1) this.decisiones.push(this.reloj); }
  /** La espera más larga sin nada para decidir, en segundos reales a x1, hasta el momento dado o hasta el final. */
  espera(hasta = Infinity): number { const l = [...this.decisiones.filter((x) => x < hasta), Math.min(this.reloj, hasta)]; return Math.max(...l.slice(1).map((x, i) => x - l[i])); }
  private ordenar(id: number, trabajo: string | null) { const g = this.a.gente[id]; if (g.trabajo === trabajo) return; if (trabajo?.startsWith('construir:')) this.a.ordenar({ tipo: 'obra', edificio: Number(trabajo.slice(10)), aldeano: id }); else this.a.ordenar({ tipo: 'trabajo', aldeano: id, trabajo }); this.anotar(); }

  private pensar() {
    const a = this.a; if (a.todosDuermen()) return;
    let e = a.edificio(this.obra); if (e?.terminado) { this.obra = null; e = undefined; }
    if (!e && this.plan.length && this.colocar(this.plan[0])) { this.plan.shift(); e = a.edificio(this.obra); }
    const poca = a.diasDeComida() < 0.9, mucha = a.diasDeComida() > 1.6 || a.guardado('bayas') >= a.capacidad() - 4;
    a.gente.forEach((g, id) => {
      const come = g.trabajo === 'comida', otro = a.gente.some((x) => x !== g && x.trabajo === 'comida');
      if (come ? !mucha : poca && !otro) return this.ordenar(id, 'comida');
      this.ordenar(id, e ? this.paraLaObra(e.id, g.id) : this.masEscaso());
    });
  }
  /** Primero despejar; después juntar lo que falte, sin cambiar a mitad de camino, y al final construir. */
  private paraLaObra(id: number, quien: number): string {
    const a = this.a, e = a.edificio(id)!, actual = a.gente[quien].trabajo, falta = Object.entries(tipoEdificio(e.clave).costo).filter(([m, n]) => juntadoPara(a, id, m) < n).map(([m]) => m);
    if (e.despejar.length || !falta.length) return `construir:${id}`;
    const f = FAENAS.find((x) => x.clave === actual); if (f && falta.includes(f.material)) return f.clave;
    const libre = falta.find((m) => !a.gente.some((g) => FAENAS.find((x) => x.clave === g.trabajo)?.material === m)) ?? falta[0];
    return FAENAS.find((x) => x.material === libre)!.clave;
  }
  private masEscaso(): string | null {
    const a = this.a, l = FAENAS.filter((f) => f.clave !== 'comida' && a.guardado(f.material) < a.capacidad() - 4).sort((x, y) => a.guardado(x.material) - a.guardado(y.material)); return l[0]?.clave ?? null;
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
    if (![g.este, g.sur, g.saciedad, g.descanso].every(Number.isFinite)) mal.push(`${g.nombre} con un número inválido`);
    if (Math.hypot(g.este - g.antesEste, g.sur - g.antesSur) > 0.2) mal.push(`${g.nombre} pegó un salto`);
    if (g.lleva && (g.lleva.cantidad < 1 || g.lleva.cantidad > 4)) mal.push(`${g.nombre} lleva ${g.lleva.cantidad}`);
    if (g.saciedad < 0 || g.saciedad > 100) mal.push(`saciedad ${g.saciedad}`);
  }
  for (const e of a.edificios) for (const [m, n] of Object.entries(e.guarda)) if (n < 0 || !Number.isInteger(n) || n > (tipoEdificio(e.clave).capacidad ?? 0)) mal.push(`${e.clave} guarda ${n} de ${m}`);
  for (const f of a.fuentes) if (f.queda < 0 || !Number.isInteger(f.queda) || f.queda > f.total) mal.push(`${f.tipo} ${f.id} con ${f.queda} de ${f.total}`);
  return mal;
}
export const resumen = (a: Aldea) => { const f = fechaDe(a.tick); return `${EDIFICIOS.filter((t) => !t.alEmpezar).map((t) => `${t.clave} ${a.edificios.filter((e) => e.clave === t.clave && e.terminado).length}`).join(', ')} · ${f.estacion}/${f.dia}`; };
