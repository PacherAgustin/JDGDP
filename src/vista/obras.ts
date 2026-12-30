import * as THREE from 'three';
import { Azar } from '../sim/azar';
import { type Cantidades, type Construccion, construccion, costoDe, MATERIALES } from '../sim/cosas';
import type { Bolsa } from '../sim/inventario';
import type { Bulto, Juego } from '../sim/juego';
import { etapaDe, lugarEnElPiso, type Obra, type Orientacion, terminada, zonasDe } from '../sim/obras';
import { formaDelRefugio, repartida, varianteDe } from '../sim/relieve';
import { recortar } from './despeje';
import { claseDe, type Pieza } from './gestos';
import { ATADO, ATADURA, BOLSA, BOLSA_FIBRAS, CANASTO, CANTO, ESTACA, FONDO_REFUGIO, formaDe, HACHA, HOJAS_CUMBRERA, HOJAS_TECHO, MOCHILA, MONTON, PALO, PALO_ARCO, PALO_S, SOGA, TABLA } from './piezas';
import { materialFino, piezasFinas } from './piezas-finas';
import { soloSombra } from './plantas';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

export const GIRO: Record<Orientacion, number> = { sur: 0, este: Math.PI / 2, norte: Math.PI, oeste: -Math.PI / 2 };
const ARRIBA = new THREE.Vector3(0, 1, 0);
/** Qué hay en un montón, en el orden de los datos, con las bolsas al final. */
const todoLoDe = (c: Cantidades, bolsas: Bolsa[] = []): [string, number][] => MATERIALES.map((m): [string, number] => [m.clave, (c[m.clave] ?? 0) + bolsas.filter((b) => b.clave === m.clave).length]).filter(([, n]) => n > 0);
type Suelo = (este: number, sur: number) => number;
/** Una forma puesta en su lugar definitivo. */
interface Parte { g: THREE.BufferGeometry; m: THREE.Matrix4 }
export { varianteDe };
type Escala = number | [number, number, number];

