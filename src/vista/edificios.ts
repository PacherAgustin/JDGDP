import * as THREE from 'three';
import { Aldea, Cantidades, Edificio, MATERIALES, Orientacion, tipoEdificio, TipoEdificio } from '../sim/aldea';
import { Azar } from '../sim/azar';
import type { Mapa } from '../sim/mapa';
import { etapaDe, lugarEnElPiso, sinUsar, totalPiezas, zonasDe } from '../sim/obras';
import { ATADO, BOLSA, CANASTO, CANTO, ESTACA, FONDO_REFUGIO, formaDe, HOJAS_TECHO, MONTON, PAJA_TECHO, PALO, POSTE, SOGA, TABLA } from './piezas';
import { soloSombra } from './plantas';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

export const GIRO: Record<Orientacion, number> = { sur: 0, este: Math.PI / 2, norte: Math.PI, oeste: -Math.PI / 2 };
const ARRIBA = new THREE.Vector3(0, 1, 0);
type Suelo = (este: number, sur: number) => number;
/** Una forma puesta en su lugar definitivo. */
interface Parte { g: THREE.BufferGeometry; m: THREE.Matrix4 }
type Escala = number | [number, number, number];

/**
 * Arma un edificio con piezas sueltas. Trabaja mirando al sur: x crece hacia el este, z hacia el frente, y el centro es (0, 0).
 * Después se gira hacia donde mire. No sabe nada de la partida: también sirve para mostrar uno antes de colocarlo.
 */
