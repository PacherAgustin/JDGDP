import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Azar } from '../sim/azar';
import { FUENTES, material, MATERIALES } from '../sim/cosas';
import { telaDe } from './telas';

type Pieza = [forma: THREE.BufferGeometry, color: string, x: number, y: number, z: number];
/** Junta formas simples en una sola, cada una con su color. */
export function armar(piezas: Pieza[]): THREE.BufferGeometry {
  return mergeGeometries(piezas.map(([g, color, x, y, z]) => {
    const b = g.index ? g.toNonIndexed() : g.clone(), n = b.getAttribute('position').count, c = new THREE.Color(color); b.deleteAttribute('uv'); b.translate(x, y, z);
    b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); b.setAttribute('tela', new THREE.Float32BufferAttribute(new Float32Array(n).fill(telaDe(color)), 1)); return b;
  }))!;
}
export const caja = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
const az = new Azar(21), tallo = (r: number, alto: number) => new THREE.CylinderGeometry(r, r * 1.2, alto, 4);

export const PALO = armar([[new THREE.CylinderGeometry(0.045, 0.06, 1, 6).rotateZ(Math.PI / 2), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.047, 0.047, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', 0.5, 0, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.5, 0, 0]]);
/** Cuánto se tuerce un palo a lo largo: 1 = un arco, 2 = una S. Todo en la misma medida que PALO, para poder cambiar uno por otro. */
export const TUERCE = [0, 0.055, 0.04];
export const doblar = (g: THREE.BufferGeometry, cual: number) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + TUERCE[cual] * (cual === 1 ? Math.cos(x * Math.PI) : Math.sin(x * Math.PI * 2))); } g.computeVertexNormals(); return g; };
const torcido = (cual: number) => doblar(armar([[new THREE.CylinderGeometry(0.045, 0.06, 1, 6, 6).rotateZ(Math.PI / 2), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.047, 0.047, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', 0.5, 0, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.5, 0, 0]]), cual);
export const PALO_ARCO = torcido(1), PALO_S = torcido(2);
export const CANTO = armar([[new THREE.IcosahedronGeometry(0.17, 0).scale(1.15, 0.8, 1), '#a7a59c', 0, 0, 0]]);
/** Atado de fibras. */
export const ATADO = armar([[new THREE.CylinderGeometry(0.1, 0.08, 0.62, 6).rotateZ(Math.PI / 2), '#857a3a', 0, 0, 0], [new THREE.CylinderGeometry(0.13, 0.1, 0.14, 6).rotateZ(Math.PI / 2), '#9a8c48', 0.34, 0, 0], [new THREE.CylinderGeometry(0.108, 0.108, 0.07, 6).rotateZ(Math.PI / 2), '#6b4527', 0, 0, 0]]);
/** Un puñado de bayas, y un canasto con varias. */
export const BAYAS = armar([[0, 0], [0.09, 0.03], [-0.08, 0.05], [0.02, -0.09], [0.01, 0.1]].map(([x, z], i) => [new THREE.OctahedronGeometry(0.075, 0), i % 2 ? '#d8384c' : '#b32a40', x, (i % 2) * 0.05, z]));
export const CANASTO = armar([[new THREE.CylinderGeometry(0.21, 0.15, 0.2, 8), '#a5753c', 0, 0.1, 0], [new THREE.CylinderGeometry(0.225, 0.225, 0.04, 8), '#d0a468', 0, 0.2, 0], ...[[0, 0], [0.1, 0.05], [-0.1, 0.03], [0.02, -0.11], [-0.03, 0.12]].map(([x, z], i): Pieza => [new THREE.IcosahedronGeometry(0.085, 0), i % 2 ? '#d8384c' : '#b32a40', x, 0.24 + (i ? 0 : 0.04), z])]);
/** Un pez acostado, con la cabeza hacia x positivo, y lo que se ve de uno en las manos o guardado. */
export const PEZ = armar([[new THREE.OctahedronGeometry(1, 1).scale(0.19, 0.055, 0.085), '#7f96a3', 0, 0, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.05, 0.05), '#d5dee0', 0.02, -0.02, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.07, 0.02, 0.09), '#5f7683', -0.21, 0, 0], [new THREE.IcosahedronGeometry(0.014, 0), '#1c2226', 0.13, 0.03, 0.045], [new THREE.IcosahedronGeometry(0.014, 0), '#1c2226', 0.13, 0.03, -0.045]]);
/** Para cualquier material que todavía no tenga dibujo propio. */
export const BOLSA = armar([[new THREE.IcosahedronGeometry(0.17, 1).scale(1, 0.9, 1), '#c9ab74', 0, 0.02, 0], [new THREE.CylinderGeometry(0.07, 0.04, 0.09, 6), '#a07f4b', 0, 0.18, 0]]);
export const POSTE = armar([[new THREE.CylinderGeometry(0.06, 0.075, 1, 6), '#8d5f38', 0, 0.5, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6), '#dcb27a', 0, 1, 0]]);
export const ESTACA = armar([[new THREE.CylinderGeometry(0.035, 0.05, 0.5, 5), '#d0a468', 0, 0.22, 0], [new THREE.CylinderGeometry(0.052, 0.052, 0.08, 5), '#e9e2cc', 0, 0.42, 0]]);
/** Tierra recién removida. */
export const MONTON = armar([[new THREE.IcosahedronGeometry(0.22, 0).scale(1.2, 0.4, 1), '#5a3a22', 0, 0.03, 0], [new THREE.IcosahedronGeometry(0.13, 0).scale(1, 0.6, 1), '#6e4a2c', 0.18, 0.05, 0.12]]);
export const SOGA = armar([[new THREE.CylinderGeometry(0.018, 0.018, 1, 4).rotateZ(Math.PI / 2), '#d9c79a', 0, 0, 0]]);
/** Soga que ata dos palos. Solo se dibuja en los gráficos altos: con píxeles sería una mancha. */
export const ATADURA = armar([[new THREE.CylinderGeometry(0.08, 0.08, 0.07, 6).rotateZ(Math.PI / 2), '#c9ab74', 0, 0, 0]]);
export const TABLA = armar([[caja(1, 0.07, 0.2), '#9a6a3d', 0, 0, 0], [caja(1.001, 0.02, 0.05), '#7a5230', 0, 0.03, 0.05]]);
const VERDES = ['#5a7733', '#6f823c', '#4b662c', '#5a7733', '#82793f'], PAJIZOS = ['#ac8b50', '#9a7a44', '#bb9a5e', '#ac8b50', '#86693c'];
/** Una hoja larga con nervadura, acostada, con la punta hacia z positivo. */
const hoja = (ancho: number, largo: number) => new THREE.OctahedronGeometry(1, 0).scale(ancho, 0.028, largo / 2);
/** Un paño de techo de 1 × 1, acostado: el frente (z positivo) es la punta de abajo. Son hileras de hojas o briznas que se pisan y se salen un poco, para que ni suelto parezca una tabla; la base oscura, más chica, tapa la luz. */
const pano = (tonos: string[], base: string, hileras: number, porHilera: number, ancho: [number, number], largo: [number, number], abre: number) => {
  const l: Pieza[] = [[caja(0.86, 0.03, 0.72), base, 0, -0.03, -0.06]], paso = 1 / porHilera;
  for (let f = 0; f < hileras; f++) for (let i = 0; i < porHilera; i++) { const q = az.entre(...largo); l.push([hoja(az.entre(...ancho), q).rotateX(az.entre(0.02, 0.09)).rotateY(az.entre(-abre, abre)), tonos[az.entero(tonos.length)], -0.5 + (i + 0.3 + (f % 2) * 0.45) * paso, 0.05 - f * 0.022 + az.entre(-0.008, 0.012), 0.36 - f * (0.92 / hileras) + az.entre(-0.06, 0.06)]); }
  return armar(l);
};
export const HOJAS_TECHO = pano(VERDES, '#4b662c', 3, 8, [0.085, 0.11], [0.5, 0.66], 0.24);
export const PAJA_TECHO = pano(PAJIZOS, '#86693c', 2, 13, [0.042, 0.062], [0.72, 0.98], 0.12);
/** Un paño doblado sobre la cumbre, de 1 de largo: cae por los dos lados. Sale del mismo paño que el resto del techo. */
export const cumbrera = (pano: THREE.BufferGeometry) => mergeGeometries([0, Math.PI].flatMap((g) => [-0.25, 0.25].map((x) => pano.clone().scale(0.54, 1, 0.42).rotateX(0.75).translate(x, 0, 0.13).rotateY(g))))!;
export const HOJAS_CUMBRERA = cumbrera(HOJAS_TECHO);
/** Medidas del fondo del refugio: mitad del ancho en el piso y altura. */
export const FONDO = { ancho: 1.27, alto: 1.93 };
/** El fondo del refugio en tres franjas, parado y mirando hacia z negativo. Cada una se angosta como el techo, así cierra justo debajo. */
export const FONDO_REFUGIO = [0, 1, 2].map((n) => {
  const { ancho, alto } = FONDO, y0 = (n * alto) / 3, y1 = ((n + 1) * alto) / 3, en = (y: number) => ancho * (1 - y / alto), l: Pieza[] = [];
  const base = new THREE.ExtrudeGeometry(new THREE.Shape([[-en(y0), y0], [en(y0), y0], [en(y1), y1], [-en(y1), y1]].slice(0, n === 2 ? 3 : 4).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false }); l.push([base, '#4b662c', 0, 0, 0]);
  // Tres hileras de hojas colgando por franja, solo donde entran debajo del techo.
  for (let f = 0; f < 3; f++) { const y = y0 + ((f + 0.55) * (y1 - y0)) / 3, lado = en(y) - 0.04; for (let x = -lado; x <= lado + 0.01; x += 0.145) l.push([hoja(az.entre(0.085, 0.105), 0.42).rotateX(Math.PI / 2 + az.entre(0.03, 0.12)).rotateZ(az.entre(-0.16, 0.16)), VERDES[az.entero(5)], x + az.entre(-0.02, 0.02), Math.max(0.12, y - 0.04), -0.03 - f * 0.004]); }
  return armar(l);
});
/** De qué material es cada pieza de una estructura. Cada una vale una unidad: lo que se ve puesto es lo que pide la receta, ni más ni menos (lo cuida una prueba). */
export const MATERIAL_DE = new Map<THREE.BufferGeometry, string>([...[PALO, PALO_ARCO, PALO_S, POSTE, TABLA].map((g) => [g, 'ramas'] as const), [CANTO, 'piedra'], ...[HOJAS_TECHO, HOJAS_CUMBRERA, PAJA_TECHO, ...FONDO_REFUGIO].map((g) => [g, 'fibras'] as const)]);
/** Una piedra atada a un palo. El mango corre sobre y, y el filo mira a z positivo. */
export const HACHA = armar([[new THREE.CylinderGeometry(0.024, 0.03, 0.66, 6), '#8d5f38', 0, 0, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.045, 0.1, 0.17), '#a7a59c', 0, 0.25, 0.07], [new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), '#c9ab74', 0, 0.25, 0]]);
/** Lo que mide de grueso cada rama a la vista: la de verdad y, las muy finas, apenas más, para que se vean de lejos. */
const seVe = (cm: number) => Math.max(cm, cm * 0.8 + 1.2) / 100;
/** Una rama de su largo y su grosor de verdad, acostada sobre x: "cual" es cómo se tuerce. Termina en punta de un lado, como crecen. */
/** Tirada en el suelo va más gruesa todavía: con su grosor real se pierde entre la hojarasca y nadie la encuentra. El largo no cambia. */ const tirada = (cm: number, largo: number) => Math.min(cm * 1.5 + 3.3, largo * 0.2) / 100;
const rama = (clave: string, cual: number, corteza = '#8d5f38', r = seVe(material(clave).ancho) / 2): THREE.BufferGeometry => {
  const m = material(clave), l = m.largo / 100, g = armar([[new THREE.CylinderGeometry(r * 0.82, r * 1.12, 1, 6, 5).rotateZ(Math.PI / 2), corteza, 0, 0, 0], ...[[0.5, 0.84], [-0.5, 1.14]].map(([x, k]): Pieza => [new THREE.CylinderGeometry(r * k, r * k, Math.min(0.012, r * 0.4), 6).rotateZ(Math.PI / 2).scale(1 / l, 1, 1), '#dcb27a', x, 0, 0])]), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x * l, p.getY(i) + TUERCE[cual] * l * 0.45 * (cual === 1 ? Math.cos(x * Math.PI) - 0.6 : Math.sin(x * Math.PI * 2)), p.getZ(i) + (cual ? 0.018 * l * Math.sin(x * 5) : 0)); } g.computeVertexNormals(); return g;
};
/** Un puñado de ramitas atravesado en la mano. */
const punado = (clave: string, n: number): THREE.BufferGeometry => { const v = new Azar(clave.length * 3 + n); return mergeGeometries(Array.from({ length: n }, (_, i) => rama(clave, i % 3, i % 2 ? '#8d5f38' : '#6b4527').rotateY(v.entre(-0.09, 0.09)).rotateZ(v.entre(-0.06, 0.06)).translate(v.entre(-0.03, 0.03), v.entre(-0.011, 0.011), v.entre(-0.011, 0.011))))!; };
/** Las ramas como caen del árbol, un dibujo por cada tipo de los datos, en su orden: del tamaño que tienen, y tantas como se juntan de ahí. Las largas todavía tienen ramitas. */
export const RAMAS_SUELTAS = FUENTES.ramas.tipos!.map(([que, , n]) => {
  const v = new Azar(que.length * 11 + 5), m = material(que), l = m.largo / 100, r = tirada(m.ancho, m.largo) / 2, partes: THREE.BufferGeometry[] = [];
  const brote = (x: number, largo: number, g: number, k: number) => partes.push(armar([[new THREE.CylinderGeometry(r * k * 0.6, r * k, largo, 5).rotateZ(-Math.PI / 2).translate(largo / 2, 0, 0).rotateZ(0.12).rotateY(g), '#8d5f38', x, r, 0]]));
  for (let i = 0; i < n; i++) { const lejos = n > 1 ? l * 0.42 : 0, g = i * 2.4; partes.push(rama(que, n > 1 ? i % 3 : 1 + (que.length % 2), '#8d5f38', r).rotateY(n > 1 ? v.entre(0, 6.283) : 0).translate(Math.cos(g) * lejos * v.entre(0.4, 1), r + (i % 2) * r, Math.sin(g) * lejos * v.entre(0.4, 1))); }
  if (n === 1 && l > 0.6) { brote(-l * 0.12, l * 0.24, 0.75, 0.55); brote(l * 0.1, l * 0.27, -0.7, 0.5); brote(l * 0.27, l * 0.17, 0.6, 0.45); } return mergeGeometries(partes)!;
});
/** Lo tejido con fibras: vueltas una arriba de la otra, tantas como atados pide la receta. "medio" y "fondo": la mitad del ancho y del fondo en cada altura, de 0 a 1. Abierto arriba. */
function tejido(vueltas: number, alto: number, medio: (k: number) => number, fondo: (k: number) => number, TONOS = ['#c6a85c', '#a3823f'], tela = '#c9ab74'): THREE.BufferGeometry {
  const N = 18, l: THREE.BufferGeometry[] = [], r = alto / vueltas / 2, ovalo = (k: number, e: number) => Array.from({ length: N + 1 }, (_, i) => { const g = (i / N) * 2 * Math.PI, c = Math.cos(g), s = Math.sin(g), p = 0.62; return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** p * (medio(k) + e), 0, Math.sign(s) * Math.abs(s) ** p * (fondo(k) + e)); });
  for (let v = 0; v < vueltas; v++) {
    const k = (v + 0.5) / vueltas, y = k * alto, P: number[] = [], C: number[] = [], col = new THREE.Color(), aros = [[-r * 1.05, -0.006], [-r * 0.5, 0.004], [r * 0.5, 0.004], [r * 1.05, -0.006]].map(([h, e]) => ({ h, p: ovalo(k + (h / alto), e) }));
    for (let a = 0; a + 1 < aros.length; a++) for (let i = 0; i < N; i++) { const A = aros[a], B = aros[a + 1], sube = ((i + v) % 2 ? 1 : 0) * 0.004, q = [A.p[i], A.p[i + 1], B.p[i + 1], B.p[i]].map((x, n) => { const largo = Math.hypot(x.x, x.z) || 1, w = 1 + sube / largo; return [x.x * w, y + (n < 2 ? A.h : B.h), x.z * w]; }); for (const n of [0, 2, 1, 0, 3, 2]) { P.push(...q[n]); col.set(TONOS[(i + v) % 2]); C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tela', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(telaDe(tela)), 1)); g.computeVertexNormals(); l.push(g);
  }
  // El fondo, y adentro lo oscuro: por la boca no se ve a través.
  for (const [k, color, arriba] of [[0, '#86693c', false], [0.86, '#5a3a22', true]] as const) { const p = ovalo(k, -0.004), f = new THREE.Shape(p.slice(0, N).map((q) => new THREE.Vector2(q.x, arriba ? -q.z : q.z))), g = new THREE.ShapeGeometry(f).rotateX(arriba ? -Math.PI / 2 : Math.PI / 2); l.push(armar([[g, color, 0, k * alto, 0]])); } return mergeGeometries(l)!;
}
const barra = (a: [number, number, number], b: [number, number, number], r: number, color: string): THREE.BufferGeometry => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r * 0.9, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return armar([[g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]]); };
/** La bolsa de fibras, parada y apoyada en y = 0, con la boca hacia arriba: ocho vueltas de tejido, una por atado. El lado plano, z negativo, va contra el cuerpo. */
export const BOLSA_FIBRAS = tejido(Math.max(1, material('bolsa').partes!.fibras), 0.27, (k) => 0.135 - 0.028 * Math.max(0, 1 - k * 4) - 0.02 * k, (k) => 0.05 - 0.018 * Math.max(0, 1 - k * 4) - 0.008 * k);
const CASCARA = ['#7d5836', '#694527'], VARA = '#8d5f38', NUDO = '#c9ab74', VUELTA = 324, V_ADENTRO = 96;
const nudo = (x: number, y: number, z: number, r = 0.021) => armar([[new THREE.IcosahedronGeometry(r, 0), NUDO, x, y, z]]), punto = (x: number, y: number, z: number, gira = 0) => armar([[new THREE.BoxGeometry(0.02, 0.006, 0.006).rotateZ(gira), NUDO, x, y, z]]);
/** Algo tejido, ya en su lugar, separado en sus vueltas y su fondo. */
const partir = (g: THREE.BufferGeometry, vueltas: number, x = 0, y = 0, z = 0): [THREE.BufferGeometry, THREE.BufferGeometry] => { g.translate(x, y, z); const corta = (a: number, n: number) => { const q = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) q.setAttribute(k, new THREE.BufferAttribute((v.array as Float32Array).slice(a * v.itemSize, (a + n) * v.itemSize), v.itemSize)); return q; }; return [corta(0, vueltas * VUELTA), corta(vueltas * VUELTA, V_ADENTRO)]; };
/** Lo de la espalda, en el orden en que se arma: primero las varas y sus nudos, después las vueltas de abajo hacia arriba, y al final los fondos y lo de terminar. */
interface Armada { palos: number; vueltas: number; g: THREE.BufferGeometry; abierta?: THREE.BufferGeometry }
const juntar = (palos: THREE.BufferGeometry[], vueltas: [THREE.BufferGeometry, THREE.BufferGeometry][], fin: THREE.BufferGeometry[] = [], abierta?: THREE.BufferGeometry[]): Armada => { const cuantos = (l: THREE.BufferGeometry[]) => l.reduce((n, x) => n + x.attributes.position.count, 0), base = [...palos, ...vueltas.map((v) => v[0]), ...vueltas.map((v) => v[1])]; return { palos: cuantos(palos), vueltas: cuantos(vueltas.map((v) => v[0])), g: mergeGeometries([...base, ...fin])!, ...(abierta ? { abierta: mergeGeometries([...base, ...abierta])! } : {}) }; };
/** La mochila de varas: cuatro varas (dos paradas y dos cruzadas) y doce vueltas de fibras: ocho del cuerpo, dos del bolsillo de adelante y una en cada bolsillo del costado. El armazón, en z negativo, va contra la espalda. */
const DE_VARAS = (() => { const h = 0.45, z = -0.1, r = 0.011, n = material('mochila').partes!.fibras - 4; return juntar([barra([-0.15, -0.015, z], [-0.135, h + 0.02, z], r, VARA), barra([0.15, -0.015, z], [0.135, h + 0.02, z], r, VARA), barra([-0.18, 0.09, z - 0.012], [0.18, 0.085, z - 0.012], r, VARA), barra([-0.17, 0.39, z - 0.012], [0.17, 0.395, z - 0.012], r, VARA), ...[[-0.147, 0.09], [0.147, 0.09], [-0.137, 0.39], [0.137, 0.39]].map(([x, y]) => nudo(x, y, z - 0.006))],
  [partir(tejido(n, 0.41, (k) => 0.155 - 0.03 * Math.max(0, 1 - k * 4) - 0.012 * k, (k) => 0.085 - 0.02 * Math.max(0, 1 - k * 4) - 0.012 * k), n), partir(tejido(2, 0.13, () => 0.115, () => 0.026), 2, 0, 0.055, 0.086), partir(tejido(1, 0.075, () => 0.02, () => 0.05), 1, -0.158, 0.05, 0), partir(tejido(1, 0.075, () => 0.02, () => 0.05), 1, 0.158, 0.05, 0)]); })();
