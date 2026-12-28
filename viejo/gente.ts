import * as THREE from 'three';
import { type Aldea, type Aldeano, FAENAS, TIPOS_FUENTE } from '../sim/aldea';
import { estacionDe, ESTACIONES } from '../sim/reloj';
import { U } from './ambiente';
import { armar, caja, CANTO, formaDe, PALO } from './piezas';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

const MAXIMO = 64, ESCALA = 1.18;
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
/** Palo de cavar. */
const PALA = armar([[new THREE.CylinderGeometry(0.03, 0.035, 1.15, 5), '#8d5f38', 0, 0, 0], [caja(0.13, 0.22, 0.04), '#6b4527', 0, -0.55, 0]]);
/** Hacha de piedra: de un lado corta y del otro golpea. */
const HACHA = armar([[new THREE.CylinderGeometry(0.025, 0.03, 0.62, 5), '#8d5f38', 0, 0, 0], [caja(0.07, 0.15, 0.26), '#a7a59c', 0, 0.26, 0.09]]);

/** Caña de pescar: una vara hacia adelante y arriba, con el hilo colgando de la punta. */
const CANA = armar([[new THREE.CylinderGeometry(0.014, 0.03, 1.9, 5).translate(0, 0.95, 0).rotateX(0.95), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.007, 0.007, 1.55, 3), '#e9e2cc', 0, 0.33, 1.54], [new THREE.IcosahedronGeometry(0.045, 0), '#b5502f', 0, -0.44, 1.54]]);
const pesca = (a: Aldeano) => !!FAENAS.find((f) => f.clave === a.faena)?.fuentes.some((x) => TIPOS_FUENTE[x].enElRio);