/**
 * Arma una construcción con piezas sueltas. Trabaja mirando al sur: x crece hacia el este, z hacia el frente, y el centro es (0, 0).
 * Después se gira hacia donde mire. No sabe nada de la partida: también sirve para mostrar una antes de colocarla.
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
  partes(e: Obra): Parte[][] {
    const t = construccion(e.clave); this.ubicar(e); const dibujo = DIBUJOS[e.clave](this, t), r: Parte[][] = [];
    t.etapas.forEach((et, i) => {
      const l = dibujo[i] ?? [], base = r.length; for (let k = 0; k < et.piezas; k++) r.push([]);
      // Si el dibujo viene separado por zonas, cada una reparte lo suyo entre sus piezas.
      const reparto = (Array.isArray(l[0]) ? zonasDe(et).map((z, k) => [z, l[k] ?? []]) : [[r.slice(base).map((_, k) => k), l]]) as [number[], (() => void)[]][];
      for (const [z, fs] of reparto) fs.forEach((f, j) => { this.captura = r[base + z[Math.floor((j * z.length) / fs.length)]]; f(); }); this.captura = null;
    });
    return r;
  }
  /** Cuál de los diez ejemplares de su tipo es. Solo cambia cómo se ve: el lugar que ocupa, la entrada y lo que cuesta son iguales. */
  variante = 0; id = 0;
  /** El azar de esta variante: siempre sale lo mismo para el mismo edificio. */
  azar(semilla: number) { return new Azar(semilla * 101 + this.variante * 7919 + 13); }
  /** Una medida repartida entre las diez variantes, para que ninguna repita: "orden" (1, 3, 7 o 9) cambia a cuál le toca cada una. */
  entre(orden: number, desde: number, hasta: number, corre = 0) { return repartida(this.variante, orden, desde, hasta, corre); }
  /** Un palo derecho, arqueado o en S. */
  vara(v: Azar) { return [PALO, PALO_ARCO, PALO_S][v.entero(3)]; }
  private ubicar(e: { id: number; este: number; sur: number; orientacion: Orientacion }) { this.variante = varianteDe(e.id); this.id = e.id; this.e = { este: e.este, sur: e.sur, giro: GIRO[e.orientacion], piso: this.suelo(e.este, e.sur) }; }
  /** Un palo entre dos puntos. */
  palo(a: [number, number, number], b: [number, number, number], grueso = 1, forma = PALO) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()), 'YXZ');
    this.poner(forma, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [r.x, r.y, r.z], [d.length(), grueso, grueso]);
  }
  /**
   * Una pila de un material dentro de un rectángulo del piso: base ancha, cada capa más chica que la de abajo y nunca una torre.
   * Crece hacia el fondo antes que hacia arriba. "z" es el medio del rectángulo.
   */
  pila(m: string, n: number, x: number, z: number, ancho: number, fondo: number) {
    const { forma, unidades, largo, pila: [dx, dz, dy, capas, k] } = formaDe(m), az = new Azar(m.length * 7 + 3), parejo = largo || forma === CANASTO, gira = (forma === CANTO || forma === BOLSA) ? 6 : forma === BOLSA_FIBRAS || forma === MOCHILA ? 0.3 : 0.03;
    const cx = Math.max(1, Math.floor((ancho + 0.06) / dx)), tope = Math.max(1, Math.floor((fondo + 0.06) / dz)), enCapa = (cz: number, c: number) => Math.max(0, cx - (parejo ? 0 : c)) * Math.max(0, cz - c);
    const entran = (cz: number) => { let s = 0; for (let c = 0; c < capas; c++) s += enCapa(cz, c); return s; };
    let cz = 1; const pide = Math.ceil(n / unidades); while (cz < tope && entran(cz) < pide) cz++;
    let quedan = Math.min(pide, entran(cz));
    for (let c = 0; quedan > 0 && c < capas; c++) {
      const fx = parejo ? cx : cx - c, fz = cz - c;
      // De adelante hacia atrás, para que lo poco que haya quede a la vista.
      for (let j = fz - 1; j >= 0; j--) for (let i = 0; i < fx && quedan > 0; i++, quedan--)
        this.poner(forma, x + (i - (fx - 1) / 2) * dx + az.entre(-0.015, 0.015), (forma === CANASTO || forma === BOLSA_FIBRAS || forma === MOCHILA ? 0 : forma === ATADO ? 0.1 : dy * 0.55) + c * dy, z + (j - (fz - 1) / 2) * dz, forma === HACHA ? [Math.PI / 2, az.entre(-0.3, 0.3), 0] : [0, (forma === CANTO || forma === BOLSA ? 0 : -gira) + az.entre(0, 1) * gira * (forma === CANTO || forma === BOLSA ? 1 : 2), 0], forma === ATADO ? [Math.min(1, ancho / 0.78), 1, 1] : k, true);
    }
  }
  /** Varias pilas en un rectángulo: lo largo va en su propia fila, de lado a lado, y lo chico comparte. */
  private pilas(l: [string, number][], ancho: number, fondo: number) {
    const filas: [string, number][][] = [], mide = (m: string) => formaDe(m).pila[0], largas = l.filter(([m]) => mide(m) > ancho * 0.52).sort((a, b) => mide(b[0]) - mide(a[0])), chicas = l.filter(([m]) => mide(m) <= ancho * 0.52), porFila = Math.max(2, Math.floor(ancho / 0.45)); for (const x of largas) filas.push([x]); for (let i = 0; i < chicas.length; i += porFila) filas.push(chicas.slice(i, i + porFila));
    filas.forEach((f, k) => f.forEach(([m, n], i) => this.pila(m, n, ((i + 0.5) / f.length - 0.5) * ancho, ((k + 0.5) / filas.length - 0.5) * fondo, ancho / f.length - 0.06, fondo / filas.length - 0.03)));
  }
  /** Lo que ya está puesto de una construcción. */
  obra(o: Obra, partes: Parte[][]) {
    const t = construccion(o.clave), lista = terminada(o); this.ubicar(o); partes.forEach((l, p) => { if (p < o.hechas) for (const x of l) this.agregar(x.g, x.m); });
    if (lista) { if (t.capacidad) this.guardado(t, o); if (t.fuego) { if (o.lena) this.fuegos.push(new THREE.Vector3(o.este, this.e.piso, o.sur)); this.lena(o.lena ?? 0); } return; }
    // Estacas y soga marcan el lugar hasta que sube la estructura, y queda la tierra removida donde se cavó.
    const x = t.ancho / 2, z = t.alto / 2, puntos: [number, number][] = [[-x, -z], [x, -z], [x, z], [-x, z]], { etapa } = etapaDe(t, o.hechas); if (t.etapas.length < 2) return;
    if (etapa < 2) for (const [i, [px, pz]] of puntos.entries()) { this.poner(ESTACA, px, 0, pz, [0, i, 0], 1, true); const [qx, qz] = puntos[(i + 1) % 4], largo = Math.hypot(qx - px, qz - pz); this.poner(SOGA, (px + qx) / 2, 0.36, (pz + qz) / 2, [0, pz === qz ? 0 : Math.PI / 2, 0], [largo, 1, 1], true); }
    if (etapa < 2 && t.etapas[0].gesto === 'cavar') for (let k = 0; k < Math.min(o.hechas, t.etapas[0].piezas); k++) { const [u, v] = lugarEnElPiso(t.etapas[0], k); this.poner(MONTON, u * (x - 0.1), 0, v * (z - 0.1), [0, k, 0], 1, true); }
  }
  /** Lo guardado, cada material en su lugar y en la cantidad real. */
  private guardado(t: Construccion, o: Obra) { const l = todoLoDe(o.guarda ?? {}, o.bolsas); this.pilas(l, t.ancho - 0.3, t.alto - 0.3); }
  /** Cosas en el suelo, y las bolsas que se dejaron. */
  bulto(b: Bulto) { this.e = { este: b.este, sur: b.sur, giro: (b.id * 2.7) % 3, piso: this.suelo(b.este, b.sur) }; const l = todoLoDe(b.cosas, b.bolsas), lado = Math.min(1.5, 0.5 + l.length * 0.22); this.pilas(l, lado, l.length > 1 ? lado * 0.9 : 0.6); }
  /** La leña que le queda al fuego, a un costado: un palo por cada hora. */
  private lena(horas: number) { const n = Math.ceil(horas - 1e-6); for (let i = 0; i < n; i++) { const lado = i % 2 ? 1 : -1, j = i >> 1, capa = j >= 7 ? 1 : 0, k = j - capa * 7; this.poner(PALO, lado * (0.6 + (k % 7) * 0.075 + capa * 0.04), 0.05 + capa * 0.09, -0.05 - k * 0.012, [0, Math.PI / 2 + ((i * 7) % 5) * 0.02, 0], [0.55, 0.72, 0.72], true); } }
  /** Con "fino", cada pieza que tenga versión detallada la usa. */
  mallas(mat: THREE.Material, sombra: boolean, fino: THREE.Material | null = null): THREE.InstancedMesh[] {
    const finas = fino ? piezasFinas() : null;
    return [...this.piezas].filter(([g]) => fino || g !== ATADURA).map(([g, l]) => { const f = finas?.get(g), m = new THREE.InstancedMesh(f ?? g, f ? fino! : mat, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.userData.todas = (m.instanceMatrix.array as Float32Array).slice(); m.userData.de = g; m.castShadow = m.receiveShadow = sombra; m.frustumCulled = false; m.renderOrder = -1; if (sombra) soloSombra(m); return m; });
  }
}