class Armador {
  readonly piezas = new Map<THREE.BufferGeometry, THREE.Matrix4[]>(); readonly fuegos: THREE.Vector3[] = [];
  private e = { este: 0, sur: 0, giro: 0, piso: 0 };
  constructor(private suelo: Suelo) {}
  /** Una pieza. El giro se aplica primero sobre z, después x y al final y. Con "al ras" se apoya en el suelo de ese punto; si no, se mide desde el piso del edificio. */
  poner(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], escala: Escala = 1, alRas = false) {
    const { este, sur, giro, piso } = this.e, c = Math.cos(giro), s = Math.sin(giro), e = este + x * c + z * s, n = sur - x * s + z * c;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(e, (alRas ? this.suelo(e, n) : piso) + y, n), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, giro, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'))), typeof escala === 'number' ? new THREE.Vector3(escala, escala, escala) : new THREE.Vector3(...escala));
    if (this.captura) { this.captura.push({ g, m }); return; }
    this.agregar(g, m);
  }
  agregar(g: THREE.BufferGeometry, m: THREE.Matrix4) { const l = this.piezas.get(g); if (l) l.push(m); else this.piezas.set(g, [m]); }
  private captura: Parte[] | null = null;
  /** Las partes que forman cada pieza de la obra, en el orden en que se ponen. */
  partes(e: Edificio): Parte[][] {
    const t = tipoEdificio(e.clave); this.ubicar(e); const dibujo = (DIBUJOS[e.clave] ?? galpon)(this, t), r: Parte[][] = [];
    t.etapas.forEach((et, i) => {
      const l = dibujo[i] ?? [], base = r.length; for (let k = 0; k < et.piezas; k++) r.push([]);
      // Si el dibujo viene separado por zonas, cada una reparte lo suyo entre sus piezas: lo que se ve va donde está parada la persona.
      const reparto = (Array.isArray(l[0]) ? zonasDe(et).map((z, k) => [z, l[k] ?? []]) : [[r.slice(base).map((_, k) => k), l]]) as [number[], (() => void)[]][];
      for (const [z, fs] of reparto) fs.forEach((f, j) => { this.captura = r[base + z[Math.floor((j * z.length) / fs.length)]]; f(); }); this.captura = null;
    });
    return r;
  }
  private ubicar(e: Edificio) { this.e = { este: e.este, sur: e.sur, giro: GIRO[e.orientacion], piso: this.suelo(e.este, e.sur) }; }
  /** Un palo entre dos puntos. */
  palo(a: [number, number, number], b: [number, number, number], grueso = 1) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()), 'YXZ');
    this.poner(PALO, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [r.x, r.y, r.z], [d.length(), grueso, grueso]);
  }
  /**
   * Una pila de un material dentro de un rectángulo del piso: base ancha, cada capa más chica que la de abajo y nunca una torre.
   * Crece hacia el fondo antes que hacia arriba. "z" es el medio del rectángulo; con "adelante" empieza desde su frente.
   */
  pila(m: string, n: number, x: number, z: number, ancho: number, fondo: number, y = 0, alRas = true, adelante = false) {
    const { forma, unidades } = formaDe(m), az = new Azar(m.length * 7 + 3), largo = forma === PALO || forma === ATADO, [dx, dz, dy, capas] = forma === PALO ? [1.15, 0.125, 0.105, 6] : forma === ATADO ? [0.74, 0.21, 0.17, 5] : forma === CANASTO ? [0.44, 0.44, 0.23, 2] : forma === CANTO ? [0.29, 0.25, 0.17, 3] : [0.34, 0.32, 0.24, 3];
    const cx = largo ? 1 : Math.max(1, Math.floor((ancho + 0.06) / dx)), tope = Math.max(1, Math.floor((fondo + 0.06) / dz)), enCapa = (cz: number, c: number) => Math.max(0, cx - (largo || forma === CANASTO ? 0 : c)) * Math.max(0, cz - c);
    const entran = (cz: number) => { let s = 0; for (let c = 0; c < capas; c++) s += enCapa(cz, c); return s; };
    let cz = 1; const pide = Math.ceil(n / unidades); while (cz < tope && entran(cz) < pide) cz++;
    let quedan = Math.min(pide, entran(cz)); const medio = adelante ? z + fondo / 2 - (cz * dz) / 2 : z;
    for (let c = 0; quedan > 0 && c < capas; c++) {
      const fx = largo || forma === CANASTO ? cx : cx - c, fz = cz - c;
      // De adelante hacia atrás, para que lo poco que haya quede a la vista.
      for (let j = fz - 1; j >= 0; j--) for (let i = 0; i < fx && quedan > 0; i++, quedan--)
        this.poner(forma, x + (i - (fx - 1) / 2) * dx + az.entre(-0.015, 0.015), y + (forma === CANASTO ? 0 : forma === ATADO ? 0.1 : 0.06) + c * dy, medio + (j - (fz - 1) / 2) * dz, [0, forma === CANTO || forma === BOLSA ? az.entre(0, 6) : az.entre(-0.03, 0.03), 0], forma === PALO ? [Math.min(1.15, ancho), 1, 1] : forma === ATADO ? [Math.min(1, ancho / 0.78), 1, 1] : 1, alRas);
    }
  }
  /** Lo que ya está puesto de un edificio. Las piezas que alguien tiene en las manos van aparte. */
  edificio(e: Edificio, partes: Parte[][], enMano: Set<number>) {
    const t = tipoEdificio(e.clave), faltan = new Set(e.faltan); this.ubicar(e);
    partes.forEach((l, p) => { if (!faltan.has(p)) for (const x of l) this.agregar(x.g, x.m); });
    if (e.terminado) { if (e.clave === 'acopio') corral(this, t); if (t.capacidad) guardado(this, t, e.guarda); if (t.fuego) this.fuego(); return; }
    // Estacas y soga marcan el lugar hasta que sube la estructura; en el medio, lo que trajeron y todavía no se usó.
    const x = t.ancho / 2, z = t.alto / 2, puntos: [number, number][] = [[-x, -z], [x, -z], [x, z], [-x, z]], etapa = etapaDe(t, e.faltan[0]).etapa;
    if (etapa < 2) for (const [i, [px, pz]] of puntos.entries()) { this.poner(ESTACA, px, 0, pz, [0, i, 0], 1, true); const [qx, qz] = puntos[(i + 1) % 4], largo = Math.hypot(qx - px, qz - pz); this.poner(SOGA, (px + qx) / 2, 0.36, (pz + qz) / 2, [0, pz === qz ? 0 : Math.PI / 2, 0], [largo, 1, 1], true); }
    // Tierra removida donde se cavó.
    t.etapas.forEach((et, i) => { if (et.gesto !== 'cavar' || i < etapa - 1) return; for (let k = 0; k < et.piezas; k++) if (!faltan.has(k)) { const [u, v] = lugarEnElPiso(et, k); this.poner(MONTON, u * (x - 0.1) + (u ? 0 : k * 0.5 - 0.25), 0, v * (z - 0.1), [0, k, 0], 1, true); } });
    const quedan = sinUsar(t, e); for (const [m, n] of Object.entries(t.etapas[etapa].costo)) if (quedan[m]) quedan[m] = Math.max(0, quedan[m] - Math.round((n * [...enMano].filter((p) => etapaDe(t, p).etapa === etapa).length) / t.etapas[etapa].piezas));
    const l = Object.entries(quedan).filter(([, n]) => n > 0), lado = Math.max(0.9, (t.ancho - 0.5) / Math.max(1, l.length)), alto = partes.slice(0, etapaDe(t, e.faltan[0]).k).length && t.etapas.slice(0, etapa).some((q) => q.nombre.startsWith('Piso')) ? 0.2 : 0;
    l.forEach(([m, n], i) => this.pila(m, n, (i - (l.length - 1) / 2) * lado, 0, lado - 0.1, Math.max(0.5, t.alto - 1), alto));
  }
  /** Las pilas que quedaron en el suelo. */
  suelta(este: number, sur: number, material: string, n: number) { this.e = { este, sur, giro: (este * 7) % 3, piso: this.suelo(este, sur) }; this.pila(material, n, 0, 0, 0.9, 0.9); }
  fuego() { this.fuegos.push(new THREE.Vector3(this.e.este, this.e.piso, this.e.sur)); }
  mallas(mat: THREE.Material, sombra: boolean): THREE.InstancedMesh[] {
    return [...this.piezas].map(([g, l]) => { const m = new THREE.InstancedMesh(g, mat, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = sombra; m.frustumCulled = false; m.renderOrder = -1; if (sombra) soloSombra(m); return m; });
  }
}

