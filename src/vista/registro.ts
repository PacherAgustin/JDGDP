import type { Foto, Juego, Mover, Orden } from '../sim/juego';

declare const __VERSION__: string;
const LUGAR = 'survival-registro', TOPE = 60;
export interface Cuadro { ms: number; cpu: number; /** De eso, lo que llevó mandar a dibujar. */ dibujo: number; sombras: boolean; reflejo: boolean; /** Milisegundos que llevó preparar zonas. */ zona: number; ticks: number; movio: boolean; zoom: number; triangulos: number }

/** Una orden en pocas letras, y de vuelta. Las que no son de moverse van enteras. */
export const escribirOrden = (o: Orden): string => o.tipo === 'mirar' ? `m${o.rumbo ?? 'x'}` : o.tipo === 'usar' ? `u${o.rumbo ?? 'x'}` : o.tipo === 'mano' ? 'h' : o.tipo === 'mover' ? `${o.rumbo ?? 'x'}.${o.paso}.${o.fuerza}` : JSON.stringify(o);
export function leerOrden(t: string): Orden {
  if (t[0] === '{') return JSON.parse(t) as Orden; if (t === 'h') return { tipo: 'mano' };
  const [r, p, f] = t.replace(/^[mu]/, '').split('.'), rumbo = r === 'x' ? null : Number(r); return t[0] === 'm' ? { tipo: 'mirar', rumbo } : t[0] === 'u' ? { tipo: 'usar', rumbo } : { tipo: 'mover', rumbo, paso: Number(p) as Mover['paso'], fuerza: Number(f ?? 0) };
}
/** Cómo está la partida, en texto. También lo usa herramientas/repetir-registro.ts para comparar. */
export const partida = (f: Foto): string => { const p = f.persona; return `partida: semilla ${f.semilla}, generador ${f.generador}, tick ${f.tick}, ${p.sexo} en (${p.este.toFixed(3)}, ${p.sur.toFixed(3)}), caminó ${p.andado.toFixed(1)} m, empezó en (${f.inicio.este}, ${f.inicio.sur}), ${f.modo}, ${Object.entries(f.cuerpo).map(([k, v]) => `${k} ${typeof v === 'number' ? v.toFixed(['mojado', 'esfuerzo', 'sombra'].includes(k) ? 2 : 0) : Array.isArray(v) ? v.reduce((s, x) => s + x[1], 0).toFixed(0) : v ? 'sí' : 'no'}`).join(' ')}, lleva ${f.inv.barra.map((x) => (x ? `${x.n} ${x.que}` : '-')).join(', ')}; ${f.inv.puestas.map((b) => `${b.clave} ${b.uso.toFixed(2)}: ${b.partes.flat().map((x) => `${x.n} ${x.que}`).join(' ') || '-'}`).join('; ')}, ${f.obras.length} obras`; };

/**
 * Anota lo que pasa para poder revisarlo después: errores, tirones, medición y órdenes.
 * Con la foto y las órdenes se repiten los últimos minutos tal como fueron. No guarda datos personales ni manda nada solo.
 */
