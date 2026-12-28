import datos from '../datos/graficos.json';

export interface Opcion { clave: string; nombre: string; /** Puntos de la pantalla que mide cada píxel. Sin esto, son los gráficos mejorados. */ punto?: number; trabajo: string }
/** Cuánto trabaja el teléfono: tamaño de las sombras, cuánto pasto, hasta dónde se ven los árboles con detalle, reflejos y, sin píxeles, finura y bordes. */
export interface Trabajo { clave: string; sombra: number; pasto: number; detalle: number[]; reflejo: number; punto: number; suavizado: number; /** Río y árboles detallados. */ fino: boolean }
export const OPCIONES: Opcion[] = datos.opciones; const TRABAJO: Trabajo[] = datos.trabajo, LUGAR = 'survival-graficos', VIEJO = 'aldea-graficos';
/** Lo que se guardaba cuando estilo y calidad se elegían por separado. */
const vieja = (g: { estilo?: string; calidad?: string }) => g.estilo === 'realista' ? (g.calidad === 'ultra' ? 'ultra' : 'alto') : g.estilo && ({ bajo: 'muy-bajo', medio: 'bajo', alto: 'medio' } as Record<string, string>)[g.estilo];

/** Lo que eligió quien juega. Es de este teléfono, no de la partida. */
export class Graficos {
  opcion: Opcion; private fila: number; /** Si lo eligió a mano: entonces no se cambia solo. */ elegido = false;
  constructor(consulta: URLSearchParams) {
    let g: { opcion?: string; estilo?: string; calidad?: string } = {}; try { g = JSON.parse(localStorage.getItem(LUGAR) ?? localStorage.getItem(VIEJO) ?? '{}') ?? {}; } catch { /* sin permiso o dañado */ }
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

/** Cuánto más grueso se dibuja para no perder fluidez: 1 es lo elegido y 1,6 lo máximo. Baja rápido y sube despacio, para no ir y venir. */
export class Alivio {
  cuanto = 1; private suma = 0; private n = 0; private firme = 0; private antes = 0; private espera = 0; private previo = 1;
  empezar() { this.cuanto = 1; this.suma = this.n = this.firme = this.antes = this.espera = 0; }
  /** Recibe cuánto tardó cada cuadro. Verdadero si hay que cambiar el tamaño del dibujo. */
  cuadro(ms: number): boolean {
    if (ms > 200) return false; // volvió de otra aplicación
    this.suma += ms; if (++this.n < 45) return false; const medio = this.suma / this.n; this.suma = this.n = 0;
    // Si achicar no sirvió, el límite es otro, como el ahorro de batería: se vuelve atrás y no se insiste por un rato.
    if (this.antes) { const sirvio = medio < this.antes * 0.96; this.antes = 0; if (!sirvio) { this.cuanto = this.previo; this.espera = 60; return true; } }
    if (this.espera) { this.espera--; return false; }
    // Cuanto más lejos está de llegar, más grande es el paso: así no se pasa un rato entero a los tirones.
    if (medio > 23 && this.cuanto < 1.59) { this.previo = this.cuanto; this.cuanto = Math.min(1.6, this.cuanto * Math.min(1.3, Math.max(1.12, Math.sqrt(medio / 22)))); this.antes = medio; this.firme = -12; return true; }
    if (medio < 17.6 && this.cuanto > 1 && ++this.firme > 8) { this.cuanto = Math.max(1, this.cuanto / 1.12); this.firme = 0; return true; }
    return false;
  }
}