/** Las partes de cada etapa de la obra, en el mismo orden que en los datos; si la etapa tiene zonas, pueden venir separadas igual. */
type Dibujo = (a: Armador, t: Construccion) => ((() => void)[] | (() => void)[][])[];

const fogata: Dibujo = (a, t) => {
  // Una piedra por cada una que se lleva, del tamaño que entra en una mano: unos veinte centímetros. El aro sale de cuántas pide la obra, y empieza girado para que ninguna quede justo detrás del fuego.
  const v = a.azar(5), total = costoDe(t).piedra, palos = costoDe(t)['cualquier-rama'], aro = Math.max(0.27, (total * 0.235) / 6.283) * v.entre(0.97, 1.05), oval = v.entre(0.94, 1.06), tam = 0.52, armado = a.variante % 3, piedras = Array.from({ length: total }, () => [v.entre(0.9, 1.12), v.entre(-0.015, 0.015), v.entre(0, 6)]), leños = Array.from({ length: palos }, () => [a.vara(v), v.entre(0.46, 0.56), v.entre(-0.12, 0.12)] as const);
  return [[], Array.from({ length: total }, (_, i) => () => { const g = ((i + Math.round(total * 0.375) + 0.5) / total) * 6.283 + 3.927, [k, r, q] = piedras[i]; a.poner(CANTO, Math.cos(g) * (aro + r) * oval, 0.045, (Math.sin(g) * (aro + r)) / oval, [q, i * 2, 0], tam * k, true); }),
    Array.from({ length: palos }, (_, i) => () => {
      const [g0, largo, corre] = leños[i], g = (i / palos) * 6.283 + corre;
      if (armado === 1) { const piso = Math.floor(i / 2), l = i % 2 ? 1 : -1; a.poner(g0, piso % 2 ? 0 : l * 0.09, 0.05 + piso * 0.07, piso % 2 ? l * 0.09 : 0, [0, (piso % 2 ? 0 : Math.PI / 2) + corre, 0], [largo * 0.85, 0.7, 0.7]); } // en cuadro, de a dos
      else if (armado === 2) a.poner(g0, Math.cos(g) * 0.18, 0.1, Math.sin(g) * 0.18, [0, -g, -0.28], [largo * 0.85, 0.7, 0.7]); // en estrella
      else a.poner(g0, Math.cos(g) * 0.13, 0.2, Math.sin(g) * 0.13, [0, -g, -1.02 + corre * 0.5], [largo, 0.7, 0.7]); // parados, en punta
    })];
};