/** El acopio no se construye: una baranda atrás y el frente abierto. */
const corral = (a: Armador, t: TipoEdificio) => {
  const x = t.ancho / 2 - 0.08, z = t.alto / 2 - 0.08;
  for (const p of [-x, 0, x]) a.poner(POSTE, p, 0, -z, [0, p, 0], [1, 1.1, 1], true);
  for (const p of [-x, x]) a.poner(POSTE, p, 0, z, [0, p, 0], [1, 0.6, 1], true);
  for (const y of [0.42, 0.85]) a.poner(PALO, 0, y, -z, [0, 0, 0.01], [t.ancho * 0.96, 0.9, 0.9], true);
};
/** Lo guardado, cada material en su lugar. Al aire libre van en dos filas; bajo techo, uno al lado del otro, desde el frente hacia el fondo. */
const guardado = (a: Armador, t: TipoEdificio, guarda: Cantidades) => {
  const bajoTecho = t.etapas.length > 0, l = MATERIALES.length, filas = bajoTecho ? Math.ceil(l / 5) : Math.min(2, l), porFila = Math.ceil(l / filas), ancho = t.ancho - (bajoTecho ? 0.6 : 0.3), fondo = t.alto - (bajoTecho ? 0.6 : 0.1), lado = ancho / porFila;
  MATERIALES.forEach((m, i) => { const n = guarda[m.clave] ?? 0, fila = Math.floor(i / porFila); if (n) a.pila(m.clave, n, ((i % porFila) - (porFila - 1) / 2) * lado, (fila - (filas - 1) / 2) * (fondo / filas), lado - 0.1, fondo / filas - 0.04, bajoTecho ? 0.2 : 0, !bajoTecho, bajoTecho); });
};

/** Las partes de cada etapa de la obra, en el mismo orden que en los datos; si la etapa tiene zonas, pueden venir separadas igual. Si hay más partes que piezas, van de a varias. */
type Dibujo = (a: Armador, t: TipoEdificio) => ((() => void)[] | (() => void)[][])[];