interface Pose { cana?: boolean; /** Acostado, en radianes. */ tumba?: number; hacha?: boolean; pala?: boolean; baja: number; inclina: number; bI: number; bD: number; pI: number; pD: number }
/** Posturas dibujadas de a pocos cuadros, como en una animación de píxeles. */
function postura(a: Aldeano, reloj: number, altura: number): Pose {
  const paso = (x: number, n: number) => Math.floor(x * n) / n, p: Pose = { baja: 0, inclina: 0, bI: 0.05, bD: 0.05, pI: 0, pD: 0 };
  const hecho = a.accion.total ? (a.accion.total - a.accion.falta) / 10 : reloj;
  if (a.accion.tipo === 'caminar') {
    const f = paso((a.andado / 1.5) % 1, 8) * Math.PI * 2, s = Math.sin(f);
    p.pI = s * 0.62; p.pD = -s * 0.62; p.bI = -s * 0.5; p.bD = s * 0.5; p.baja = Math.abs(s) * 0.05; p.inclina = 0.06;
  } else if (a.accion.tipo === 'juntar' && pesca(a)) {
    // Espera con la caña y al final da el tirón.
    const k = a.accion.total ? 1 - a.accion.falta / a.accion.total : 0, tira = k > 0.86 ? Math.sin(((k - 0.86) / 0.14) * Math.PI) : 0, s = Math.sin(paso((hecho * 0.35) % 1, 5) * Math.PI * 2);
    p.cana = true; p.inclina = 0.08 - tira * 0.3 + s * 0.015; p.bI = p.bD = -1.0 - tira * 0.6 + s * 0.04; p.pI = -0.18; p.pD = 0.2; p.baja = 0.02;
  } else if (a.accion.tipo === 'juntar') {
    const s = Math.sin(paso(hecho % 1, 6) * Math.PI * 2);
    p.baja = 0.27; p.inclina = 0.62 + s * 0.1; p.pI = -0.85; p.pD = 0.75; p.bI = -0.9 - s * 0.45; p.bD = -0.9 + s * 0.45;
  } else if (a.accion.tipo === 'construir') {
    const k = a.accion.total ? 1 - a.accion.falta / a.accion.total : 0, s = Math.sin(paso((hecho * 1.5) % 1, 6) * Math.PI * 2);
    if (a.accion.gesto === 'cavar') { p.inclina = 0.45 + s * 0.2; p.bI = -0.7 - s * 0.35; p.bD = -0.95 - s * 0.35; p.pI = -0.25; p.pD = 0.35; p.baja = 0.08; p.pala = true; }
    else {
      // Agarra la pieza, la lleva a su altura (agachado si va en el piso, con los brazos arriba si va en el techo) y la termina de acomodar.
      const va = paso(Math.min(1, Math.max(0, (k - 0.2) / 0.45)), 6), bajo = altura < 0.5 ? va : 0, brazos = altura < 0.5 ? -0.75 : -Math.min(2.7, 1.1 + altura * 0.75), fin = k > 0.66 ? 1 : 0, golpea = fin * (a.accion.gesto === 'martillar' ? 0.7 : 0.25);
      p.baja = 0.3 * bajo; p.inclina = 0.08 + 0.55 * bajo; p.pI = -0.85 * bajo; p.pD = 0.75 * bajo; p.bI = -1.15 + (brazos + 1.15) * va + s * 0.08 * fin; p.bD = p.bI - s * golpea; p.hacha = fin > 0 && a.accion.gesto === 'martillar';
    }
  } else if (a.accion.tipo === 'talar') {
    const s = Math.sin(paso((hecho * 0.9) % 1, 7) * Math.PI * 2); p.inclina = 0.2 + s * 0.22; p.bI = -1.5 - s * 0.75; p.bD = -1.5 - s * 0.75; p.pI = -0.3; p.pD = 0.35; p.baja = 0.06; p.hacha = true;
  } else if (a.accion.tipo === 'caido') { p.tumba = 1.5; p.pI = -0.5; p.pD = 0.25; p.bI = -1.3; p.bD = -0.9; }
  else if (a.accion.tipo === 'abrigarse') { const s = Math.sin(paso((reloj * 0.8 + a.id * 0.3) % 1, 6) * Math.PI * 2); p.baja = 0.24; p.inclina = 0.3; p.pI = -0.8; p.pD = 0.7; p.bI = -1.25 + s * 0.05; p.bD = -1.25 - s * 0.05; } // manos hacia el fuego
  else if (a.accion.tipo === 'avivar' || a.accion.tipo === 'socorrer') { const s = Math.sin(paso((hecho * 0.9) % 1, 6) * Math.PI * 2); p.baja = 0.3; p.inclina = 0.6 + s * 0.05; p.pI = -0.9; p.pD = 0.8; p.bI = -1.0 - s * 0.2; p.bD = -1.0 + s * 0.2; }
  else if (a.accion.tipo === 'dormir') { p.tumba = 1.5; p.pI = -0.1; p.pD = 0.12; p.bI = -0.25; p.bD = 0.1; }
  else if (a.accion.tipo === 'comer' || a.accion.tipo === 'descansar') {
    // Sentado en el suelo; si come, se lleva la mano a la boca.
    const s = Math.sin(paso((reloj * (a.accion.tipo === 'comer' ? 0.7 : 0.25) + a.id * 0.37) % 1, 5) * Math.PI * 2);
    p.baja = 0.6; p.inclina = 0.1 + s * 0.03; p.pI = -1.42; p.pD = -1.3; p.bI = -0.55; p.bD = a.accion.tipo === 'comer' ? -1.35 - s * 0.55 : -0.6;
  } else if (['dejar', 'tomar', 'servirse'].includes(a.accion.tipo)) { p.inclina = 0.8; p.baja = 0.08; p.bI = p.bD = -1; p.pI = -0.2; p.pD = 0.2; }
  else { const s = Math.sin(paso((reloj * 0.35 + a.id * 0.4) % 1, 4) * Math.PI * 2); p.inclina = s * 0.02; p.bI = 0.06 + s * 0.04; p.bD = -p.bI; }
  if (a.lleva && !['juntar', 'construir', 'talar', 'dormir', 'comer', 'descansar'].includes(a.accion.tipo)) { p.bI = p.bD = -1.15; }
  else if (a.calor < 25 && !a.lleva && ['nada', 'esperar', 'caminar'].includes(a.accion.tipo)) { p.bI = p.bD = -1.0; p.inclina += 0.12 + 0.02 * Math.sin(reloj * 40); } // encogido de frío
  return p;
}

