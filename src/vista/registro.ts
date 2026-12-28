import type { Aldea, Orden, Orientacion } from '../sim/aldea';

declare const __VERSION__: string;
const LUGAR = 'aldea-registro', TOPE = 60;
export interface Cuadro { ms: number; cpu: number; sombras: boolean; reflejo: boolean; ticks: number; movio: boolean; zoom: number; triangulos: number }

/** Una orden en pocas letras, y de vuelta. */
export const escribirOrden = (o: Orden): string => o.tipo === 'colocar' ? `poner:${o.clave}:${o.este}:${o.sur}:${o.orientacion}` : o.tipo === 'derribar' ? `derribar:${o.edificio}` : o.tipo === 'descanso' ? `${o.aldeano}:descanso` : o.tipo === 'obra' ? `${o.aldeano}:obra:${o.edificio}` : o.tipo === 'socorrer' ? `${o.aldeano}:socorrer:${o.caido}` : `${o.aldeano}:${o.trabajo ?? 'libre'}${o.fuente === undefined ? '' : `:${o.fuente}`}`;
export function leerOrden(t: string): Orden {
  const [a, b, c, d, e] = t.split(':');
  if (a === 'poner') return { tipo: 'colocar', clave: b, este: Number(c), sur: Number(d), orientacion: e as Orientacion };
  if (a === 'derribar') return { tipo: 'derribar', edificio: Number(b) };
  if (b === 'descanso') return { tipo: 'descanso', aldeano: Number(a) };
  if (b === 'socorrer') return { tipo: 'socorrer', aldeano: Number(a), caido: Number(c) };
  return b === 'obra' ? { tipo: 'obra', edificio: Number(c), aldeano: Number(a) } : { tipo: 'trabajo', aldeano: Number(a), trabajo: b === 'libre' ? null : b, ...(c ? { fuente: Number(c) } : {}) };
}
/** Cómo está la aldea, en texto. También lo usa herramientas/repetir-registro.ts para comparar. */
export function partida(a: Aldea): string[] {
  return [`partida: semilla ${a.semilla}, tick ${a.tick}${a.inicio ? `, inicio ${a.inicio}` : ''}, edificios ${a.edificios.map((e) => `${e.id} ${e.clave}@${e.este},${e.sur} ${e.terminado ? 'listo' : `${Math.round(e.avance * 100)}%`} ${JSON.stringify(e.guarda)}${a.tipo(e).fuego ? ` leña ${e.lena.toFixed(1)}` : ''}`).join('; ')}`,
    ...a.muertes.map((m) => `  murió ${m.nombre}, tick ${m.tick}: ${m.causa}`),
    ...a.gente.map((g) => `  ${g.id} ${g.nombre} (${g.este.toFixed(1)}, ${g.sur.toFixed(1)}) ${a.describir(g)}${g.lleva ? `, lleva ${g.lleva.cantidad} ${g.lleva.material}` : ''}, hambre ${g.saciedad.toFixed(0)}, calor ${g.calor.toFixed(0)}, salud ${g.salud.toFixed(0)}, descanso ${g.descanso}, ${Object.entries(g.habilidades).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(' ')}`)];
}

/**
 * Anota lo que pasa para poder revisarlo después: errores, tirones, medición y órdenes.
 * Con la semilla y las órdenes se repite la partida exacta. No guarda datos personales ni manda nada solo.
 */