const fogata: Dibujo = (a, t) => {
  // Una piedra por cada una que se lleva. El tamaño sale de cuántas pide la obra, para que entre todas cierren el aro, y empieza girado para que ninguna quede justo detrás del fuego.
  const total = t.costo.piedra, palos = t.costo.madera, aro = 0.58, tam = (aro * 6.283) / total / 0.39;
  return [[], Array.from({ length: total }, (_, i) => () => { const g = ((i + Math.round(total * 0.375) + 0.5) / total) * 6.283 + 3.927; a.poner(CANTO, Math.cos(g) * aro, 0.08, Math.sin(g) * aro, [i, i * 2, 0], tam, true); }),
    Array.from({ length: palos }, (_, i) => () => { const g = (i / palos) * 6.283; a.poner(PALO, Math.cos(g) * 0.2, 0.34, Math.sin(g) * 0.2, [0, -g, -1.02], 0.85); })];
};

/** Dos aguas de ramas y hojas apoyadas en una vara larga, abierto adelante. */
const refugio: Dibujo = (a, t) => {
  const x = t.ancho / 2 - 0.05, z = t.alto / 2 - 0.1, alto = 1.95, largo = Math.hypot(x, alto), baja = Math.atan2(alto, x), palos: (() => void)[] = [], techo: (() => void)[] = [];
  for (const s of [-z, z]) for (const l of [-1, 1]) palos.push(() => a.palo([l * x, -0.1, s], [-l * 0.14, alto + 0.2, s], 1.2));
  palos.push(() => a.palo([0, alto + 0.02, -z - 0.15], [0, alto + 0.02, z + 0.2], 1.3));
  palos.push(() => a.poner(TABLA, 0, 0.05, -0.1, [0, 0, 0], [t.ancho * 0.7, 1, 8], true)); // la cama de adentro
  for (const l of [1, -1]) for (const s of [0.35, -0.35]) palos.push(() => a.palo([l * x, -0.1, l * s], [0, alto, l * s], 1));
  // De abajo hacia arriba, para que cada hilera tape a la anterior.
  for (const l of [-1, 1]) for (const c of [-l * 0.5, l * 0.5]) for (let fila = 0; fila < 4; fila++) techo.push(() => {
    const k = (fila + 0.42) / 4; a.poner(HOJAS_TECHO, l * x * (1 - k), alto * k + 0.07 + fila * 0.012, c * z * 1.02 + 0.04, [baja, (l * Math.PI) / 2, 0], [z * 1.09, 1, (largo / 4) * 1.16]); // acostada sobre la pendiente
  });
  // La última hilera se cierra con hojas dobladas sobre la vara.
  techo.push(() => { for (const l of [-1, 1]) a.poner(HOJAS_TECHO, l * 0.13, alto + 0.05, 0.04, [0.75, (l * Math.PI) / 2, 0], [2.2 * z, 1, 0.36]); });
  // El fondo cierra el triángulo entero, con sus palos por afuera.
  const fondo = FONDO_REFUGIO.map((g, i) => () => { a.poner(g, 0, 0, -z + 0.02); const h = (alto * (i + 0.5)) / 3, m = x * (1 - h / alto) - 0.02; a.palo([-m, h, -z - 0.09], [m, h, -z - 0.09], 0.75); });
  return [[], palos, fondo, techo];
};

