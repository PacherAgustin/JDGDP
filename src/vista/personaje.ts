import * as THREE from 'three';
import type { Persona, Sexo } from '../sim/juego';
import { TICKS } from '../sim/reloj';
import { U } from './ambiente';
import { armar, caja } from './piezas';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

const ESCALA = 1.18;
const tubo = (arriba: number, abajo: number, alto: number, lados = 8) => { const g = new THREE.CylinderGeometry(arriba, abajo, alto, lados); g.scale(1, 1, 0.72); return g; };
const bola = (r: number) => new THREE.IcosahedronGeometry(r, 1);
const PIEL = '#d59a6c';
const CUERPOS: Record<Sexo, Record<string, THREE.BufferGeometry>> = {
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
interface Pose { baja: number; inclina: number; bI: number; bD: number; pI: number; pD: number; gira: number }
/** Color de quien queda detrás de un árbol: clara de costumbre y oscura sobre la nieve. */
const CLARA = new THREE.Color('#fff0b8'), OSCURA = new THREE.Color('#6b2a12');

/** El personaje. Al empezar se muestran los dos cuerpos para elegir, por eso puede dibujar más de uno. */
export class Personaje {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group(); /** Dónde se lo dibujó. */ readonly lugar = new THREE.Vector3();
  private partes: Record<string, THREE.InstancedMesh> = {}; private n: Record<string, number> = {}; private sombra: THREE.InstancedMesh; private silueta: THREE.MeshBasicMaterial;
  /** Lo que se suaviza entre cuadros: a qué velocidad se lo ve ir, por dónde anda el paso y cuánto está en el agua. */
  private ritmo = 0; private paso = 0; private agua = 0; private andado = -1;
  constructor(private altura: (e: number, s: number) => number, r: Recursos) {
    const mat = materialPiezas(r);
    // Detrás de un árbol se ve un tramado con su forma, para no perderlo de vista. Solo si lo que tapa está a más de un metro.
    this.silueta = new THREE.MeshBasicMaterial({ color: CLARA, depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -90000 });
    this.silueta.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); };
    for (const [s, c] of Object.entries(CUERPOS)) for (const [p, g] of Object.entries(c)) {
      const x = new THREE.InstancedMesh(g, mat, 4), y = new THREE.InstancedMesh(g, this.silueta, 4); x.frustumCulled = y.frustumCulled = false; x.receiveShadow = true; x.renderOrder = 2; y.renderOrder = 1; x.count = y.count = 0; y.instanceMatrix = x.instanceMatrix; x.userData.silueta = y; this.grupo.add(x); this.siluetas.add(y); this.partes[`${s}_${p}`] = x;
    }
    // Su sombra es una mancha alargada en la dirección del sol: la del suelo se guarda ya hecha y no se rehace en cada paso.
    const g = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    this.sombra = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#0c1a18', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12000 }), 4); this.sombra.frustumCulled = false; this.sombra.renderOrder = -1; this.grupo.add(this.sombra);
  }
  /** Sin luz directa, en el cambio del sol a la luna, tampoco hace sombra. */
  sombrear(k: number) { (this.sombra.material as THREE.MeshBasicMaterial).opacity = 0.42 * k; }

  /** De pie, caminando, corriendo o cruzando el agua. Los pasos salen de los metros que de verdad avanzó: contra un árbol no patina. */
  private postura(reloj: number): Pose {
    const v = this.ritmo, anda = Math.min(1, v / 1.5), corre = THREE.MathUtils.smoothstep(v, 2.7, 4.4), f = this.paso * Math.PI * 2, s = Math.sin(f), respira = Math.sin(reloj * 1.7), moja = 1 - this.agua * 0.35;
    const pierna = (0.5 + 0.12 * anda + 0.38 * corre) * anda * moja, brazo = (0.42 + 0.55 * corre) * anda;
    return { pI: s * pierna, pD: -s * pierna, bI: -s * brazo - 0.25 * corre + (1 - anda) * (0.06 + respira * 0.02), bD: s * brazo - 0.25 * corre - (1 - anda) * (0.06 + respira * 0.02), baja: Math.abs(s) * (0.045 + 0.05 * corre) * anda + (1 - anda) * (0.004 + respira * 0.004) - corre * 0.03, inclina: 0.05 * anda + 0.2 * corre + this.agua * 0.06, gira: s * (0.06 + 0.1 * corre) * anda };
  }
  /** Dibuja a quien se juega. "parte" es cuánto pasó del tick en curso. */
  dibujar(p: Persona, parte: number, dt: number, reloj: number) {
    const e = p.antesEste + (p.este - p.antesEste) * parte, s = p.antesSur + (p.sur - p.antesSur) * parte, v = Math.hypot(p.este - p.antesEste, p.sur - p.antesSur) * TICKS, y = this.altura(e, s);
    this.ritmo += (v - this.ritmo) * (1 - Math.exp(-dt * 12)); this.agua += (THREE.MathUtils.clamp(-y / 0.3, 0, 1) - this.agua) * (1 - Math.exp(-dt * 6));
    // Cada par de pasos cubre más camino cuanto más rápido va.
    const andado = p.andado - (1 - parte) * (v / TICKS); if (this.andado >= 0) this.paso += Math.max(0, andado - this.andado) / (1.25 + 0.34 * this.ritmo); this.andado = andado; if (this.ritmo < 0.15) this.paso += (Math.round(this.paso * 2) / 2 - this.paso) * 0.1;
    this.empezar(); this.poner(p.sexo, e, y, s, p.antesMira + (p.mira - p.antesMira) * parte, this.postura(reloj)); this.lugar.set(e, y, s); this.terminar();
  }
  /** Los dos cuerpos, uno al lado del otro, para elegir. "marcado" se adelanta un poco. */
  mostrar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number) {
    this.empezar(); this.ritmo = 0; cuerpos.forEach((c, i) => this.poner(c.sexo, c.este, this.altura(c.este, c.sur), c.sur, mira, this.postura(reloj + i * 1.3))); this.terminar();
  }
  private cuantos = 0;
  private empezar() { this.n = {}; this.cuantos = 0; this.silueta.color.lerpColors(CLARA, OSCURA, U.uNieve.value); }
  private poner(c: Sexo, e: number, y: number, s: number, mira: number, p: Pose) {
    const B = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), alto = 0.82 - p.baja;
    const pieza = (k: string, base: THREE.Matrix4, x: number, h: number, z: number, rx = 0, ry = 0) => { const m = this.partes[k], i = (this.n[k] = (this.n[k] ?? 0) + 1) - 1; m.setMatrixAt(i, M.makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, h, z).premultiply(base)); };
    B.compose(v.set(e, y + 0.03, s), q.setFromAxisAngle(eje, mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA)); T.makeRotationFromEuler(new THREE.Euler(p.inclina, p.gira, 0)).setPosition(0, alto, 0).premultiply(B);
    pieza(`${c}_torso`, T, 0, 0, 0); if (c === 'mujer') pieza('mujer_falda', B, 0, alto, 0, p.inclina * 0.4, p.gira * 0.5); pieza(`${c}_cabeza`, T, 0, 0.6, 0.01, -p.inclina * 0.6, -p.gira);
    pieza(`${c}_brazo`, T, -0.25, 0.54, 0, p.bI); pieza(`${c}_brazo`, T, 0.25, 0.54, 0, p.bD); pieza(`${c}_pierna`, B, -0.1, alto, 0, p.pI); pieza(`${c}_pierna`, B, 0.1, alto, 0, p.pD);
    const sol = U.uDirSol.value, largo = Math.min(4, (1.5 * Math.hypot(sol.x, sol.z)) / sol.y); this.sombra.setMatrixAt(this.cuantos++, M.compose(v.set(e, Math.max(y, 0) + 0.06, s), q.setFromAxisAngle(eje, Math.atan2(sol.z, -sol.x)), new THREE.Vector3(largo, 1, 0.55)));
  }
  private terminar() {
    this.sombra.count = this.cuantos; this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = this.n[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh; y.count = m.count; y.visible = m.visible; }
  }
}