export class Registro {
  private inicio = performance.now(); private eventos: string[] = []; private tirones: { peso: number; texto: string }[] = [];
  private minutos: string[] = []; private min = { n: 0, ms: 0, peor: 0, lentos: 0 }; private causas: Record<string, number> = {};
  private aparato: () => string[] = () => []; private antes: Cuadro[] = []; private toques: Record<string, number> = {};
  /** Cuadros y tiempo según la distancia de la cámara, quieta o moviéndose. */
  private zonas = ['cerca', 'media', 'lejos'].map((nombre) => ({ nombre, quieta: { n: 0, ms: 0 }, moviendo: { n: 0, ms: 0 } })); private mediciones: string[] = []; private anterior = ''; private quietos = new Map<number, { x: number; y: number; desde: number }>();
  private listo = false; private avisados = new Set<string>();
  constructor(private aldea: () => Aldea | null) {
    addEventListener('error', (e) => this.error(`${e.message} @${(e.filename ?? '').split('/').pop()}:${e.lineno}:${e.colno}`));
    addEventListener('unhandledrejection', (e) => this.error(`promesa: ${e.reason?.message ?? e.reason}`));
    for (const k of ['error', 'warn'] as const) { const real = console[k].bind(console); console[k] = (...a: unknown[]) => { real(...a); this.error(`${k}: ${a.map(String).join(' ').slice(0, 300)}`); }; }
    document.addEventListener('visibilitychange', () => { this.evento(document.hidden ? 'página oculta' : 'página visible'); this.guardar(!document.hidden); });
    addEventListener('pagehide', () => this.guardar(false));
    try {
      const v = JSON.parse(localStorage.getItem(LUGAR) ?? 'null') as { abierta: boolean; texto: string } | null;
      if (v?.abierta) this.anterior = v.texto; // la vez pasada no llegó a cerrarse bien
    } catch { /* sin permiso para guardar: no pasa nada */ }
    setInterval(() => this.guardar(true), 10000);
  }
  private hora(): string { const s = Math.round((performance.now() - this.inicio) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  evento(texto: string) { this.eventos.push(`${this.hora()} ${texto}`); if (this.eventos.length > TOPE) this.eventos.splice(5, 1); }
  /** Cada error distinto se anota una sola vez, para que uno que se repite no tape a los demás. */
  error(texto: string) { const k = texto.slice(0, 80); if (this.avisados.has(k) || this.avisados.size > 25) return; this.avisados.add(k); this.evento(`ERROR ${texto}`); }
  equipo(gl: WebGLRenderingContext | WebGL2RenderingContext, texto: () => string) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), ua = navigator.userAgent;
    const tarjeta = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), maxima = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    // Se lee al copiar, porque el tamaño cambia al girar el teléfono.
    this.aparato = () => [`${/iPhone|iPad/.exec(ua)?.[0] ?? (navigator.maxTouchPoints > 1 ? 'táctil, Safari en modo computadora' : 'computadora')}, Safari ${/Version\/([\d.]+)/.exec(ua)?.[1] ?? '-'}`,
      `pantalla ${screen.width}x${screen.height}@${devicePixelRatio}, ventana ${innerWidth}x${innerHeight}, ${texto()}`, `gráficos ${tarjeta}, textura máx ${maxima}`];
    gl.canvas.addEventListener('webglcontextlost', () => { this.error('el teléfono cortó los gráficos (contexto perdido)'); this.guardar(true); });
  }
  arranque() { this.listo = true; this.evento(`listo, carga ${((performance.now()) / 1000).toFixed(1)} s`); this.inicioCuadros = performance.now(); }
  private inicioCuadros = 0;
  toque(que: string) { this.toques[que] = (this.toques[que] ?? 0) + 1; }
  cuadro(c: Cuadro) {
    // La tarjeta gráfica trabaja atrasada: un tirón puede venir de lo que se le pidió hasta dos cuadros antes.
    const previos = this.antes; this.antes = [c, ...previos].slice(0, 2);
    if (!this.listo || c.ms > 1500 || performance.now() - this.inicioCuadros < 1500) return;
    const zona = this.zonas[c.zoom < 30 ? 0 : c.zoom < 55 ? 1 : 2][c.movio ? 'moviendo' : 'quieta']; zona.n++; zona.ms += c.ms;
    const m = this.min; m.n++; m.ms += c.ms; m.peor = Math.max(m.peor, c.ms); if (c.ms > 34) m.lentos++;
    if (m.ms > 60000) this.cerrarMinuto();
    if (c.ms > 34) {
      const pesado = (x: Cuadro) => [x.sombras && 'sombras', x.reflejo && 'reflejo', x.cpu > 12 && 'procesador'].filter(Boolean).join(' '), atras = previos.map(pesado).find(Boolean);
      const causa = pesado(c) || (atras ? `después de ${atras}` : c.movio ? 'cámara' : 'sin causa clara');
      this.causas[causa] = (this.causas[causa] ?? 0) + 1;
      this.tirones.push({ peso: c.ms, texto: `${this.hora()} ${Math.round(c.ms)}ms cpu${c.cpu.toFixed(0)} tri${Math.round(c.triangulos / 1000)}k zoom${Math.round(c.zoom)} ticks${c.ticks} [${causa}]` });
      if (this.tirones.length > 40) this.tirones.sort((a, b) => b.peso - a.peso).length = 20;
    }
  }
  private cerrarMinuto() { const m = this.min; if (m.n > 30) this.minutos.push(`${Math.round((1000 * m.n) / m.ms)}(peor ${Math.round(m.peor)}ms, lentos ${m.lentos})`); if (this.minutos.length > 20) this.minutos.shift(); this.min = { n: 0, ms: 0, peor: 0, lentos: 0 }; }
  medido(texto: string) { this.mediciones = [...this.mediciones, texto].slice(-4); this.evento('medición terminada'); this.guardar(true); }
  /** Busca cosas raras en la partida, aunque no se noten en la pantalla. */
  revisar() {
    const a = this.aldea(); if (!a) return;
    for (const g of a.gente) {
      if (!a.libre(a.celdaDe(g))) this.error(`${g.nombre} está en un lugar bloqueado (${g.este.toFixed(1)}, ${g.sur.toFixed(1)}) ${a.describir(g)}`);
      const q = this.quietos.get(g.id);
      if (!q || g.accion.tipo !== 'caminar' || Math.hypot(q.x - g.este, q.y - g.sur) > 0.3) this.quietos.set(g.id, { x: g.este, y: g.sur, desde: a.tick });
      else if (a.tick - q.desde > 50) this.error(`${g.nombre} camina sin avanzar (${g.este.toFixed(1)}, ${g.sur.toFixed(1)}) ${a.describir(g)}`);
      if (!Number.isFinite(g.este + g.sur)) this.error(`${g.nombre} tiene una posición inválida`);
    }
    for (const e of a.edificios) for (const [m, n] of Object.entries(e.guarda)) if (n < 0 || !Number.isInteger(n)) this.error(`${e.clave} guarda ${n} de ${m}`);
  }
  texto(): string {
    const a = this.aldea(), peores = [...this.tirones].sort((x, y) => y.peso - x.peso).slice(0, 12), m = this.min;
    return [
      `REGISTRO ALDEA v${__VERSION__} · ${this.hora()} de juego abierto`, ...this.aparato(), ...(this.mediciones.length ? this.mediciones : ['Medición: sin hacer']),
      `cuadros/s por minuto: ${[...this.minutos, m.n > 30 ? `${Math.round((1000 * m.n) / m.ms)}(peor ${Math.round(m.peor)}ms, lentos ${m.lentos})` : ''].filter(Boolean).join(' · ') || '-'}`,
      `cuadros/s según distancia (cámara quieta / moviendo): ${this.zonas.map((z) => `${z.nombre} ${[z.quieta, z.moviendo].map((x) => (x.n > 30 ? Math.round((1000 * x.n) / x.ms) : '-')).join('/')}`).join(' · ')}`,
      `toques en el mapa: ${Object.entries(this.toques).map(([k, n]) => `${k} ${n}`).join(' · ') || '-'}`,
      `tirones por causa: ${Object.entries(this.causas).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(' · ') || 'ninguno'}`,
      ...(peores.length ? ['peores tirones:', ...peores.map((t) => `  ${t.texto}`)] : []),
      ...(a ? [...partida(a), `órdenes (tick>orden): ${a.registro.map((r) => `${r.tick}>${escribirOrden(r.orden)}`).join(' ') || '-'}`] : []),
      'eventos:', ...this.eventos.map((e) => `  ${e}`),
      ...(this.anterior ? ['LA VEZ ANTERIOR SE CERRÓ DE GOLPE. Su registro:', this.anterior.slice(0, 2500)] : []),
    ].join('\n');
  }
  private guardar(abierta: boolean) {
    if (!this.listo) return;
    try { const previo = this.anterior; this.anterior = ''; const texto = this.texto(); this.anterior = previo; localStorage.setItem(LUGAR, JSON.stringify({ abierta, texto })); } catch { /* lleno o sin permiso */ }
  }
}

export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch {
    const a = document.createElement('textarea'); a.value = texto; a.readOnly = true; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); a.setSelectionRange(0, texto.length);
    const bien = document.execCommand('copy'); a.remove(); return bien;
  }
}