/** Galpón de troncos: piso de tablas, techo de paja a dos aguas sobre todo el piso, paredes atrás y el frente abierto con lo guardado a la vista. Vale para cualquier edificio sin dibujo propio. */
const galpon: Dibujo = (a, t) => {
  const x = t.ancho / 2 - 0.12, z = t.alto / 2 - 0.1, corte = z * 0.28, alto = Math.min(1.8, t.ancho * 0.55), cumbre = alto + z * 0.62, medio = (corte - z) / 2;
  const cimientos = Array.from({ length: 10 }, (_, i) => () => { const g = (i / 10) * 6.283, s = Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))); for (const [d, k] of [[-0.17, 1], [0.17, 1.25]]) { const h = g + d; a.poner(CANTO, (Math.cos(h) / s) * x, 0.03, (Math.sin(h) / s) * z, [i, i + k, 0], k * 1.1, true); } });
  const postes = [[-x, -z], [x, -z], [x, corte], [x, z], [-x, z], [-x, corte]].map(([px, pz]) => () => a.poner(POSTE, px, -0.4, pz, [0, px, 0], [1.35, alto + 0.4, 1.35]));
  const tablas = Math.round((2 * z) / 0.24), piso = Array.from({ length: tablas }, (_, i) => () => a.poner(TABLA, 0, 0.16, -z + 0.12 + i * ((2 * z - 0.24) / (tablas - 1)), [0, 0, 0], [2 * x + 0.1, 1, 1.15]));
  // De abajo hacia arriba, una pared por vez, hasta tocar las vigas.
  const troncos = Math.round((alto - 0.28) / 0.165), costado = (px: number) => Array.from({ length: troncos }, (_, i) => () => a.poner(PALO, px, 0.3 + i * 0.165, medio, [0, Math.PI / 2, 0], [z + corte + 0.1, 1.6, 1.6]));
  const paredes = [costado(x), Array.from({ length: troncos }, (_, i) => () => a.poner(PALO, 0, 0.28 + i * 0.165, -z, [0, 0, 0], [2 * x + 0.15, 1.6, 1.6])), costado(-x)];
  // Cada punta lleva su triángulo de troncos, cada vez más cortos, hasta la cumbre.
  const tijera = (px: number, cierra: boolean) => () => {
    a.palo([px, alto, -z - 0.22], [px, cumbre + 0.02, 0], 1.3); a.palo([px, alto, z + 0.22], [px, cumbre + 0.02, 0], 1.3); if (!cierra) { a.palo([px, alto, 0], [px, cumbre, 0], 1.1); return; }
    for (let y = alto + 0.02; y < cumbre - 0.14; y += 0.155) a.poner(PALO, px, y, 0, [0, Math.PI / 2, 0], [2 * z * (1 - (y - alto) / (cumbre - alto)), 1.5, 1.5]);
  };
  const vigas = [z, -z].map((pz) => () => a.palo([-x - 0.15, alto, pz], [x + 0.15, alto, pz], 1.5)); vigas.push(tijera(x, true), tijera(0, false), tijera(-x, true), () => a.palo([-x - 0.25, cumbre, 0], [x + 0.25, cumbre, 0], 1.5));
  const techo: (() => void)[] = [], columnas = Math.max(2, Math.round(t.ancho)), ancho = (2 * x + 0.5) / columnas, baja = Math.atan2(cumbre - alto, z), largo = Math.hypot(z, cumbre - alto) + 0.36;
  for (const l of [1, -1]) for (let c = 0; c < columnas; c++) for (let fila = 0; fila < 2; fila++) techo.push(() => {
    const px = -l * (c - (columnas - 1) / 2) * ancho; for (const k of fila ? [0.4, 0.14] : [0.86, 0.63]) { const d = largo * k; a.poner(PAJA_TECHO, px, cumbre + 0.09 - Math.sin(baja) * d + (1 - k) * 0.06, l * Math.cos(baja) * d, [baja - 0.05, l > 0 ? 0 : Math.PI, 0], [ancho * 1.03, 1.15, largo * 0.34]); }
    if (fila) a.poner(PAJA_TECHO, px, cumbre + 0.13, l * 0.1, [0.32, l > 0 ? 0 : Math.PI, 0], [ancho * 1.03, 1, 0.3]); // la cumbrera
  });
  const todo = [[], cimientos, postes, piso, paredes, vigas, techo]; if (t.clave === 'almacen') return todo;
  const l = todo.flat(2) as (() => void)[], n = totalPiezas(t); let p = 0; return t.etapas.map((e) => { const desde = Math.round((p * l.length) / n); p += e.piezas; return l.slice(desde, Math.round((p * l.length) / n)); });
};
const DIBUJOS: Record<string, Dibujo> = { fogata, refugio, almacen: galpon };

