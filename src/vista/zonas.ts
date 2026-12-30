import type * as THREE from 'three';
import { claveDe, copaDe, type Mundo, type Planta, type Zona, ZONA, zonaDe } from '../sim/mundo';
import type { Agua } from './agua';
import type { Cuestas } from './cuestas';
import { Campo, PASO, PUNTOS, VUELTA } from './campo';
import { Pies } from './pies';
import type { Brotes, Piedras, Plantas } from './plantas';
import type { Terreno } from './terreno';

/** A menos de esto de la vista no puede faltar ninguna zona; hasta "ANTES" se van preparando; más allá de "SOLTAR" se olvidan. En metros. */
export const CERCA = 60, ANTES = 84, SOLTAR = (VUELTA - 1) * ZONA / 2;
/** Trabajo por cuadro, en milisegundos: de costumbre, y cuando falta algo que está por verse. */
const DE_A_POCO = 1.6, APURO = 6;
/** Tope de partes por cuadro: el reloj de Safari solo cuenta milisegundos enteros. */
const PARTES = 14;

interface Puesta { zx: number; zy: number; terreno: THREE.Mesh | null; agua: THREE.Mesh | null; lista: boolean; /** Cómo estaba lo que cambia cuando se la dibujó. */ firmas?: Firmas }
interface Firmas { plantas: string; piedras: string; brotes: string }
/** Cómo está cada zona en la partida: lo que se juntó o se taló ya no se dibuja. */
export interface Vista { ver(z: Zona): Zona; bayas(clave: string, p: Planta): number; /** Hacia dónde cae un árbol recién talado, o nada si no hay nadie cerca. */ cae(este: number, sur: number): [number, number] | null }
interface Trabajo { p: Puesta; partes: Generator<void>; ms: number; peor: number; n: number }

/** Prepara las zonas cercanas de a partes cortas, antes de que se vean, y suelta las que quedaron lejos. */
export class Zonas {
  private puestas = new Map<string, Puesta>(); private trabajo: Trabajo | null = null; private pies: Pies | null = null; private quieto = '';
  private g = new Float32Array(PUNTOS * PUNTOS * 4); private alturas = new Float32Array((PUNTOS + 2) ** 2);
  /** Lo que se anota en el registro. "tarde" son las que se empezaron a ver sin estar listas. */
  cuenta = { hechas: 0, ms: 0, peorZona: 0, peorParte: 0, tarde: 0 }; private tardias = new Set<string>();
  constructor(private mundo: Mundo, readonly campo: Campo, private cuestas: Cuestas, private terreno: Terreno, private agua: Agua, private plantas: Plantas, private piedras: Piedras, private brotes: Brotes, private vista: Vista) {}

  get cuantas(): number { return this.puestas.size; }
  private distancia(zx: number, zy: number, e: number, s: number): number { const x = Math.max(zx * ZONA - e, 0, e - (zx + 1) * ZONA), y = Math.max(zy * ZONA - s, 0, s - (zy + 1) * ZONA); return Math.hypot(x, y); }
  /** Si todo el rectángulo ya está armado. */
  lista = (e0: number, s0: number, e1: number, s1: number): boolean => { for (let y = zonaDe(s0); y <= zonaDe(s1); y++) for (let x = zonaDe(e0); x <= zonaDe(e1); x++) if (!this.puestas.get(claveDe(x, y))?.lista) return false; return true; };
  /** La zona más urgente de las que faltan: la más cercana, y antes las que están hacia donde se camina. */
  private siguiente(e: number, s: number, ve: number, vs: number): [number, number] | null {
    let mejor: [number, number] | null = null, nota = 1e9;
    for (let y = zonaDe(s - ANTES); y <= zonaDe(s + ANTES); y++) for (let x = zonaDe(e - ANTES); x <= zonaDe(e + ANTES); x++) {
      const d = this.distancia(x, y, e, s); if (d > ANTES || this.puestas.has(claveDe(x, y))) continue;
      const n = d - (d < CERCA ? 0 : ((x + 0.5) * ZONA - e) * ve + ((y + 0.5) * ZONA - s) * vs) * 0.08; if (n < nota) { nota = n; mejor = [x, y]; }
    }
    return mejor;
  }
  private faltaCerca(e: number, s: number, radio: number): boolean { for (let y = zonaDe(s - radio); y <= zonaDe(s + radio); y++) for (let x = zonaDe(e - radio); x <= zonaDe(e + radio); x++) if (this.distancia(x, y, e, s) < radio && !this.puestas.get(claveDe(x, y))?.lista) return true; return false; }

