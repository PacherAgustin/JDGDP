import datos from '../datos/graficos.json';

export interface Estilo { clave: string; nombre: string; /** Puntos de la pantalla que mide cada píxel. Sin esto, es el realista. */ punto?: number }
/** Cuánto trabaja el teléfono: tamaño de las sombras, cuánto pasto, hasta dónde se ven los árboles con detalle, reflejos y, en el realista, finura y bordes. */
export interface Calidad { clave: string; nombre: string; sombra: number; pasto: number; detalle: number[]; reflejo: number; punto: number; suavizado: number }
export const ESTILOS_DIBUJO: Estilo[] = datos.estilos, CALIDADES: Calidad[] = datos.calidades;
const LUGAR = 'aldea-graficos';

/** Lo que eligió quien juega. Es de este teléfono, no de la partida. */
export class Graficos {
  estilo: Estilo; calidad: Calidad; /** Si lo eligió a mano: entonces no se cambia solo. */ elegido = false;
  constructor(consulta: URLSearchParams) {
    let g: { estilo?: string; calidad?: string } = {}; try { g = JSON.parse(localStorage.getItem(LUGAR) ?? '{}') ?? {}; this.elegido = !!g.calidad; } catch { /* sin permiso o dañado */ }
    if (consulta.has('calidad') || consulta.has('pixel')) this.elegido = true; // en las pruebas queda fija
    const uno = <T extends { clave: string }>(l: T[], ...claves: (string | null | undefined)[]) => claves.map((k) => l.find((x) => x.clave === k)).find((x) => x)!;
    this.estilo = uno(ESTILOS_DIBUJO, consulta.get('estilo'), g.estilo, datos.alEmpezar.estilo); this.calidad = uno(CALIDADES, consulta.get('calidad'), g.calidad, datos.alEmpezar.calidad);
  }
  get realista(): boolean { return !this.estilo.punto; }
  /** Cuántos píxeles de la pantalla mide cada uno del dibujo. */
  grosor(densidad: number): number { return this.realista ? Math.max(1, this.calidad.punto * densidad) : Math.max(1, Math.round(this.estilo.punto! * densidad)); }
  elegir(que: 'dibujo' | 'calidad', clave: string) {
    if (que === 'dibujo') this.estilo = ESTILOS_DIBUJO.find((x) => x.clave === clave) ?? this.estilo; else { this.calidad = CALIDADES.find((x) => x.clave === clave) ?? this.calidad; this.elegido = true; }
    try { localStorage.setItem(LUGAR, JSON.stringify({ estilo: this.estilo.clave, ...(this.elegido ? { calidad: this.calidad.clave } : {}) })); } catch { /* sin permiso */ }
  }
  /** Un escalón menos de calidad. Falso si ya está en el último. */
  bajar(): boolean { const i = CALIDADES.indexOf(this.calidad); if (!i) return false; this.calidad = CALIDADES[i - 1]; return true; }
  get texto(): string { return `${this.estilo.nombre}, ${this.calidad.nombre.toLowerCase()}`; }
}