/** Un fuego encendido: llamas, humo y resplandor en el piso. */
class Fuego {
  readonly grupo = new THREE.Group(); private llamas: THREE.Mesh[] = [];
  private humo = new THREE.InstancedMesh(Fuego.cubo, Fuego.gris, 9);
  private static cubo = new THREE.IcosahedronGeometry(0.14, 1); private static gris = new THREE.MeshBasicMaterial({ color: '#a9aca6', transparent: true, opacity: 0.55, depthWrite: false });
  // Las llamas claras están adentro de la roja: se adelantan un poco para que se vean.
  private static color = (c: string, adelante: number) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -adelante });
  private static mats = [Fuego.color('#e8561c', 0), Fuego.color('#ff9a26', 24000), Fuego.color('#ffe27a', 40000)];
  private static formas = [[0.36, 1], [0.25, 0.7], [0.14, 0.42], [0.14, 0.55]].map(([r, h]) => new THREE.LatheGeometry([[0.6, 0], [1, 0.15], [0.84, 0.38], [0.4, 0.7], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 7).scale(r, h, r));
  private static disco = new THREE.CircleGeometry(2.6, 24).rotateX(-Math.PI / 2);
  private static brillo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; uniform float f; void main(){ float d = 1.0 - length(p.xz)/2.6; gl_FragColor = vec4(vec3(1.0,0.42,0.10)*0.42*f*d*d, 1.0); }' });
  constructor() {
    const llama = (forma: number, color: number, y: number, giro = -1) => { const m = new THREE.Mesh(Fuego.formas[forma], Fuego.mats[color]); m.position.set(giro < 0 ? 0 : Math.cos(giro) * 0.27, y, giro < 0 ? 0 : Math.sin(giro) * 0.27); m.renderOrder = 1; this.grupo.add(m); this.llamas.push(m); };
    llama(0, 0, 0.1); llama(1, 1, 0.12); llama(2, 2, 0.14); for (let i = 0; i < 3; i++) llama(3, i % 2, 0.12, i * 2.1);
    const piso = new THREE.Mesh(Fuego.disco, Fuego.brillo); piso.position.y = 0.12; piso.renderOrder = 3; this.humo.position.y = 1; this.humo.frustumCulled = false; this.humo.renderOrder = 2; this.grupo.add(piso, this.humo);
  }
  animar(t: number, cual: number) {
    const o = new THREE.Object3D();
    this.llamas.forEach((m, i) => { const fase = i + cual * 1.7, k = Math.sin(t * 9 + fase * 2.3) * 0.5 + Math.sin(t * 5.3 + fase) * 0.5; m.scale.set(1 + k * 0.1, 1 + k * 0.24, 1 + k * 0.1); m.rotation.set(k * 0.1, 0, Math.sin(t * 7 + fase * 1.7) * 0.13); });
    Fuego.brillo.uniforms.f.value = 1 + 0.14 * Math.sin(t * 8);
    for (let i = 0; i < 9; i++) { const k = (t * 0.22 + i / 9 + cual * 0.37) % 1; o.position.set(Math.sin(k * 5 + i) * 0.16 + k * 0.9, k * 3.4, k * 0.25); o.rotation.y = i; o.scale.setScalar((0.5 + k * 1.5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); this.humo.setMatrixAt(i, o.matrix); }
    this.humo.instanceMatrix.needsUpdate = true;
  }
}

const TOPE = 160;
/** Dibuja los edificios, lo que guardan, las pilas del suelo y las piezas que se están poniendo. */
export class Edificios {
  readonly grupo = new THREE.Group();
  private mat: THREE.Material; private firmas = ['', ''];
  /** Lo terminado y las obras van por separado: cada pieza que se pone solo rehace las obras. */
  private capas = [new THREE.Group(), new THREE.Group()]; private fuegos: Fuego[] = []; private animado = -1;
  private partes = new Map<number, Parte[][]>(); private sueltas = new Map<THREE.BufferGeometry, THREE.InstancedMesh>(); private enMano = new Map<number, Set<number>>();
  /** Dónde hay fuego encendido, para alumbrar de noche. */
  encendidos: THREE.Vector3[] = [];
  constructor(private mapa: Mapa, r: Recursos) {
    this.mat = materialPiezas(r);
    this.grupo.add(...this.capas); this.encender([new THREE.Vector3()]); this.encender([]);
    for (const g of [PALO, CANTO, TABLA, POSTE, HOJAS_TECHO, PAJA_TECHO, ...FONDO_REFUGIO]) { const m = new THREE.InstancedMesh(g, this.mat, TOPE); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; this.sueltas.set(g, m); this.grupo.add(m); }
  }
  private partesDe(e: Edificio): Parte[][] { let l = this.partes.get(e.id); if (!l) this.partes.set(e.id, (l = new Armador(this.mapa.altura).partes(e))); return l; }
  rehacer(a: Aldea) {
    const pilas = a.fuentes.filter((f) => f.tipo === 'pila' && !f.fuera), obras = a.edificios.filter((e) => !e.terminado); this.enMano.clear();
    for (const g of a.gente) if (g.accion.tipo === 'construir') this.enMano.set(g.accion.edificio!, (this.enMano.get(g.accion.edificio!) ?? new Set()).add(g.accion.pieza!));
    for (const id of this.partes.keys()) if (!a.edificio(id)) this.partes.delete(id);
    [a.edificios.filter((e) => e.terminado), obras].forEach((lista, i) => {
      const firma = JSON.stringify([lista, i ? [...this.enMano].map(([k, v]) => [k, ...v]) : pilas]); if (firma === this.firmas[i]) return; this.firmas[i] = firma;
      const capa = this.capas[i], armador = new Armador(this.mapa.altura); for (const o of capa.children) (o as THREE.InstancedMesh).dispose(); capa.clear();
      for (const e of lista) armador.edificio(e, this.partesDe(e), this.enMano.get(e.id) ?? new Set()); if (!i) for (const p of pilas) armador.suelta(p.este, p.sur, p.material!, p.queda);
      const mallas = armador.mallas(this.mat, true); if (mallas.length) capa.add(...mallas); if (!i) this.encender(armador.fuegos);
    });
  }
  /** Las piezas que alguien está poniendo: salen de las manos, van hasta su lugar y se acomodan. */
  poniendo(a: Aldea, lugar: Map<number, THREE.Vector3>, parte: number) {
    const cuenta = new Map<THREE.BufferGeometry, number>(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e1 = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const g of a.gente) {
      const { tipo, edificio, pieza, falta, total } = g.accion, e = tipo === 'construir' ? a.edificio(edificio) : undefined, l = lugar.get(g.id); if (!e || !l) continue;
      const hecho = 1 - Math.max(0, falta - parte) / total, k = Math.min(1, Math.max(0, (hecho - 0.22) / 0.45)), va = k * k * (3 - 2 * k), golpe = hecho > 0.67 ? Math.abs(Math.sin(hecho * 40)) * 0.03 : 0;
      for (const x of this.partesDe(e)[pieza!] ?? []) {
        const malla = this.sueltas.get(x.g), n = cuenta.get(x.g) ?? 0; if (!malla || n >= TOPE) continue; cuenta.set(x.g, n + 1);
        x.m.decompose(p1, q1, e1); p0.set(l.x + Math.sin(g.mira) * 0.5, l.y + 0.95, l.z + Math.cos(g.mira) * 0.5); q0.setFromAxisAngle(ARRIBA, g.mira); q0.slerp(q1, va);
        p0.lerp(p1, va); p0.y += Math.sin(va * Math.PI) * 0.35 + golpe; e1.multiplyScalar(0.55 + 0.45 * va); malla.setMatrixAt(n, m.compose(p0, q0, e1));
      }
    }
    for (const [g, x] of this.sueltas) { x.count = cuenta.get(g) ?? 0; x.visible = x.count > 0; if (x.visible) x.instanceMatrix.needsUpdate = true; }
  }
  /** Altura, sobre los pies, del lugar donde va la pieza que alguien está poniendo: decide si se agacha o estira los brazos. */
  alturaDe(a: Aldea, edificio: number, pieza: number, pies: number): number { const e = a.edificio(edificio), l = e && this.partesDe(e)[pieza]; return l?.length ? l[0].m.elements[13] - pies : 0; }
  /** Los fuegos se arman una sola vez y después solo se ubican: armarlos cada vez trababa el juego. */
  encender(l: THREE.Vector3[]) {
    this.encendidos = l; while (this.fuegos.length < l.length) { const f = new Fuego(); this.fuegos.push(f); this.grupo.add(f.grupo); }
    this.fuegos.forEach((f, i) => { f.grupo.visible = i < l.length; if (l[i]) f.grupo.position.copy(l[i]); }); this.animado = -1;
  }
  /** Vuelven a verse después de haber hecho las sombras. */
  reponer() { for (const c of this.capas) for (const x of c.children as THREE.InstancedMesh[]) if (!x.count) x.count = x.userData.eran as number; }
  animar(reloj: number) { const t = Math.floor(reloj * 9) / 9; if (t === this.animado) return; this.animado = t; this.fuegos.forEach((f, i) => { if (f.grupo.visible) f.animar(t, i); }); }
}

/** El edificio transparente que se mueve con el dedo antes de confirmar, su piso y los árboles que habría que talar. */
export class Fantasma {
  readonly grupo = new THREE.Group(); private cuerpo = new THREE.Group(); private clave = '';
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.78 });
  /** Tramado que se ve a través de los árboles. */
  private detras = new THREE.MeshBasicMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true });
  private colorPiso = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthTest: false, depthWrite: false }); private colorFlecha = new THREE.MeshBasicMaterial({ color: '#fff3c0', depthTest: false, depthWrite: false });
  private piso = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.colorPiso);
  private flecha = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, -0.6)])).rotateX(-Math.PI / 2), this.colorFlecha);
  private marcas = new THREE.InstancedMesh(new THREE.RingGeometry(0.55, 0.8, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a3c', depthTest: false, depthWrite: false }), 40);
  constructor(private altura: Suelo) { this.detras.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); }; this.piso.renderOrder = 4; this.flecha.renderOrder = 5; this.marcas.renderOrder = 5; this.marcas.frustumCulled = false; this.grupo.add(this.cuerpo, this.marcas); this.grupo.visible = false; }
  mostrar(clave: string, este: number, sur: number, orientacion: Orientacion, bien: boolean, despejar: { este: number; sur: number }[]) {
    const t = tipoEdificio(clave);
    if (clave !== this.clave) {
      this.clave = clave; for (const o of this.cuerpo.children) if (o instanceof THREE.InstancedMesh) o.dispose(); this.cuerpo.clear();
      const armador = new Armador(() => 0), e: Edificio = { id: -1, clave, este: 0, sur: 0, ancho: t.ancho, alto: t.alto, orientacion: 'sur', puesto: {}, avance: 1, terminado: true, faltan: [], despejar: [], firme: true, guarda: {}, perdido: {} };
      armador.edificio(e, armador.partes(e), new Set());
      const atras = armador.mallas(this.detras, false); for (const x of atras) x.renderOrder = 6; this.cuerpo.add(...armador.mallas(this.mat, false), ...atras, this.piso, this.flecha); this.piso.scale.set(t.ancho, 1, t.alto); this.piso.position.y = 0.06; this.flecha.position.set(0, 0.07, t.alto / 2 + 0.25);
    }
    this.cuerpo.position.set(este, this.altura(este, sur) + 0.04, sur); this.cuerpo.rotation.y = GIRO[orientacion];
    this.mat.color.set(bien ? '#b9ffb0' : '#ff8a80'); this.colorPiso.color.set(bien ? '#b6ff7d' : '#ff3b46'); this.detras.color.set(bien ? '#d5e769' : '#cf3546');
    const m = new THREE.Matrix4(); this.marcas.count = Math.min(40, despejar.length); despejar.slice(0, 40).forEach((f, i) => this.marcas.setMatrixAt(i, m.makeTranslation(f.este, this.altura(f.este, f.sur) + 0.1, f.sur))); this.marcas.instanceMatrix.needsUpdate = true;
    this.grupo.visible = true;
  }
  ocultar() { this.grupo.visible = false; }
}