  /** Un rato de trabajo. "ve" y "vs" son la velocidad de la vista, y "ancho" hasta dónde se ve. Devuelve cuánto tardó y si alguna zona cambió. */
  trabajar(e: number, s: number, ve: number, vs: number, ancho: number, ajustado: boolean): { ms: number; cambio: boolean } {
    const inicio = performance.now(), aca = `${Math.floor(e / 4)},${Math.floor(s / 4)}`; let cambio = false;
    if (!this.trabajo && this.quieto === aca) return { ms: 0, cambio };
    this.quieto = ''; if (this.soltarLejos(e, s)) cambio = true;
    const falta = this.faltaCerca(e, s, CERCA), tope = falta ? APURO : ajustado ? DE_A_POCO / 2 : DE_A_POCO;
    if (falta) for (let y = zonaDe(s - ancho); y <= zonaDe(s + ancho); y++) for (let x = zonaDe(e - ancho); x <= zonaDe(e + ancho); x++) { const k = claveDe(x, y); if (this.distancia(x, y, e, s) < ancho && !this.puestas.get(k)?.lista && !this.tardias.has(k)) { this.tardias.add(k); this.cuenta.tarde++; } }
    for (let n = 0; n < PARTES && performance.now() - inicio < tope; n++) { const r = this.parte(e, s, ve, vs); if (r === 'nada') { this.quieto = aca; break; } if (r === 'lista') cambio = true; }
    return { ms: performance.now() - inicio, cambio };
  }
  /** Una parte de la zona en curso, o de la próxima. */
  private parte(e: number, s: number, ve: number, vs: number): 'nada' | 'parte' | 'lista' {
    if (!this.trabajo) { const z = this.siguiente(e, s, ve, vs); if (!z) return 'nada'; const p: Puesta = { zx: z[0], zy: z[1], terreno: null, agua: null, lista: false }; this.puestas.set(claveDe(...z), p); this.trabajo = { p, partes: this.armar(p), ms: 0, peor: 0, n: 0 }; }
    const t = this.trabajo, antes = performance.now(), fin = t.partes.next().done, ms = performance.now() - antes, c = this.cuenta; t.ms += ms; t.n++; t.peor = Math.max(t.peor, ms); if (!fin) return 'parte';
    c.hechas++; c.ms += t.ms; c.peorZona = Math.max(c.peorZona, t.ms); c.peorParte = Math.max(c.peorParte, t.peor); this.trabajo = null; this.tardias.delete(claveDe(t.p.zx, t.p.zy)); return 'lista';
  }
  private soltarLejos(e: number, s: number): boolean {
    let algo = false; for (const [k, p] of this.puestas) if (this.distancia(p.zx, p.zy, e, s) > SOLTAR) { algo = true; this.soltar(k, p); } return algo;
  }
  private soltar(k: string, p: Puesta) {
    if (this.trabajo?.p === p) this.trabajo = null; if (p.terreno) this.terreno.soltar(p.terreno); if (p.agua) this.agua.soltar(p.agua); this.plantas.sacar(k); this.piedras.sacar(k); this.brotes.sacar(k); this.puestas.delete(k); this.tardias.delete(k);
  }
  /** Deja listo en el momento todo lo que rodea a un lugar. Se usa al abrir y cuando la vista salta lejos. */
  *asegurar(e: number, s: number, radio = ANTES): Generator<number> {
    this.quieto = ''; this.soltarLejos(e, s); const total = Math.PI * (radio / ZONA + 0.6) ** 2; let n = 0;
    while (this.faltaCerca(e, s, radio)) { const r = this.parte(e, s, 0, 0); if (r === 'nada') break; if (r === 'lista') yield Math.min(1, ++n / total); }
  }
  /** Las manchas al pie de los árboles, solo en los gráficos altos. La primera vez hay que hacer las de las zonas que ya estaban. */
  conPies(si: boolean) { if (!si || this.pies) return; this.pies = new Pies(); for (const p of this.puestas.values()) if (p.lista) for (const _ of this.pies.poner(p.zx, p.zy, this.alrededor(p))); }
  private alrededor(p: Puesta): Zona[] { const l: Zona[] = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) l.push(this.mundo.zona(p.zx + x, p.zy + y)); return l; }

  /** Todo lo que hace falta para ver una zona, en partes cortas. */
  private *armar(p: Puesta): Generator<void> {
    // Las sombras y las manchas de los árboles pasan de una zona a la otra: hacen falta también las cosas de las de al lado.
    const { mundo: m, g, alturas } = this, { zx, zy } = p, vecinas: Zona[] = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { vecinas.push(yield* m.armar(zx + x, zy + y)); }
    const W = PUNTOS + 2, x0 = zx * ZONA, y0 = zy * ZONA, propia = vecinas[4];
    for (let j = -1; j <= PUNTOS; j++) {
      if (j % 3 === 0) yield;
      for (let i = -1; i <= PUNTOS; i++) { const c = m.suelo(x0 + i * PASO, y0 + j * PASO); alturas[(j + 1) * W + i + 1] = c.altura; if (i < 0 || j < 0 || i === PUNTOS || j === PUNTOS) continue; const k = (j * PUNTOS + i) * 4; g[k] = c.altura; g[k + 1] = c.orilla; g[k + 2] = c.bosque * (1 - c.barro) - c.barro; /* donde hay barro no hay bosque: van en el mismo número, el barro como negativo */ g[k + 3] = 1; }
    }
    yield; let n = 0;
    /** La sombra pareja que dejan las copas y las piedras. */
    const oscurecer = (e: number, s: number, radio: number, fuerza: number) => {
      const ci = (e - x0) / PASO, cj = (s - y0) / PASO, r = radio / PASO; if (ci + r < 0 || cj + r < 0 || ci - r > PUNTOS || cj - r > PUNTOS) return;
      for (let j = Math.max(0, Math.ceil(cj - r)); j <= Math.min(PUNTOS - 1, cj + r); j++) for (let i = Math.max(0, Math.ceil(ci - r)); i <= Math.min(PUNTOS - 1, ci + r); i++) { const q = Math.hypot(i - ci, j - cj) / r; if (q < 1) g[(j * PUNTOS + i) * 4 + 3] *= 1 - fuerza * (1 - q * q); }
    };
    for (const z of vecinas) { for (const a of z.arboles) { oscurecer(a.este, a.sur, copaDe(a), 0.42); if (++n % 60 === 0) yield; } for (const a of z.arbustos) oscurecer(a.este, a.sur, 0.95 * a.escala + 0.3, 0.45); for (const a of z.piedras) oscurecer(a.este, a.sur, 0.75 * a.escala + 0.5, 0.5); }
    yield; this.campo.poner(zx, zy, g); this.cuestas.llego(zx, zy); yield; p.terreno = this.terreno.poner(zx, zy, g, alturas); yield; p.agua = this.agua.poner(zx, zy, g); yield;
    if (this.pies) { yield* this.pies.poner(zx, zy, vecinas); yield; }
    const v = this.vista.ver(propia), k = claveDe(zx, zy); yield* this.plantas.poner(v, m); yield; yield* this.piedras.poner(v, m); yield; this.brotes.poner(v, m, (x) => this.vista.bayas(k, x)); p.firmas = this.firmar(v, k); p.lista = true;
  }
  private firmar(v: Zona, k: string): Firmas { return { plantas: `${v.arboles.length},${v.arbustos.length}`, piedras: `${v.piedras.length},${v.tocones.length},${v.ramas.length}`, brotes: `${v.juncos.length},${v.arbustos.map((p) => Math.ceil(this.vista.bayas(k, p) * 14)).join('')}` }; }
  /** Vuelve a dibujar lo que cambió en una zona. Devuelve si cambió algo. */
  refrescar(k: string): boolean {
    const p = this.puestas.get(k); if (!p?.lista) return false; const m = this.mundo, z = m.zona(p.zx, p.zy), v = this.vista.ver(z), f = this.firmar(v, k), antes = p.firmas!, todo = (g: Generator<void>) => { for (const _ of g); }; let cambio = false;
    if (f.plantas !== antes.plantas) {
      const quedan = new Set(v.arboles.map((a) => a.id)); let cae = this.plantas.cayendoEn(k);
      for (const a of z.arboles) if (!quedan.has(a.id)) { const h = this.vista.cae(a.este, a.sur); if (h && this.plantas.tumbar(k, a.este, a.sur, ...h)) cae = true; }
      if (cae) f.plantas = antes.plantas; else { this.plantas.sacar(k); todo(this.plantas.poner(v, m)); cambio = true; }
    }
    if (f.piedras !== antes.piedras) { this.piedras.sacar(k); todo(this.piedras.poner(v, m)); cambio = true; } if (f.brotes !== antes.brotes) { this.brotes.poner(v, m, (x) => this.vista.bayas(k, x)); cambio = true; }
    p.firmas = f; return cambio;
  }
  /** Terminó de caer un árbol: se lo saca. */
  cayo(k: string) { const p = this.puestas.get(k); if (!p?.lista) return; const v = this.vista.ver(this.mundo.zona(p.zx, p.zy)); this.plantas.sacar(k); for (const _ of this.plantas.poner(v, this.mundo)); p.firmas = this.firmar(v, k); }
  claves(): string[] { return [...this.puestas.keys()]; }
}
