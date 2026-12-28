import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Aldea, Aldeano } from '../sim/aldea';
import { U } from './ambiente';

const MAXIMO = 64, ESCALA = 1.18;
type Pieza = [forma: THREE.BufferGeometry, color: string, x: number, y: number, z: number];
/** Junta formas simples en una sola, cada una con su color. */
export function armar(piezas: Pieza[]): THREE.BufferGeometry {
  return mergeGeometries(piezas.map(([g, color, x, y, z]) => {
    const b = g.index ? g.toNonIndexed() : g.clone(), n = b.getAttribute('position').count, c = new THREE.Color(color); b.deleteAttribute('uv'); b.translate(x, y, z);
    b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); return b;
  }))!;
}
const caja = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
const tubo = (arriba: number, abajo: number, alto: number, lados = 8) => { const g = new THREE.CylinderGeometry(arriba, abajo, alto, lados); g.scale(1, 1, 0.72); return g; };
const bola = (r: number) => new THREE.IcosahedronGeometry(r, 1);

const PIEL = '#d59a6c';
const CUERPOS = {
  mujer: {
    torso: armar([[tubo(0.17, 0.2, 0.46), '#b5502f', 0, 0.36, 0], [tubo(0.21, 0.21, 0.06), '#e0b45a', 0, 0.15, 0]]),
    falda: armar([[tubo(0.2, 0.33, 0.5), '#b5502f', 0, -0.1, 0], [tubo(0.345, 0.345, 0.07), '#7c3420', 0, -0.32, 0], [caja(0.12, 0.14, 0.02), '#dcc08a', 0.09, -0.12, 0.2]]),
    cabeza: armar([[bola(0.155), PIEL, 0, 0.16, 0.01], [bola(0.175), '#4a2418', 0, 0.2, -0.045], [caja(0.2, 0.34, 0.1), '#4a2418', 0, 0.02, -0.14]]),
    brazo: armar([[caja(0.11, 0.24, 0.12), '#c9653c', 0, -0.12, 0], [caja(0.085, 0.34, 0.09), PIEL, 0, -0.4, 0]]),
    pierna: armar([[caja(0.12, 0.7, 0.13), PIEL, 0, -0.38, 0], [caja(0.14, 0.12, 0.24), '#4b3020', 0, -0.76, 0.04]]),
  },
  hombre: {
    torso: armar([[tubo(0.22, 0.2, 0.48), '#d8c493', 0, 0.36, 0], [tubo(0.2, 0.25, 0.3), '#d8c493', 0, 0, 0], [caja(0.16, 0.1, 0.02), '#a98a55', -0.07, -0.06, 0.18], [tubo(0.215, 0.215, 0.06), '#5a3a22', 0, 0.14, 0]]),
    cabeza: armar([[bola(0.16), PIEL, 0, 0.17, 0.01], [bola(0.172), '#2c1c14', 0, 0.225, -0.035], [caja(0.2, 0.14, 0.12), '#2c1c14', 0, 0.05, 0.1]]),
    brazo: armar([[caja(0.13, 0.26, 0.14), '#d8c493', 0, -0.13, 0], [caja(0.1, 0.34, 0.1), PIEL, 0, -0.42, 0]]),
    pierna: armar([[caja(0.15, 0.7, 0.16), '#5d6472', 0, -0.36, 0], [caja(0.15, 0.13, 0.26), '#3a2618', 0, -0.75, 0.04]]),
  },
};
export const PALO = armar([[new THREE.CylinderGeometry(0.045, 0.06, 1, 6).rotateZ(Math.PI / 2), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.047, 0.047, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', 0.5, 0, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.5, 0, 0]]);
export const CANTO = armar([[new THREE.IcosahedronGeometry(0.17, 0).scale(1.15, 0.8, 1), '#a7a59c', 0, 0, 0]]);

interface Pose { baja: number; inclina: number; bI: number; bD: number; pI: number; pD: number }
/** Posturas dibujadas de a pocos cuadros, como en una animación de píxeles. */
function postura(a: Aldeano, reloj: number): Pose {
  const paso = (x: number, n: number) => Math.floor(x * n) / n, p: Pose = { baja: 0, inclina: 0, bI: 0.05, bD: 0.05, pI: 0, pD: 0 };
  const hecho = a.accion.total ? (a.accion.total - a.accion.falta) / 10 : reloj;
  if (a.accion.tipo === 'caminar') {
    const f = paso((a.andado / 1.5) % 1, 8) * Math.PI * 2, s = Math.sin(f);
    p.pI = s * 0.62; p.pD = -s * 0.62; p.bI = -s * 0.5; p.bD = s * 0.5; p.baja = Math.abs(s) * 0.05; p.inclina = 0.06;
  } else if (a.accion.tipo === 'juntar') {
    const s = Math.sin(paso(hecho % 1, 6) * Math.PI * 2);
    p.baja = 0.27; p.inclina = 0.62 + s * 0.1; p.pI = -0.85; p.pD = 0.75; p.bI = -0.9 - s * 0.45; p.bD = -0.9 + s * 0.45;
  } else if (a.accion.tipo === 'construir') {
    const s = Math.sin(paso((reloj * 1.6) % 1, 6) * Math.PI * 2); p.baja = 0.27; p.inclina = 0.5; p.pI = -0.85; p.pD = 0.75; p.bI = -0.8; p.bD = -1.3 - s * 0.7;
  } else if (a.accion.tipo === 'dejar' || a.accion.tipo === 'tomar') { p.inclina = 0.8; p.baja = 0.08; p.bI = p.bD = -1; p.pI = -0.2; p.pD = 0.2; }
  else { const s = Math.sin(paso((reloj * 0.35 + a.id * 0.4) % 1, 4) * Math.PI * 2); p.inclina = s * 0.02; p.bI = 0.06 + s * 0.04; p.bD = -p.bI; }
  if (a.lleva && a.accion.tipo !== 'juntar' && a.accion.tipo !== 'construir') { p.bI = p.bD = -1.15; }
  return p;
}

/** Dibuja a la aldea entera con pocas llamadas: cada parte del cuerpo se repite para todos. */
export class Gente {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group();
  readonly lugar = new Map<number, THREE.Vector3>();
  private partes: Record<string, THREE.InstancedMesh>; private sombra: THREE.InstancedMesh; private anillo: THREE.Mesh;
  constructor(private altura: (e: number, s: number) => number) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    // Detrás de un árbol se ve un tramado con su forma, para no perder a nadie de vista.
    const silueta = new THREE.MeshBasicMaterial({ color: '#fff0b8', depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -90000 }); // solo si lo que tapa está a más de un metro
    silueta.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); };
    const hacer = (g: THREE.BufferGeometry, n: number, conSilueta = true) => {
      const x = new THREE.InstancedMesh(g, mat, n); x.frustumCulled = false; x.receiveShadow = true; x.renderOrder = 2; x.count = 0; this.grupo.add(x);
      if (conSilueta) { const y = new THREE.InstancedMesh(g, silueta, n); y.instanceMatrix = x.instanceMatrix; y.frustumCulled = false; y.renderOrder = 1; x.userData.silueta = y; this.siluetas.add(y); }
      return x;
    };
    this.partes = { palo: hacer(PALO, MAXIMO * 4, false), canto: hacer(CANTO, MAXIMO * 4, false) };
    for (const [s, c] of Object.entries(CUERPOS)) for (const [p, g] of Object.entries(c)) this.partes[`${s}_${p}`] = hacer(g, p === 'brazo' || p === 'pierna' ? MAXIMO * 2 : MAXIMO);
    // La sombra del suelo se guarda ya hecha; la de la gente es una mancha alargada en la dirección del sol.
    const g = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    this.sombra = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#0c1a18', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12000 }), MAXIMO); this.sombra.frustumCulled = false; this.sombra.renderOrder = -1;
    this.anillo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c0', polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -20000 })); this.anillo.renderOrder = 1;
    this.grupo.add(this.sombra, this.anillo);
  }
  dibujar(aldea: Aldea, parte: number, reloj: number, elegido: number | null) {
    const n: Record<string, number> = {}, B = new THREE.Matrix4(), C = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    const poner = (k: string, base: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0) => {
      const m = this.partes[k], i = (n[k] = (n[k] ?? 0) + 1) - 1; if (i >= m.instanceMatrix.count) return;
      M.makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z).premultiply(base); m.setMatrixAt(i, M);
    };
    const sol = U.uDirSol.value, largo = 1.5 * Math.hypot(sol.x, sol.z) / sol.y, giro = Math.atan2(sol.z, -sol.x);
    this.anillo.visible = false;
    aldea.gente.slice(0, MAXIMO).forEach((a, i) => {
      const e = a.antesEste + (a.este - a.antesEste) * parte, s = a.antesSur + (a.sur - a.antesSur) * parte, y = this.altura(e, s) + 0.03;
      let l = this.lugar.get(a.id); if (!l) this.lugar.set(a.id, l = new THREE.Vector3()); l.set(e, y, s);
      const p = postura(a, reloj), c = a.sexo;
      B.compose(v.set(e, y, s), q.setFromAxisAngle(eje, a.mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA));
      C.makeRotationX(p.inclina).setPosition(0, 0.82 - p.baja, 0); T.multiplyMatrices(B, C);
      poner(`${c}_torso`, T, 0, 0, 0); if (c === 'mujer') poner('mujer_falda', B, 0, 0.82 - p.baja, 0, p.inclina * 0.2); poner(`${c}_cabeza`, T, 0, 0.6, 0.01, -p.inclina * 0.5);
      poner(`${c}_brazo`, T, -0.25, 0.54, 0, p.bI); poner(`${c}_brazo`, T, 0.25, 0.54, 0, p.bD);
      poner(`${c}_pierna`, B, -0.1, 0.82 - p.baja, 0, p.pI); poner(`${c}_pierna`, B, 0.1, 0.82 - p.baja, 0, p.pD);
      if (a.lleva) for (let k = 0; k < a.lleva.cantidad; k++) {
        if (a.lleva.material === 'madera') poner('palo', T, 0, 0.2 + (k >> 1) * 0.11, 0.38 + (k % 2) * 0.12, 0, (k % 3) * 0.07);
        else poner('canto', T, (k % 2) * 0.24 - 0.12, 0.18 + (k >> 1) * 0.2, 0.42, 0, k);
      }
      this.sombra.setMatrixAt(i, M.compose(v.set(e, y + 0.05, s), q.setFromAxisAngle(eje, giro), new THREE.Vector3(largo, 1, 0.55)));
      if (a.id === elegido) { this.anillo.visible = true; this.anillo.position.set(e, y + 0.06, s); }
    });
    this.sombra.count = Math.min(MAXIMO, aldea.gente.length); this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = Math.min(m.instanceMatrix.count, n[k] ?? 0); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh | undefined; if (y) { y.count = m.count; y.visible = m.visible; } }
  }
}