/**
 * Cada función de estas listas pone una sola pieza, y cada pieza es una unidad de la receta. Las variantes mueven, alargan o cambian de lugar esas mismas piezas: nunca agregan ni sacan.
 * El orden es el de las zonas de los datos.
 */
type Poner = () => void;

/** Dos aguas de ramas y hojas apoyadas en una vara larga, abierto adelante. */
const refugio: Dibujo = (a, t) => {
  const v = a.azar(11), { x, z, atras, adelante } = formaDelRefugio(a.id, t.ancho, t.alto), alto = (s: number) => atras + (adelante - atras) * ((s / z + 1) / 2), cruce = v.entre(0.1, 0.24), sale = v.entre(0.12, 0.42), lado = a.variante % 2 ? 1 : -1, inclina = (adelante - atras) / (2 * z);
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

/** Cuatro ramas en el suelo marcan el lugar para guardar. */
const acopio: Dibujo = (a, t) => {
  const v = a.azar(3), x = t.ancho / 2 - 0.04, z = t.alto / 2 - 0.04;
  return [([[0, -z, 0], [x, 0, 1], [0, z, 0], [-x, 0, 1]] as const).map(([px, pz, parada]): Poner => { const p = a.vara(v), largo = (parada ? t.alto : t.ancho) * v.entre(0.94, 1.12), g = v.entre(1.15, 1.5), corre = v.entre(-0.08, 0.08), tuerce = v.entre(-0.05, 0.05); return () => a.poner(p, px + (parada ? 0 : corre), 0.06, pz + (parada ? corre : 0), [0, (parada ? Math.PI / 2 : 0) + tuerce, 0], [largo, g, g], true); })];
};
const DIBUJOS: Record<string, Dibujo> = { fogata, refugio, acopio };
/** Qué piezas se ven en cada paso de una obra, sin dibujar nada: para comprobar que coinciden con la receta. */
export const piezasALaVista = (clave: string, id: number): THREE.BufferGeometry[][] => new Armador(() => 0).partes({ id, clave, este: 0, sur: 0, orientacion: 'sur', hechas: 0 }).map((l) => l.map((x) => x.g));

/** Un fuego encendido: llamas, humo y resplandor en el piso. */
class Fuego {
  readonly grupo = new THREE.Group(); private llamas: THREE.Mesh[] = [];
  private humo = new THREE.InstancedMesh(Fuego.cubo, Fuego.gris, 9);
  private static cubo = new THREE.IcosahedronGeometry(0.14, 1); private static gris = new THREE.MeshBasicMaterial({ color: '#a9aca6', transparent: true, opacity: 0.55, depthWrite: false });
  // Las llamas claras están adentro de la roja: se adelantan un poco para que se vean.
  private static color = (c: string, adelante: number) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -adelante });
  private static mats = [Fuego.color('#e8561c', 0), Fuego.color('#ff9a26', 24000), Fuego.color('#ffe27a', 40000)];
  private static formas = [[0.21, 0.78], [0.15, 0.56], [0.09, 0.34], [0.085, 0.42]].map(([r, h]) => new THREE.LatheGeometry([[0.6, 0], [1, 0.15], [0.84, 0.38], [0.4, 0.7], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 7).scale(r, h, r));
  /** La claridad en el piso. Copia la forma del suelo punto por punto: así queda pegada y no ilumina de más las piernas del que está al lado. */ readonly piso: THREE.Mesh;
  private static disco = new THREE.RingGeometry(0.001, 2.6, 24, 7).rotateX(-Math.PI / 2);
  private static brillo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -3000, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; uniform float f; void main(){ float d = 1.0 - length(p.xz)/2.6; gl_FragColor = vec4(vec3(1.0,0.42,0.10)*0.42*f*d*d, 1.0); }' });
  constructor() {
    const llama = (forma: number, color: number, y: number, giro = -1) => { const m = new THREE.Mesh(Fuego.formas[forma], Fuego.mats[color]); m.position.set(giro < 0 ? 0 : Math.cos(giro) * 0.14, y, giro < 0 ? 0 : Math.sin(giro) * 0.14); m.renderOrder = 1; this.grupo.add(m); this.llamas.push(m); };
    llama(0, 0, 0.07); llama(1, 1, 0.08); llama(2, 2, 0.1); for (let i = 0; i < 3; i++) llama(3, i % 2, 0.08, i * 2.1);
    const piso = (this.piso = new THREE.Mesh(Fuego.disco.clone(), Fuego.brillo)); piso.renderOrder = 3; this.humo.position.y = 1; this.humo.frustumCulled = false; this.humo.renderOrder = 2; this.grupo.add(piso, this.humo);
  }
  /** Ya puesto en su lugar: el resplandor toma la forma del suelo. */
  apoyar(suelo: (e: number, s: number) => number) { const { x, y, z } = this.grupo.position, l = this.piso.geometry.getAttribute('position'); for (let i = 0; i < l.count; i++) l.setY(i, suelo(x + l.getX(i), z + l.getZ(i)) - y + 0.03); l.needsUpdate = true; this.piso.geometry.computeBoundingSphere(); }
  animar(t: number, cual: number) {
    const o = new THREE.Object3D();
    this.llamas.forEach((m, i) => { const fase = i + cual * 1.7, k = Math.sin(t * 9 + fase * 2.3) * 0.5 + Math.sin(t * 5.3 + fase) * 0.5; m.scale.set(1 + k * 0.1, 1 + k * 0.24, 1 + k * 0.1); m.rotation.set(k * 0.1, 0, Math.sin(t * 7 + fase * 1.7) * 0.13); });
    Fuego.brillo.uniforms.f.value = 1 + 0.14 * Math.sin(t * 8);
    for (let i = 0; i < 9; i++) { const k = (t * 0.22 + i / 9 + cual * 0.37) % 1; o.position.set(Math.sin(k * 5 + i) * 0.16 + k * 0.9, k * 3.4, k * 0.25); o.rotation.y = i; o.scale.setScalar((0.5 + k * 1.5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); this.humo.setMatrixAt(i, o.matrix); }
    this.humo.instanceMatrix.needsUpdate = true;
  }
}

/** Dibuja lo construido, las cosas que quedaron en el suelo y la pieza que se está poniendo. */
export class Obras {
  readonly grupo = new THREE.Group();
  private mat: THREE.Material; private fino: THREE.Material | null = null; private firmas = ['', ''];
  /** Lo terminado y las obras van por separado: cada pieza que se pone solo rehace las obras. */
  private capas = [new THREE.Group(), new THREE.Group()]; private fuegos: Fuego[] = []; private animado = -1; private mirado = -1; private de: Juego | null = null;
  private partes = new Map<number, Parte[][]>(); private sueltas = new Map<THREE.BufferGeometry, THREE.InstancedMesh>();
  /** Dónde hay fuego encendido, para alumbrar de noche. */
  encendidos: THREE.Vector3[] = [];
  constructor(private suelo: Suelo, private r: Recursos) {
    this.mat = materialPiezas(r, true); this.grupo.add(...this.capas); this.encender([new THREE.Vector3()]); this.encender([]);
    for (const g of [PALO, PALO_ARCO, PALO_S, CANTO, TABLA, HOJAS_TECHO, HOJAS_CUMBRERA, ...FONDO_REFUGIO]) { const m = new THREE.InstancedMesh(g, this.mat, 2); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; this.sueltas.set(g, m); this.grupo.add(m); }
  }
  /** Pasa a las piezas detalladas o a las de siempre. */
  detallar(si: boolean) {
    if (si === !!this.fino) return; if (si) { this.fino = materialFino(this.r); if (!this.fino.userData.recorta) { recortar(this.fino, 'tronco'); this.fino.userData.recorta = true; } } else this.fino = null; this.firmas = ['', '']; this.mirado = -1;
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
  private partesDe(o: Obra): Parte[][] { let l = this.partes.get(o.id); if (!l) this.partes.set(o.id, (l = new Armador(this.suelo).partes(o))); return l; }
  /** Rehace lo que cambió. Devuelve si cambió algo, para volver a hacer las sombras. */
  rehacer(j: Juego): boolean {
    if (j !== this.de) { this.de = j; this.mirado = -1; this.partes.clear(); this.firmas = ['', '']; } const llegan = j.bultos.some((b) => b.desde > this.mirado && b.desde <= j.tick); if (this.mirado >= 0 && this.vistos === j.version && !llegan) return false; this.vistos = j.version; this.mirado = j.tick; let cambio = false;
    for (const id of this.partes.keys()) if (!j.obra(id)) this.partes.delete(id);
    [j.obras.filter(terminada), j.obras.filter((o) => !terminada(o))].forEach((lista, i) => {
      const bultos = i ? [] : j.bultos.filter((b) => b.desde <= j.tick), firma = JSON.stringify([lista, bultos], (k, v) => (k === 'lena' ? Math.ceil(v) : v)); if (firma === this.firmas[i]) return; this.firmas[i] = firma; cambio = true;
      const capa = this.capas[i], armador = new Armador(this.suelo); for (const o of capa.children) (o as THREE.InstancedMesh).dispose(); capa.clear();
      for (const o of lista) armador.obra(o, this.partesDe(o)); for (const b of bultos) armador.bulto(b);
      const mallas = armador.mallas(this.mat, true, this.fino); if (mallas.length) capa.add(...mallas); if (!i) this.encender(armador.fuegos);
    });
    return cambio;
  }
  private vistos = -1;
  /** La pieza que se está poniendo: sale de las manos, va hasta su lugar y se acomoda. Devuelve por dónde va, para que las manos la lleven: ver `gestos.ts`. */
  poniendo(j: Juego, l: THREE.Vector3, mira: number, parte: number): Pieza | null {
    for (const x of this.sueltas.values()) x.visible = false; const a = j.accion, o = a?.que === 'construir' && !a.va ? j.obra(a.id) : undefined; if (!o) return null;
    const p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e1 = new THREE.Vector3(), hecho = 1 - Math.max(0, a!.falta - parte) / a!.total, [sale, llega] = a!.cosa === 'apoyar' ? [0.2, 0.62] : [0.14, 0.54], k = Math.min(1, Math.max(0, (hecho - sale) / (llega - sale))), va = k * k * (3 - 2 * k), aparece = Math.min(1, hecho / sale); let pieza: Pieza | null = null;
    for (const x of this.partesDe(o)[o.hechas] ?? []) {
      const malla = this.sueltas.get(x.g); if (!malla) continue; x.m.decompose(p1, q1, e1); const alto = p1.y - l.y < 0.62 ? 0.56 : 1.02, p0 = new THREE.Vector3(l.x + Math.sin(mira) * 0.4, l.y + alto, l.z + Math.cos(mira) * 0.4), e = x.m.elements;
      // Sale atravesada frente al cuerpo, con la punta que va a quedar de ese lado: así no cruza los brazos al girarla.
      q0.setFromAxisAngle(ARRIBA, mira + (e[0] * Math.cos(mira) - e[2] * Math.sin(mira) < 0 ? Math.PI : 0)); q0.slerp(q1, va);
      p0.lerp(p1, va); p0.y += Math.sin(va * Math.PI) * 0.12; e1.multiplyScalar(0.5 + 0.5 * aparece); const m = new THREE.Matrix4().compose(p0, q0, e1); malla.setMatrixAt(0, m); if (!x.g.boundingBox) x.g.computeBoundingBox(); pieza ??= { m, fin: x.m, caja: x.g.boundingBox!, clase: claseDe([PALO, PALO_ARCO, PALO_S, TABLA].includes(x.g), x.g === CANTO, Math.hypot(e[8], e[9], e[10])) }; malla.count = 1; malla.visible = true; malla.instanceMatrix.needsUpdate = true;
    }
    return pieza;
  }
  /** Si hay un techo entre el personaje y la cámara. */
  tapan(j: Juego, p: THREE.Vector3, ojo: THREE.Vector3): boolean { return j.obras.some((o) => { const t = construccion(o.clave); if (!t.techo || o.hechas < 6 || p.y > this.suelo(o.este, o.sur) + t.alto * 0.45) return false; for (const h of [0.3, 1, 1.7]) { const e = p.x + (ojo.x / ojo.y) * h - o.este, s = p.z + (ojo.z / ojo.y) * h - o.sur; if (Math.abs(e) < t.ancho / 2 + 0.2 && Math.abs(s) < t.ancho / 2 + 0.2) return true; } return false; }); }
  /** Los fuegos se arman una sola vez y después solo se ubican: armarlos cada vez trababa el juego. */
  encender(l: THREE.Vector3[]) {
    this.encendidos = l; while (this.fuegos.length < l.length) { const f = new Fuego(); this.fuegos.push(f); this.grupo.add(f.grupo); }
    this.fuegos.forEach((f, i) => { f.grupo.visible = i < l.length; const p = l[i]; if (p) { f.grupo.position.copy(p); f.apoyar(this.suelo); } }); this.animado = -1;
  }
  /** Durante la carga, todo lo que va a aparecer se dibuja una vez, para que no trabe después. */
  muestra(si: boolean, x = 0, z = 0) {
    for (const m of this.sueltas.values()) { m.count = si ? 1 : 0; m.visible = si; m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, 1, z)); m.instanceMatrix.needsUpdate = true; }
    const f = this.fuegos[0]; if (si) { f.grupo.visible = true; f.grupo.position.set(x, 0, z); f.animar(0, 0); } else { f.grupo.visible = this.encendidos.length > 0; if (this.encendidos[0]) f.grupo.position.copy(this.encendidos[0]); }
  }
  /** Vuelven a verse después de haber hecho las sombras. */
  reponer() { for (const c of this.capas) for (const x of c.children as THREE.InstancedMesh[]) if (!x.count) x.count = x.userData.eran as number; }
  animar(reloj: number) { const t = Math.floor(reloj * 9) / 9; if (t === this.animado) return; this.animado = t; this.fuegos.forEach((f, i) => { if (f.grupo.visible) f.animar(t, i); }); }
}