export const MOCHILA = DE_VARAS.g;
/** La tapa de corteza: cerrada, apoyada sobre la boca; abierta, volcada para atrás. */
const tapa = (ancho: number, fondo: number, y: number, z: number, abierta: boolean) => { const g = armar([[new THREE.BoxGeometry(ancho, 0.012, fondo + 0.03), CASCARA[0], 0, 0.006, (fondo + 0.03) / 2], [new THREE.BoxGeometry(ancho * 0.96, 0.07, 0.01), CASCARA[1], 0, -0.028, fondo + 0.03], [new THREE.BoxGeometry(0.03, 0.03, 0.012), NUDO, 0, -0.05, fondo + 0.036]]); if (abierta) g.rotateX(-1.95); return g.translate(0, y, z - fondo / 2); };
/** El morral: seis tiras de corteza cosidas con cuatro atados de fibras, con un bolsillo adelante y tapa. */
const DE_CORTEZA = (() => { const cose = [-1, 1].flatMap((l) => [0.06, 0.16].map((y) => punto(l * 0.1, y, 0.052, l * 0.7))); return juntar([], [partir(tejido(4, 0.26, (k) => 0.15 - 0.02 * Math.max(0, 1 - k * 4) - 0.014 * k, (k) => 0.05 - 0.014 * Math.max(0, 1 - k * 4) - 0.006 * k, CASCARA, VARA), 4), partir(tejido(1, 0.1, () => 0.1, () => 0.016, CASCARA, VARA), 1, 0, 0.04, 0.052)], [...cose, tapa(0.29, 0.09, 0.262, 0, false)], [...cose, tapa(0.29, 0.09, 0.262, 0, true)]); })();
/** La mochila de armazón: seis varas (dos paradas, tres cruzadas y una que pasa por arriba), diez tiras de corteza (siete del cuerpo, una del bolsillo de adelante, una partida en los costados y la tapa) y las costuras de fibras. */
const DE_ARMAZON = (() => { const h = 0.54, z = -0.115, r = 0.013, cruz = [0.07, 0.27, 0.46], costura = Array.from({ length: 14 }, (_, i) => punto((i % 2 ? 1 : -1) * 0.12, 0.1 + 0.055 * (i >> 1), 0.103 - 0.0016 * i, (i % 2 ? -1 : 1) * 0.75)), fin = (a: boolean) => [...costura, tapa(0.33, 0.17, 0.487, 0, a)];
  return juntar([barra([-0.165, -0.02, z], [-0.15, h + 0.04, z], r, VARA), barra([0.165, -0.02, z], [0.15, h + 0.04, z], r, VARA), ...cruz.map((y) => barra([-0.19, y, z - 0.013], [0.19, y - 0.004, z - 0.013], r, VARA)), barra([-0.165, h, z], [0.165, h, z], r, VARA), ...[...cruz, h].flatMap((y) => [-0.16, 0.16].map((x) => nudo(x, y, z - 0.006, 0.023)))],
    [partir(tejido(7, 0.485, (k) => 0.17 - 0.028 * Math.max(0, 1 - k * 4) - 0.01 * k, (k) => 0.098 - 0.02 * Math.max(0, 1 - k * 4) - 0.01 * k, CASCARA, VARA), 7), partir(tejido(1, 0.15, () => 0.13, () => 0.026, CASCARA, VARA), 1, 0, 0.06, 0.1), partir(tejido(1, 0.11, () => 0.02, () => 0.055, CASCARA, VARA), 1, -0.174, 0.05, 0), partir(tejido(1, 0.08, () => 0.02, () => 0.055, CASCARA, VARA), 1, 0.174, 0.05, 0)], fin(false), fin(true)); })();