export class Registro {
  private inicio = performance.now(); private eventos: string[] = []; private tirones: { peso: number; texto: string }[] = [];
  private minutos: string[] = []; private min = { n: 0, ms: 0, peor: 0, lentos: 0 }; private causas: Record<string, number> = {};
  private aparato: () => string[] = () => []; private antes: Cuadro[] = []; /** Cómo van las zonas del mundo. */ zonasTexto: () => string = () => '-';
  /** Cuadros y tiempo según la distancia de la cámara, quieta o moviéndose. */
  private zonas = ['cerca', 'media', 'lejos'].map((nombre) => ({ nombre, quieta: { n: 0, ms: 0 }, moviendo: { n: 0, ms: 0 } })); private mediciones: string[] = []; private anterior = ''; private quieto = { x: 0, y: 0, desde: 0 };
  private listo = false; private avisados = new Set<string>();
  constructor(private juego: () => Juego | null) {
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
  cuadro(c: Cuadro) {
    // La tarjeta gráfica trabaja atrasada: un tirón puede venir de lo que se le pidió hasta dos cuadros antes.
    const previos = this.antes; this.antes = [c, ...previos].slice(0, 2);
    if (!this.listo || c.ms > 1500 || performance.now() - this.inicioCuadros < 1500) return;
    const zona = this.zonas[c.zoom < 20 ? 0 : c.zoom < 38 ? 1 : 2][c.movio ? 'moviendo' : 'quieta']; zona.n++; zona.ms += c.ms;
    const m = this.min; m.n++; m.ms += c.ms; m.peor = Math.max(m.peor, c.ms); if (c.ms > 34) m.lentos++;
    if (m.ms > 60000) this.cerrarMinuto();
    if (c.ms > 34) {
      const pesado = (x: Cuadro) => [x.sombras && 'sombras', x.reflejo && 'reflejo', x.zona > 4 && 'zona', x.cpu > 12 && 'procesador'].filter(Boolean).join(' '), atras = previos.map(pesado).find(Boolean);
      const causa = pesado(c) || (atras ? `después de ${atras}` : c.movio ? 'cámara' : 'sin causa clara');
      this.causas[causa] = (this.causas[causa] ?? 0) + 1;
      this.tirones.push({ peso: c.ms, texto: `${this.hora()} ${Math.round(c.ms)}ms cpu${c.cpu.toFixed(0)}(dibujo ${c.dibujo.toFixed(0)}) tri${Math.round(c.triangulos / 1000)}k zoom${Math.round(c.zoom)} ticks${c.ticks} zona${c.zona.toFixed(0)} [${causa}]` });
      if (this.tirones.length > 40) this.tirones.sort((a, b) => b.peso - a.peso).length = 20;
    }
  }
  private cerrarMinuto() { const m = this.min; if (m.n > 30) this.minutos.push(`${Math.round((1000 * m.n) / m.ms)}(peor ${Math.round(m.peor)}ms, lentos ${m.lentos})`); if (this.minutos.length > 20) this.minutos.shift(); this.min = { n: 0, ms: 0, peor: 0, lentos: 0 }; }
  medido(texto: string) { this.mediciones = [...this.mediciones, texto].slice(-4); this.evento('medición terminada'); this.guardar(true); }
  /** Busca cosas raras en la partida, aunque no se noten en la pantalla. */
  revisar() {
    const j = this.juego(); if (!j) return; const p = j.persona, q = this.quieto, donde = `(${p.este.toFixed(1)}, ${p.sur.toFixed(1)})`;
    if (!Number.isFinite(p.este + p.sur)) this.error('posición inválida'); else if (!j.libre(p.este, p.sur)) this.error(`adentro de algo o en lo hondo ${donde}`);
    if (j.pide.rumbo === null || Math.hypot(q.x - p.este, q.y - p.sur) > 0.4) this.quieto = { x: p.este, y: p.sur, desde: j.tick }; else if (j.tick - q.desde > 90) { this.evento(`quiere avanzar y no puede ${donde}, rumbo ${j.pide.rumbo}`); q.desde = j.tick + 600; }
  }
  texto(): string {
    const j = this.juego(), peores = [...this.tirones].sort((x, y) => y.peso - x.peso).slice(0, 12), m = this.min;
    return [
      `REGISTRO SURVIVAL v${__VERSION__} · ${this.hora()} de juego abierto`, ...this.aparato(), ...(this.mediciones.length ? this.mediciones : ['Medición: sin hacer']),
      `cuadros/s por minuto: ${[...this.minutos, m.n > 30 ? `${Math.round((1000 * m.n) / m.ms)}(peor ${Math.round(m.peor)}ms, lentos ${m.lentos})` : ''].filter(Boolean).join(' · ') || '-'}`,
      `cuadros/s según distancia (cámara quieta / moviendo): ${this.zonas.map((z) => `${z.nombre} ${[z.quieta, z.moviendo].map((x) => (x.n > 30 ? Math.round((1000 * x.n) / x.ms) : '-')).join('/')}`).join(' · ')}`,
      `zonas: ${this.zonasTexto()}`,
      `tirones por causa: ${Object.entries(this.causas).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(' · ') || 'ninguno'}`,
      ...(peores.length ? ['peores tirones:', ...peores.map((t) => `  ${t.texto}`)] : []),
      ...(j ? [partida(j.foto()), 'para repetir (foto, y tick>rumbo.paso.fuerza, o tick>m y hacia dónde mira):', ...j.tramos.flatMap((t) => [JSON.stringify(t.foto), t.ordenes.map((o) => `${o.tick}>${escribirOrden(o.orden)}`).join(' ')])] : []),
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