/** Color de quien queda detrás de un árbol: clara de costumbre, oscura sobre la nieve, y roja si está caído. */
const SILUETA = { clara: new THREE.Color('#fff0b8'), nieve: new THREE.Color('#6b2a12'), caido: new THREE.Color('#ff2a1c') };
/** Dibuja a la aldea entera con pocas llamadas: cada parte del cuerpo se repite para todos. */
export class Gente {
  /** A qué altura va la pieza que alguien está poniendo. Lo sabe el dibujo de los edificios. */
  alturaDe: (a: Aldea, edificio: number, pieza: number, pies: number) => number = () => 0;
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group();
  readonly lugar = new Map<number, THREE.Vector3>();
  private partes: Record<string, THREE.InstancedMesh>; private sombra: THREE.InstancedMesh; private anillo: THREE.Mesh;
  private hacer: (g: THREE.BufferGeometry, n: number, conSilueta?: boolean) => THREE.InstancedMesh;
  constructor(private altura: (e: number, s: number) => number, r: Recursos) {
    const mat = materialPiezas(r);
    // Detrás de un árbol se ve un tramado con su forma, para no perder a nadie de vista.
    const silueta = new THREE.MeshBasicMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -90000 }); // solo si lo que tapa está a más de un metro
    silueta.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); };
    const hacer = (g: THREE.BufferGeometry, n: number, conSilueta = true) => {
      const x = new THREE.InstancedMesh(g, mat, n); x.frustumCulled = false; x.receiveShadow = true; x.renderOrder = 2; x.count = 0; this.grupo.add(x);
      if (conSilueta) { const y = new THREE.InstancedMesh(g, silueta, n); y.instanceMatrix = x.instanceMatrix; y.frustumCulled = false; y.renderOrder = 1; for (let i = 0; i < n; i++) y.setColorAt(i, SILUETA.clara); x.userData.silueta = y; this.siluetas.add(y); }
      return x;
    };
    this.hacer = hacer; this.partes = { hacha: hacer(HACHA, MAXIMO, false), pala: hacer(PALA, MAXIMO, false), cana: hacer(CANA, MAXIMO, false) }; for (const m of ['madera', 'piedra', 'fibras', 'bayas', 'pescado']) this.carga(m);
    for (const [s, c] of Object.entries(CUERPOS)) for (const [p, g] of Object.entries(c)) this.partes[`${s}_${p}`] = hacer(g, p === 'brazo' || p === 'pierna' ? MAXIMO * 2 : MAXIMO);
    // La sombra del suelo se guarda ya hecha; la de la gente es una mancha alargada en la dirección del sol.
    const g = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    this.sombra = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#0c1a18', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12000 }), MAXIMO); this.sombra.frustumCulled = false; this.sombra.renderOrder = -1;
    this.anillo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c0', polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -20000 })); this.anillo.renderOrder = 1;
    this.grupo.add(this.sombra, this.anillo);
  }
  /** Sin luz directa, en el cambio del sol a la luna, la gente tampoco hace sombra. */
  sombrear(k: number) { (this.sombra.material as THREE.MeshBasicMaterial).opacity = 0.42 * k; }
  /** La pieza con la que se ve un material en las manos. */
  private carga(m: string): string { const k = `carga_${m}`; this.partes[k] ??= this.hacer(formaDe(m).carga, MAXIMO * 4, false); return k; }
  dibujar(aldea: Aldea, parte: number, reloj: number, elegido: number | null) {
    const n: Record<string, number> = {}, B = new THREE.Matrix4(), C = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    const poner = (k: string, base: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0) => {
      const m = this.partes[k], i = (n[k] = (n[k] ?? 0) + 1) - 1; if (i >= m.instanceMatrix.count) return;
      M.makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z).premultiply(base); m.setMatrixAt(i, M); (m.userData.silueta as THREE.InstancedMesh | undefined)?.setColorAt(i, tono);
    };
    const sol = U.uDirSol.value, largo = 1.5 * Math.hypot(sol.x, sol.z) / sol.y, giro = Math.atan2(sol.z, -sol.x);
    this.anillo.visible = false; let tono = SILUETA.clara; const nieva = estacionDe(aldea.tick) === ESTACIONES.length - 1;
    aldea.gente.slice(0, MAXIMO).forEach((a, i) => {
      const e = a.antesEste + (a.este - a.antesEste) * parte, s = a.antesSur + (a.sur - a.antesSur) * parte, y = this.altura(e, s) + 0.03;
      let l = this.lugar.get(a.id); if (!l) this.lugar.set(a.id, l = new THREE.Vector3()); l.set(e, y, s); tono = a.caido ? SILUETA.caido : nieva ? SILUETA.nieve : SILUETA.clara;
      if (a.adentro !== null) { this.sombra.setMatrixAt(i, M.makeScale(0, 0, 0)); if (a.id === elegido) this.anillo.visible = false; return; } // está adentro de un edificio
      const p = postura(a, reloj, a.accion.tipo === 'construir' ? this.alturaDe(aldea, a.accion.edificio!, a.accion.pieza!, y) : 0), c = a.sexo;
      B.compose(v.set(e, y, s), q.setFromAxisAngle(eje, a.mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA)); if (p.tumba) B.multiply(C.makeRotationX(-p.tumba).setPosition(0, 0.16, 0.8));
      C.makeRotationX(p.inclina).setPosition(0, 0.82 - p.baja, 0); T.multiplyMatrices(B, C);
      poner(`${c}_torso`, T, 0, 0, 0); if (c === 'mujer') poner('mujer_falda', B, 0, 0.82 - p.baja, 0, p.inclina * 0.2); poner(`${c}_cabeza`, T, 0, 0.6, 0.01, -p.inclina * 0.5);
      poner(`${c}_brazo`, T, -0.25, 0.54, 0, p.bI); poner(`${c}_brazo`, T, 0.25, 0.54, 0, p.bD);
      poner(`${c}_pierna`, B, -0.1, 0.82 - p.baja, 0, p.pI); poner(`${c}_pierna`, B, 0.1, 0.82 - p.baja, 0, p.pD);
      if (a.lleva && !a.vianda) for (let k = 0; k < a.lleva.cantidad; k++) {
        const q = this.carga(a.lleva.material), largo = formaDe(a.lleva.material).carga === PALO;
        if (largo || a.lleva.material === 'fibras') poner(q, T, 0, 0.2 + (k >> 1) * (largo ? 0.11 : 0.19), 0.38 + (k % 2) * (largo ? 0.12 : 0.2), 0, (k % 3) * 0.07);
        else poner(q, T, (k % 2) * 0.24 - 0.12, 0.18 + (k >> 1) * (formaDe(a.lleva.material).carga === CANTO ? 0.2 : 0.14), 0.42, 0, k);
      }
      if (a.vianda && a.accion.tipo === 'comer') poner(this.carga(a.vianda.material), T, 0.1, 0.18, 0.4);
      if (p.hacha) poner('hacha', T, 0, 0.54 - Math.cos(p.bI) * 0.6, -Math.sin(p.bI) * 0.6, p.bI + 1.6);
      if (p.cana) poner('cana', T, 0.05, 0.3, 0.42, (p.bI + 1) * 0.7);
      if (p.pala) poner('pala', T, 0, 0.2, 0.42, 0.5 + p.bI * 0.2);
      this.sombra.setMatrixAt(i, M.compose(v.set(e, y + 0.05, s), q.setFromAxisAngle(eje, giro), new THREE.Vector3(p.tumba || p.baja > 0.5 ? 0.9 : largo, 1, 0.55)));
      if (a.id === elegido) { this.anillo.visible = true; this.anillo.position.set(e, y + 0.06, s); }
    });
    this.sombra.count = Math.min(MAXIMO, aldea.gente.length); this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = Math.min(m.instanceMatrix.count, n[k] ?? 0); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh | undefined; if (y) { y.instanceColor!.needsUpdate = true; y.count = m.count; y.visible = m.visible; } }
  }
}