/** Una tira de corteza, apenas curva, con su cara de adentro más clara. */
const TIRA = (() => { const l: Pieza[] = []; for (let i = 0; i < 5; i++) { const g = (i - 2) * 0.28; l.push([new THREE.BoxGeometry(0.25 - 0.006 * Math.abs(i - 2), 0.007, 0.023).rotateX(g), i % 2 ? CASCARA[0] : CASCARA[1], 0, 0.045 * (Math.cos(g) - 1) + 0.006, 0.045 * Math.sin(g) * 1.75], [new THREE.BoxGeometry(0.248, 0.003, 0.022).rotateX(g), '#c79a66', 0, 0.045 * (Math.cos(g) - 1), 0.045 * Math.sin(g) * 1.75]); } return armar(l); })();
/** Una mata de juncos con sus flores marrones. */
export const JUNCO = (() => {
  const l: Pieza[] = [];
  for (let i = 0; i < 13; i++) { const g = az.entre(0, 6.28), r = az.entre(0.03, 0.34), h = az.entre(0.75, 1.35); l.push([tallo(0.022, h).rotateZ(az.entre(-0.16, 0.16)).rotateX(az.entre(-0.16, 0.16)), ['#6f8f3c', '#8aa54a', '#5b7a34'][i % 3], Math.cos(g) * r, h / 2, Math.sin(g) * r]); if (i % 4 === 0) l.push([new THREE.CylinderGeometry(0.045, 0.045, 0.2, 5), '#6e3f22', Math.cos(g) * r, h + 0.02, Math.sin(g) * r]); }
  return armar(l);
})();
/** Cómo se ve cada material: apilado ("forma", y cuántas unidades representa cada una), y en la mano ("carga", agrandada "tam" veces). "pila": lo que ocupa cada una a lo ancho, al fondo y a lo alto, cuántas capas se apilan y su tamaño. "cuelga": es una bolsa: se lleva colgando de la mano. "abierta": la misma, con la tapa levantada. */
export interface Forma { forma: THREE.BufferGeometry; unidades: number; carga: THREE.BufferGeometry; tam: number; pila: [dx: number, dz: number, dy: number, capas: number, k: number]; largo?: boolean; cuelga?: boolean; abierta?: THREE.BufferGeometry }
/** Una rama, para apilar y para llevar. */
const FORMA_RAMA = (clave: string, enPuno = 1): Forma => { const m = material(clave), g = seVe(m.ancho), k = Math.max(1, Math.ceil(0.045 / g)); return { forma: k > 1 ? mergeGeometries(Array.from({ length: k }, (_, i) => rama(clave, i % 3, i % 2 ? '#8d5f38' : '#6b4527').translate(0, 0, (i - (k - 1) / 2) * g * 1.05)))! : rama(clave, 0), unidades: k, carga: enPuno > 1 ? punado(clave, enPuno) : rama(clave, 0), tam: 1, pila: [m.largo / 100 + 0.05, g * k * 1.1, g * 0.92, Math.min(8, Math.ceil(0.4 / g)), 1], largo: true }; };
/** Uno nuevo sale como bulto. */
export const FORMAS: Record<string, Forma> = {
  ...Object.fromEntries(MATERIALES.filter((m) => m.familia === 'rama').map((m) => [m.clave, FORMA_RAMA(m.clave, m.ancho <= 1 ? 4 : 1)])),
  hacha: { forma: HACHA, unidades: 1, carga: HACHA, tam: 1, pila: [0.3, 0.7, 0.12, 1, 1] }, piedra: { forma: CANTO, unidades: 1, carga: CANTO, tam: 0.42, pila: [0.19, 0.17, 0.11, 4, 0.55] }, fibras: { forma: ATADO, unidades: 2, carga: ATADO, tam: 0.6, pila: [0.74, 0.21, 0.17, 5, 1], largo: true },
  bayas: { forma: CANASTO, unidades: 6, carga: BAYAS, tam: 0.6, pila: [0.44, 0.44, 0.23, 2, 1] }, pescado: { forma: PEZ, unidades: 1, carga: PEZ, tam: 0.6, pila: [0.34, 0.32, 0.24, 3, 1] },
  bolsa: { forma: BOLSA_FIBRAS, unidades: 1, carga: BOLSA_FIBRAS, tam: 1, pila: [0.36, 0.2, 0.3, 1, 1], cuelga: true }, mochila: { forma: MOCHILA, unidades: 1, carga: MOCHILA, tam: 1, pila: [0.42, 0.3, 0.5, 1, 1], cuelga: true },
  morral: { forma: DE_CORTEZA.g, unidades: 1, carga: DE_CORTEZA.g, tam: 1, pila: [0.36, 0.2, 0.3, 1, 1], cuelga: true, abierta: DE_CORTEZA.abierta }, armazon: { forma: DE_ARMAZON.g, unidades: 1, carga: DE_ARMAZON.g, tam: 1, pila: [0.46, 0.34, 0.6, 1, 1], cuelga: true, abierta: DE_ARMAZON.abierta },
  corteza: { forma: TIRA, unidades: 1, carga: TIRA, tam: 1, pila: [0.27, 0.14, 0.018, 10, 1], largo: true },
};
const OTRA: Forma = { forma: BOLSA, unidades: 4, carga: BOLSA, tam: 0.6, pila: [0.34, 0.32, 0.24, 3, 1] };
const aMano = (g: THREE.BufferGeometry): Forma => ({ ...OTRA, tam: 1, carga: g.translate(0, -0.16, 0) }), chico = (t?: string[]) => aMano(tejido(5, 0.17, (k) => 0.11 - 0.03 * Math.max(0, 1 - k * 3), (k) => 0.04 - 0.014 * Math.max(0, 1 - k * 3), t, t && VARA));
/** Lo que está a medio hacer: "tejiendo" en la falda, y "armando" parado en el piso. Cada uno, de lo suyo. */
const A_MEDIAS: Record<string, Forma> = { 'tejiendo': chico(), 'tejiendo-morral': chico(CASCARA), 'armando-mochila': { ...OTRA, tam: 1, carga: DE_VARAS.g.clone() }, 'armando-armazon': { ...OTRA, tam: 1, carga: DE_ARMAZON.g.clone() } }, ARMADAS: Record<string, Armada> = { 'armando-mochila': DE_VARAS, 'armando-armazon': DE_ARMAZON };
export const MEDIAS = Object.keys(A_MEDIAS);
/** Cuántas puntas dibujar para que se vean hechas esa parte de las vueltas, de 0 a 1. */
export const aMedioHacer = (que: string, parte: number): number => { const a = ARMADAS[que]; return parte >= 1 ? Infinity : a.palos + Math.round((parte * a.vueltas) / VUELTA) * VUELTA; };
export const formaDe = (m: string): Forma => A_MEDIAS[m] ?? FORMAS[m] ?? OTRA;
