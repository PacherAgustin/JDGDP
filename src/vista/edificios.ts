import * as THREE from 'three';
import { Aldea, Cantidades, Edificio, MATERIALES, Orientacion, tipoEdificio, TipoEdificio } from '../sim/aldea';
import { Azar } from '../sim/azar';
import type { Mapa } from '../sim/mapa';
import { etapaDe, lugarEnElPiso, sinUsar, totalPiezas, zonasDe } from '../sim/obras';
import { ATADO, ATADURA, BOLSA, CANASTO, CANTO, ESTACA, FONDO_REFUGIO, formaDe, HOJAS_CUMBRERA, HOJAS_TECHO, MONTON, PAJA_TECHO, PALO, PEZ, PALO_ARCO, PALO_S, POSTE, SOGA, TABLA } from './piezas';
import { materialFino, piezasFinas } from './piezas-finas';
import { soloSombra } from './plantas';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

export const GIRO: Record<Orientacion, number> = { sur: 0, este: Math.PI / 2, norte: Math.PI, oeste: -Math.PI / 2 };
const ARRIBA = new THREE.Vector3(0, 1, 0);
type Suelo = (este: number, sur: number) => number;
/** Una forma puesta en su lugar definitivo. */
interface Parte { g: THREE.BufferGeometry; m: THREE.Matrix4 }
/** Diez por tipo. Dos edificios hechos uno después del otro nunca salen iguales. */
export const varianteDe = (id: number) => (Math.abs(id) * 7) % 10;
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
  /** Cuál de los diez ejemplares de su tipo es. Solo cambia cómo se ve: el lugar que ocupa, la entrada y lo que cuesta son iguales. */
  variante = 0;
  /** El azar de esta variante: siempre sale lo mismo para el mismo edificio. */
  azar(semilla: number) { return new Azar(semilla * 101 + this.variante * 7919 + 13); }
  /** Una medida repartida entre las diez variantes, para que ninguna repita: "orden" (1, 3, 7 o 9) cambia a cuál le toca cada una. */
  entre(orden: number, desde: number, hasta: number, corre = 0) { return desde + ((hasta - desde) * ((this.variante * orden + corre) % 10)) / 9; }
  /** Un palo derecho, arqueado o en S. */
  vara(v: Azar) { return [PALO, PALO_ARCO, PALO_S][v.entero(3)]; }
  private ubicar(e: Edificio) { this.variante = varianteDe(e.id); this.e = { este: e.este, sur: e.sur, giro: GIRO[e.orientacion], piso: this.suelo(e.este, e.sur) }; }
  /** Un palo entre dos puntos. */
  palo(a: [number, number, number], b: [number, number, number], grueso = 1, forma = PALO) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()), 'YXZ');
    this.poner(forma, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [r.x, r.y, r.z], [d.length(), grueso, grueso]);
  }
  /**
   * Una pila de un material dentro de un rectángulo del piso: base ancha, cada capa más chica que la de abajo y nunca una torre.
   * Crece hacia el fondo antes que hacia arriba. "z" es el medio del rectángulo; con "adelante" empieza desde su frente.
   */
  pila(m: string, n: number, x: number, z: number, ancho: number, fondo: number, y = 0, alRas = true, adelante = false) {
    const { forma, unidades } = formaDe(m), az = new Azar(m.length * 7 + 3), largo = forma === PALO || forma === ATADO, [dx, dz, dy, capas] = forma === PEZ ? [0.42, 0.17, 0.09, 4] : forma === PALO ? [1.15, 0.125, 0.105, 6] : forma === ATADO ? [0.74, 0.21, 0.17, 5] : forma === CANASTO ? [0.44, 0.44, 0.23, 2] : forma === CANTO ? [0.29, 0.25, 0.17, 3] : [0.34, 0.32, 0.24, 3];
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
    if (e.terminado) { if (e.clave === 'acopio') corral(this, t); if (t.capacidad) guardado(this, t, e.guarda); if (t.fuego) { if (e.prendido) this.fuego(); this.lena(e.lena); } return; }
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
  /** La leña que le queda al fuego, a un costado: un leño por cada uno. */
  private lena(horas: number) { const cada = MATERIALES.find((m) => m.combustible)?.combustible ?? 1, n = Math.ceil(horas / cada - 1e-6); for (let i = 0; i < n; i++) { const lado = i % 2 ? 1 : -1, j = i >> 1, capa = j >= 7 ? 1 : 0, k = j - capa * 7; this.poner(PALO, lado * (0.92 + (k % 7) * 0.075 + capa * 0.04), 0.05 + capa * 0.09, -0.25 - k * 0.012, [0, Math.PI / 2 + ((i * 7) % 5) * 0.02, 0], [0.55, 0.72, 0.72], true); } }
  /** Donde murió alguien queda un montón de piedras con una estaca. */
  tumba(este: number, sur: number) { this.e = { este, sur, giro: ((este * 3) % 1) - 0.5, piso: this.suelo(este, sur) }; for (let i = 0; i < 9; i++) { const g = i * 2.4, r = i ? 0.16 + (i % 3) * 0.1 : 0; this.poner(CANTO, Math.cos(g) * r * 0.8, 0.05 + (i < 4 ? 0.12 : 0), Math.sin(g) * r * 1.7, [0, i, 0], 0.95, true); } this.poner(ESTACA, 0, 0.05, -0.62, [0, 0, 0], [1.4, 1.5, 1.4], true); }
  fuego() { this.fuegos.push(new THREE.Vector3(this.e.este, this.e.piso, this.e.sur)); }
  /** Con "fino", cada pieza que tenga versión detallada la usa. */
  mallas(mat: THREE.Material, sombra: boolean, fino: THREE.Material | null = null): THREE.InstancedMesh[] {
    const finas = fino ? piezasFinas() : null;
    return [...this.piezas].filter(([g]) => fino || g !== ATADURA).map(([g, l]) => { const f = finas?.get(g), m = new THREE.InstancedMesh(f ?? g, f ? fino! : mat, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.userData.todas = (m.instanceMatrix.array as Float32Array).slice(); m.userData.de = g; m.castShadow = m.receiveShadow = sombra; m.frustumCulled = false; m.renderOrder = -1; if (sombra) soloSombra(m); return m; });
  }
}

/** El acopio no se construye: una baranda atrás y el frente abierto. */
const corral = (a: Armador, t: TipoEdificio) => {
  const x = t.ancho / 2 - 0.08, z = t.alto / 2 - 0.08, v = a.azar(3), medio = v.entre(-0.35, 0.35) * x, sube = v.entre(-0.05, 0.05), altos = [v.entre(0.98, 1.25), v.entre(0.95, 1.15), v.entre(0.98, 1.25)], rieles = [0.42, 0.85].map((y) => ({ y: y + v.entre(-0.05, 0.05), largo: v.entre(0.94, 1.06), palo: a.vara(v) }));
  [-x, medio, x].forEach((p, i) => a.poner(POSTE, p, 0, -z, [0, p, 0], [v.entre(0.95, 1.2), altos[i], v.entre(0.95, 1.2)], true));
  for (const p of [-x, x]) a.poner(POSTE, p, 0, z, [0, p, 0], [1, v.entre(0.45, 0.72), 1], true);
  for (const r of rieles) { a.poner(r.palo, 0, r.y, -z, [0, 0, sube], [t.ancho * 0.96 * r.largo, 0.9, 0.9], true); for (const p of [-x + 0.03, medio, x - 0.03]) a.poner(ATADURA, p, r.y + p * sube, -z, [0, 0.35, Math.PI / 2], [1.3, 1.12, 1.12], true); }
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
  const v = a.azar(5), total = t.costo.piedra, palos = t.costo.madera, aro = v.entre(0.55, 0.61), oval = v.entre(0.94, 1.06), tam = (aro * 6.283) / total / 0.39, armado = a.variante % 3, piedras = Array.from({ length: total }, () => [v.entre(0.9, 1.12), v.entre(-0.03, 0.03), v.entre(0, 6)]), leños = Array.from({ length: palos }, () => [a.vara(v), v.entre(0.78, 0.94), v.entre(-0.12, 0.12)] as const);
  return [[], Array.from({ length: total }, (_, i) => () => { const g = ((i + Math.round(total * 0.375) + 0.5) / total) * 6.283 + 3.927, [k, r, q] = piedras[i]; a.poner(CANTO, Math.cos(g) * (aro + r) * oval, 0.08, (Math.sin(g) * (aro + r)) / oval, [q, i * 2, 0], tam * k, true); }),
    Array.from({ length: palos }, (_, i) => () => {
      const [g0, largo, corre] = leños[i], g = (i / palos) * 6.283 + corre;
      if (armado === 1) { const piso = Math.floor(i / 2), l = i % 2 ? 1 : -1; a.poner(g0, piso % 2 ? 0 : l * 0.15, 0.1 + piso * 0.1, piso % 2 ? l * 0.15 : 0, [0, (piso % 2 ? 0 : Math.PI / 2) + corre, 0], largo * 0.8); } // en cuadro, de a dos
      else if (armado === 2) a.poner(g0, Math.cos(g) * 0.3, 0.17, Math.sin(g) * 0.3, [0, -g, -0.28], largo * 0.85); // en estrella
      else a.poner(g0, Math.cos(g) * 0.2, 0.34, Math.sin(g) * 0.2, [0, -g, -1.02 + corre * 0.5], largo); // parados, en punta
    })];
};

/**
 * En el refugio y el almacén cada función de estas listas pone una sola pieza, y cada pieza es una unidad de la receta. Las variantes mueven, alargan o cambian de lugar esas mismas piezas: nunca agregan ni sacan.
 * El orden es el de las zonas de los datos: lo que se pone va donde está parada la persona.
 */
type Poner = () => void;

/** Dos aguas de ramas y hojas apoyadas en una vara larga, abierto adelante. */
const refugio: Dibujo = (a, t) => {
  const v = a.azar(11), x = (t.ancho / 2 - 0.05) * a.entre(7, 0.86, 1), z = t.alto / 2 - 0.1, atras = a.entre(3, 1.6, 2.1), adelante = atras * a.entre(9, 0.96, 1.16, 4), alto = (s: number) => atras + (adelante - atras) * ((s / z + 1) / 2), cruce = v.entre(0.1, 0.24), sale = v.entre(0.12, 0.42), lado = a.variante % 2 ? 1 : -1, inclina = (adelante - atras) / (2 * z);
  // Atrás y adelante, dos palos cruzados; encima, la vara.
  const cruz = (s: number): Poner[] => [-1, 1].map((l) => { const g = v.entre(1.05, 1.4), pasa = v.entre(0.1, 0.34), p = a.vara(v); return () => a.palo([l * x, -0.1, s], [-l * cruce * (1 + pasa), alto(s) + 0.1 + pasa, s], g, p); });
  const vara: Poner = () => a.palo([0, alto(-z) + 0.02, -z - 0.15], [0, alto(z) + 0.02, z + sale], 1.3), cama: Poner = () => a.poner(TABLA, 0, 0.05, -0.1, [0, 0, 0], [t.ancho * 0.7, 1, 8], true);
  const costilla = (l: number, s: number): Poner => { const p = a.vara(v), g = v.entre(0.85, 1.15); return () => a.palo([l * x, -0.1, s], [0, alto(s), s], g, p); }, dos = (l: number) => [costilla(l, l * v.entre(0.25, 0.5)), costilla(l, -l * v.entre(0.25, 0.5))];
  const costados: Record<number, Poner[]> = { 1: dos(1), [-1]: dos(-1) }; let frente = cama;
  // Algunos cambian una costilla por un puntal, por un tronco para sentarse o por un palo que cierra media entrada: la cantidad es la misma.
  const cual = a.variante % 5; if (cual === 1 || cual === 4) frente = () => a.palo([0, -0.05, z + sale + 0.12], [0, alto(z) - 0.02, z + sale * 0.7], 1.05, PALO_ARCO); if (cual === 2) frente = () => a.poner(PALO, -lado * (x - 0.42), 0.09, z + 0.16, [0, lado * 0.25, 0], [0.75, 1.9, 1.9], true);
  if (frente !== cama) costados[lado] = [costilla(lado, v.entre(-0.15, 0.15)), cama]; if (cual > 2) costados[-lado] = [costilla(-lado, v.entre(-0.2, 0.1)), () => a.palo([-lado * x * 0.66, -0.05, z + 0.12], [-lado * 0.05, alto(z) * 0.78, z + 0.02], 0.95, PALO_S)];
  // De abajo hacia arriba, para que cada hilera tape a la anterior. La última pieza cierra la cumbre.
  const techo: Poner[] = [-1, 1].flatMap((l) => [-l * 0.5, l * 0.5].flatMap((c) => [0, 1, 2].map((fila) => { const mueve = v.entre(-0.035, 0.035), gira = v.entre(-0.03, 0.03); return () => {
    const k = (fila + 0.42) / 3, h = alto(c * z), largo = Math.hypot(x, h); a.poner(HOJAS_TECHO, l * x * (1 - k), h * k + 0.07 + fila * 0.014, c * z * 1.02 + 0.04 + mueve, [Math.atan2(h, x), (l * Math.PI) / 2, gira + l * inclina * k], [z * 1.09, 1, (largo / 3) * 1.14]); // acostada sobre la pendiente
  }; })));
  techo.push(() => a.poner(HOJAS_CUMBRERA, 0, alto(0) + 0.07, 0.04, [0, Math.PI / 2, inclina], [2.2 * z, 1.05, 1]));
  // El fondo cierra el triángulo entero.
  const fondo = FONDO_REFUGIO.map((g): Poner => () => a.poner(g, 0, 0, -z + 0.02, [0, 0, 0], [x / (t.ancho / 2 - 0.05), atras / 1.95, 1]));
  return [[], [...cruz(-z), ...cruz(z), vara, frente, ...costados[1], ...costados[-1]], fondo, techo];
};

/** Galpón abierto: piso de tablas anchas, paredes bajas de troncos gruesos, dos postes altos que sostienen la cumbre y techo de paja a dos aguas. Vale para cualquier edificio sin dibujo propio. */
const galpon: Dibujo = (a, t) => {
  const v = a.azar(17), x = t.ancho / 2 - 0.12, z = t.alto / 2 - 0.1, alto = Math.min(1.8, t.ancho * 0.55) * a.entre(3, 0.86, 1.12), cumbre = alto + z * a.entre(7, 0.42, 0.95, 4), centro = z * a.entre(9, -0.34, 0.24, 2), alero = a.entre(1, 0.22, 0.5, 3), vuelo = a.entre(3, 0.14, 0.46, 7);
  const corre = v.entre(-0.12, 0.12), cimientos = Array.from({ length: 10 }, (_, i): Poner => { const tam = v.entre(1.45, 1.95), chato = v.entre(0.8, 1.1), g = (i / 10) * 6.283 + corre + v.entre(-0.06, 0.06), s = Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))); return () => a.poner(CANTO, (Math.cos(g) / s) * x, 0.03, (Math.sin(g) / s) * z, [0, i * 1.7, 0], [tam, tam * chato * 0.85, tam], true); });
  // Los de las esquinas llegan a las vigas; los del medio, a la cumbre.
  const postes = [[-x, -z], [x, -z], [x, centro], [x, z], [-x, z], [-x, centro]].map(([px, pz]): Poner => { const g = v.entre(1.22, 1.6), h = pz === centro ? cumbre : alto; return () => a.poner(POSTE, px, -0.4, pz, [0, px, 0], [g, h + 0.4, g]); });
  const paso = (2 * z) / 6, piso = Array.from({ length: 6 }, (_, i): Poner => { const punta = v.entre(-0.06, 0.12), corta = v.entre(0, 0.08); return () => a.poner(TABLA, punta / 2, 0.16, -z + paso * (i + 0.5), [0, 0, 0], [2 * x + 0.12 + punta - corta, 1, (paso * 0.96) / 0.2]); });
  // Dos troncos a cada costado y cuatro atrás. Según la variante van juntos, como un zócalo, o separados hasta el techo, como una baranda.
  const pared = (n: number, orden: number, corren: number) => { const g = v.entre(2.35, 2.75), junto = 0.108 * g, tope = (alto - 0.5) / n, sep = junto + (Math.max(junto, Math.min(tope, n > 2 ? tope : 0.62)) - junto) * a.entre(orden, 0, 1, corren); return Array.from({ length: n }, (_, i) => ({ y: 0.2 + junto / 2 + i * sep, g: g * v.entre(0.94, 1.05), punta: v.entre(0.04, 0.24), corre: v.entre(-0.05, 0.05) })); };
  const costado = (px: number, orden: number, corren: number): Poner[] => pared(2, orden, corren).map((p) => { const hasta = z * a.entre(orden, -0.1, 0.98, corren + 3), largo = z + hasta + p.punta; return () => a.poner(PALO, px, p.y, (hasta - z) / 2 - 0.02, [0, Math.PI / 2, 0], [largo, p.g, p.g]); });
  const paredes = [...costado(x, 7, 0), ...pared(4, 3, 1).map((p): Poner => () => a.poner(PALO, p.corre, p.y, -z, [0, 0, 0], [2 * x + p.punta, p.g, p.g])), ...costado(-x, 3, 5)];
  const viga = (pz: number): Poner => { const p = a.vara(v), g = v.entre(1.35, 1.6), s = v.entre(0.1, 0.3); return () => a.palo([-x - s, alto, pz], [x + s, alto, pz], g, p); };
  // La cuarta viga cambia de lugar: un tirante de adelante hacia atrás, o una diagonal a un costado del frente.
  const cual = a.variante % 3, tx = a.entre(9, -0.5, 0.5) * x, l = cual === 1 ? 1 : -1, cuarta: Poner = cual ? () => a.palo([l * x, alto - 0.62, z], [l * (x - 0.62), alto - 0.02, z], 1.2, PALO_ARCO) : () => a.palo([tx, alto + 0.05, -z - 0.15], [tx, alto + 0.05, z + 0.2], 1.35);
  const vigas = [viga(z), viga(-z), () => a.palo([-x - vuelo - 0.04, cumbre, centro], [x + vuelo + 0.04, cumbre, centro], 1.5), cuarta];
  // Cuatro columnas de dos paños por lado: el de abajo primero, y el de arriba lo pisa y tapa la cumbre.
  const ancho = (2 * x + 2 * vuelo) / 4, techo = [1, -1].flatMap((s) => { const base = s > 0 ? z - centro : z + centro, baja = Math.atan2(cumbre - alto, base), largo = Math.hypot(base, cumbre - alto) + alero; return [0, 1, 2, 3].flatMap((c) => [0.66, 0.23].map((k): Poner => { const d = largo * k + v.entre(-0.03, 0.03), px = -s * (c - 1.5) * ancho; return () => a.poner(PAJA_TECHO, px, cumbre + 0.09 - Math.sin(baja) * d + (1 - k) * 0.06, centro + s * Math.cos(baja) * d, [baja - 0.05, s > 0 ? 0 : Math.PI, 0], [ancho * 1.03, 1.25, largo * 0.51]); })); });
  const todo = [[], cimientos, postes, piso, paredes, vigas, techo]; if (t.clave === 'almacen') return todo;
  const lista = todo.flat(), n = totalPiezas(t); let p = 0; return t.etapas.map((e) => { const desde = Math.round((p * lista.length) / n); p += e.piezas; return lista.slice(desde, Math.round((p * lista.length) / n)); });
};
const DIBUJOS: Record<string, Dibujo> = { fogata, refugio, almacen: galpon };
/** Qué piezas se ven en cada paso de una obra, sin dibujar nada: para comprobar que coinciden con la receta. */
export const piezasALaVista = (clave: string, id: number): THREE.BufferGeometry[][] => { const t = tipoEdificio(clave); return new Armador(() => 0).partes({ id, clave, este: 0, sur: 0, ancho: t.ancho, alto: t.alto, orientacion: 'sur' } as Edificio).map((l) => l.map((x) => x.g)); };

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
  private mat: THREE.Material; private fino: THREE.Material | null = null; private firmas = ['', ''];
  /** Lo terminado y las obras van por separado: cada pieza que se pone solo rehace las obras. */
  private capas = [new THREE.Group(), new THREE.Group()]; private fuegos: Fuego[] = []; private animado = -1;
  private partes = new Map<number, Parte[][]>(); private sueltas = new Map<THREE.BufferGeometry, THREE.InstancedMesh>(); private enMano = new Map<number, Set<number>>();
  /** Dónde hay fuego encendido, para alumbrar de noche. */
  encendidos: THREE.Vector3[] = [];
  constructor(private mapa: Mapa, private r: Recursos) {
    this.mat = materialPiezas(r);
    this.grupo.add(...this.capas); this.encender([new THREE.Vector3()]); this.encender([]);
    for (const g of [PALO, PALO_ARCO, PALO_S, ATADURA, CANTO, TABLA, POSTE, HOJAS_TECHO, PAJA_TECHO, ...FONDO_REFUGIO]) { const m = new THREE.InstancedMesh(g, this.mat, TOPE); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; this.sueltas.set(g, m); this.grupo.add(m); }
  }
  /** Pasa a las piezas detalladas o a las de siempre. Después hay que llamar a "rehacer". */
  detallar(si: boolean) {
    if (si === !!this.fino) return; this.fino = si ? materialFino(this.r) : null; this.firmas = ['', ''];
    const finas = si ? piezasFinas() : null; for (const [g, m] of this.sueltas) { m.geometry = finas?.get(g) ?? g; m.material = this.fino && finas!.has(g) ? this.fino : this.mat; }
  }
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private esf = new THREE.Sphere();
  /** Manda a dibujar solo las piezas que se ven o que pueden hacer sombra en lo que se ve. Cada clase de pieza cambia de detalle a una distancia apenas distinta, para que no se note el salto. */
  elegir(cam: THREE.OrthographicCamera, distancia: number, hasta: number) {
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.esf.radius = 11;
    const cerca = this.fino && piezasFinas(), lejos = this.fino && piezasFinas(false);
    for (const c of this.capas) c.children.forEach((o, j) => {
      const m = o as THREE.InstancedMesh, { todas, de } = m.userData as { todas: Float32Array; de: THREE.BufferGeometry }, d = m.instanceMatrix.array as Float32Array; let n = 0;
      for (let i = 0; i < todas.length; i += 16) { this.esf.center.set(todas[i + 12], todas[i + 13], todas[i + 14]); if (this.frustum.intersectsSphere(this.esf)) { d.set(todas.subarray(i, i + 16), n * 16); n++; } }
      m.count = m.userData.eran = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = n > 0;
      if (cerca && lejos && cerca.has(de)) m.geometry = (distancia > hasta * (0.9 + (0.2 * (j % 7)) / 6) ? lejos : cerca).get(de)!;
    });
  }
  private partesDe(e: Edificio): Parte[][] { let l = this.partes.get(e.id); if (!l) this.partes.set(e.id, (l = new Armador(this.mapa.altura).partes(e))); return l; }
  rehacer(a: Aldea) {
    const pilas = a.fuentes.filter((f) => f.tipo === 'pila' && !f.fuera), obras = a.edificios.filter((e) => !e.terminado); this.enMano.clear();
    for (const g of a.gente) if (g.accion.tipo === 'construir') this.enMano.set(g.accion.edificio!, (this.enMano.get(g.accion.edificio!) ?? new Set()).add(g.accion.pieza!));
    // A quien cayó por el frío le encienden un fuego al lado.
    const ayuda = a.gente.flatMap((g) => { const c = g.accion.tipo === 'socorrer' && a.gente.find((x) => x.id === g.socorre); return c && c.caido?.causa === 'frio' ? [[c.este + 0.9, c.sur + 0.1]] : []; });
    for (const id of this.partes.keys()) if (!a.edificio(id)) this.partes.delete(id);
    [a.edificios.filter((e) => e.terminado), obras].forEach((lista, i) => {
      const firma = JSON.stringify([lista, i ? [...this.enMano].map(([k, v]) => [k, ...v]) : [pilas, a.muertes.length, ayuda]], (k, v) => (k === 'lena' ? Math.ceil(v * 2) : v)); if (firma === this.firmas[i]) return; this.firmas[i] = firma;
      const capa = this.capas[i], armador = new Armador(this.mapa.altura); for (const o of capa.children) (o as THREE.InstancedMesh).dispose(); capa.clear();
      for (const e of lista) armador.edificio(e, this.partesDe(e), this.enMano.get(e.id) ?? new Set()); if (!i) { for (const p of pilas) armador.suelta(p.este, p.sur, p.material!, p.queda); for (const m of a.muertes) armador.tumba(m.este, m.sur); for (const [x, z] of ayuda) armador.fuegos.push(new THREE.Vector3(x, this.mapa.altura(x, z), z)); }
      const mallas = armador.mallas(this.mat, true, this.fino); if (mallas.length) capa.add(...mallas); if (!i) this.encender(armador.fuegos);
    });
  }
  /** Las piezas que alguien está poniendo: salen de las manos, van hasta su lugar y se acomodan. */
  poniendo(a: Aldea, lugar: Map<number, THREE.Vector3>, parte: number) {
    const cuenta = new Map<THREE.BufferGeometry, number>(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e1 = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const g of a.gente) {
      const { tipo, edificio, pieza, falta, total } = g.accion, e = tipo === 'construir' ? a.edificio(edificio) : undefined, l = lugar.get(g.id); if (!e || !l) continue;
      const hecho = 1 - Math.max(0, falta - parte) / total, k = Math.min(1, Math.max(0, (hecho - 0.22) / 0.45)), va = k * k * (3 - 2 * k), golpe = hecho > 0.67 ? Math.abs(Math.sin(hecho * 40)) * 0.03 : 0;
      for (const x of this.partesDe(e)[pieza!] ?? []) {
        const malla = this.sueltas.get(x.g), n = cuenta.get(x.g) ?? 0; if (!malla || n >= TOPE || (x.g === ATADURA && !this.fino)) continue; cuenta.set(x.g, n + 1);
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
  mostrar(clave: string, este: number, sur: number, orientacion: Orientacion, bien: boolean, despejar: { este: number; sur: number }[], id = 0) {
    const t = tipoEdificio(clave);
    // Se muestra la misma variante que se va a construir.
    if (`${clave}${id}` !== this.clave) {
      this.clave = `${clave}${id}`; for (const o of this.cuerpo.children) if (o instanceof THREE.InstancedMesh) o.dispose(); this.cuerpo.clear();
      const armador = new Armador(() => 0), e: Edificio = { id, clave, este: 0, sur: 0, ancho: t.ancho, alto: t.alto, orientacion: 'sur', puesto: {}, avance: 1, terminado: true, faltan: [], despejar: [], firme: true, guarda: {}, perdido: {}, lena: 0, prendido: true };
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