/** La construcción transparente que se ve adelante antes de ponerla: verde si entra y roja si no. */
export class Fantasma {
  readonly grupo = new THREE.Group(); private cuerpo = new THREE.Group(); private clave = '';
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.78 });
  /** Tramado que se ve a través de los árboles. */
  private detras = new THREE.MeshBasicMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true });
  private colorPiso = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthTest: false, depthWrite: false }); private colorFlecha = new THREE.MeshBasicMaterial({ color: '#fff3c0', depthTest: false, depthWrite: false });
  private piso = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.colorPiso);
  private flecha = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, -0.6)])).rotateX(-Math.PI / 2), this.colorFlecha);
  constructor(private altura: Suelo) { this.detras.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); }; this.piso.renderOrder = 4; this.flecha.renderOrder = 5; this.grupo.add(this.cuerpo); this.grupo.visible = false; }
  mostrar(clave: string, este: number, sur: number, orientacion: Orientacion, bien: boolean, id = 0) {
    const t = construccion(clave);
    // Se muestra la misma variante que se va a construir.
    if (`${clave}${id}` !== this.clave) {
      this.clave = `${clave}${id}`; for (const o of this.cuerpo.children) if (o instanceof THREE.InstancedMesh) o.dispose(); this.cuerpo.clear();
      const armador = new Armador(() => 0), partes = armador.partes({ id, clave, este: 0, sur: 0, orientacion: 'sur', hechas: 0 });
      for (const l of partes) for (const x of l) armador.agregar(x.g, x.m);
      const atras = armador.mallas(this.detras, false); for (const x of atras) x.renderOrder = 6; this.cuerpo.add(...armador.mallas(this.mat, false), ...atras, this.piso, this.flecha); this.piso.scale.set(t.ancho, 1, t.alto); this.piso.position.y = 0.06; this.flecha.position.set(0, 0.07, t.alto / 2 + 0.25);
    }
    this.cuerpo.position.set(este, this.altura(este, sur) + 0.04, sur); this.cuerpo.rotation.y = GIRO[orientacion];
    this.mat.color.set(bien ? '#b9ffb0' : '#ff8a80'); this.colorPiso.color.set(bien ? '#b6ff7d' : '#ff3b46'); this.detras.color.set(bien ? '#d5e769' : '#cf3546');
    this.grupo.visible = true;
  }
  ocultar() { this.grupo.visible = false; }
}
