import datos from '../datos/graficos.json';

export interface Opcion { clave: string; nombre: string; /** Puntos de la pantalla que mide cada píxel. Sin esto, son los gráficos mejorados. */ punto?: number; trabajo: string }
/** Cuánto trabaja el teléfono: tamaño de las sombras, cuánto pasto, hasta dónde se ven los árboles con detalle, reflejos y, sin píxeles, finura y bordes. */
export interface Trabajo { clave: string; sombra: number; pasto: number; detalle: number[]; reflejo: number; punto: number; suavizado: number }
export const OPCIONES: Opcion[] = datos.opciones; const TRABAJO: Trabajo[] = datos.trabajo, LUGAR = 'aldea-graficos';
/** Lo que se guardaba cuando estilo y calidad se elegían por separado. */
const vieja = (g: { estilo?: string; calidad?: string }) => g.estilo === 'realista' ? (g.calidad === 'ultra' ? 'ultra' : 'alto') : g.estilo && ({ bajo: 'muy-bajo', medio: 'bajo', alto: 'medio' } as Record<string, string>)[g.estilo];

/** Lo que eligió quien juega. Es de este teléfono, no de la partida. */
export class Graficos {
  opcion: Opcion; private fila: number; /** Si lo eligió a mano: entonces no se cambia solo. */ elegido = false;
  constructor(consulta: URLSearchParams) {
    let g: { opcion?: string; estilo?: string; calidad?: string } = {}; try { g = JSON.parse(localStorage.getItem(LUGAR) ?? '{}') ?? {}; } catch { /* sin permiso o dañado */ }
    const l = [consulta.get('graficos'), g.opcion ?? vieja(g)].map((k) => OPCIONES.find((x) => x.clave === k)); this.elegido = l.some((x) => x) || consulta.has('pixel'); // en las pruebas queda fija
    this.opcion = l.find((x) => x) ?? OPCIONES.find((x) => x.clave === datos.alEmpezar)!; this.fila = this.suya();
  }
  private suya(): number { return TRABAJO.findIndex((x) => x.clave === this.opcion.trabajo); }
  get trabajo(): Trabajo { return TRABAJO[this.fila]; }
  /** Sin píxeles y con texturas en todo. */
  get mejorado(): boolean { return !this.opcion.punto; }
  /** Cuántos píxeles de la pantalla mide cada uno del dibujo. */
  grosor(densidad: number): number { return this.mejorado ? Math.max(1, this.trabajo.punto * densidad) : Math.max(1, Math.round(this.opcion.punto! * densidad)); }
  elegir(clave: string) {
    this.opcion = OPCIONES.find((x) => x.clave === clave) ?? this.opcion; this.fila = this.suya(); this.elegido = true;
    try { localStorage.setItem(LUGAR, JSON.stringify({ opcion: this.opcion.clave })); } catch { /* sin permiso */ }
  }
  /** Un escalón menos de trabajo, con el mismo aspecto. Falso si ya está en el último. */
  bajar(): boolean { if (!this.fila) return false; this.fila--; return true; }
  get texto(): string { return `${this.opcion.nombre}${this.fila === this.suya() ? '' : ` aliviado a ${this.trabajo.clave}`}`; }
}
