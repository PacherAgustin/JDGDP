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
/** Largo de cada tramo, de la cadera al piso y del hombro a la mano. */
const MUSLO = 0.4, CANILLA = 0.35, TOBILLO = 0.075, BRAZO = 0.27;
const hueso = (arriba: number, abajo: number, alto: number) => new THREE.CylinderGeometry(arriba, abajo, alto, 8);
/** Brazos y piernas en tramos que se doblan. Cada uno cuelga de su articulación, y la bola de la punta tapa la unión. */
const miembros = (c: { manga: string; piel: string; muslo: string; canilla: string; bota: string; brazo: number; pierna: number }): Record<string, THREE.BufferGeometry> => ({
  brazo: armar([[bola(c.brazo * 1.18), c.manga, 0, 0, 0], [hueso(c.brazo * 1.2, c.brazo, BRAZO), c.manga, 0, -BRAZO / 2, 0], [bola(c.brazo * 0.95), c.piel, 0, -BRAZO, 0]]),
  antebrazo: armar([[hueso(c.brazo * 0.9, c.brazo * 0.66, 0.24), c.piel, 0, -0.12, 0], [bola(c.brazo * 0.95), c.piel, 0, -0.265, 0.01]]),
  muslo: armar([[bola(c.pierna * 1.12), c.muslo, 0, 0, 0], [hueso(c.pierna * 1.12, c.pierna * 0.84, MUSLO), c.muslo, 0, -MUSLO / 2, 0], [bola(c.pierna * 0.86), c.canilla, 0, -MUSLO, 0]]),
  canilla: armar([[hueso(c.pierna * 0.86, c.pierna * 0.62, CANILLA), c.canilla, 0, -CANILLA / 2, 0], [hueso(c.pierna * 0.86, c.pierna * 0.8, 0.13), c.bota, 0, -CANILLA + 0.03, 0]]),
  pie: armar([[bola(0.07), c.bota, 0, -0.01, -0.01], [caja(0.115, 0.075, 0.15), c.bota, 0, -0.0375, 0.045], [bola(0.056).scale(1, 0.66, 1.1), c.bota, 0, -0.038, 0.125]]),
});
const CUERPOS: Record<Sexo, Record<string, THREE.BufferGeometry>> = {
  mujer: {
    torso: armar([[tubo(0.17, 0.2, 0.46), '#b5502f', 0, 0.36, 0], [tubo(0.21, 0.21, 0.06), '#e0b45a', 0, 0.15, 0]]),
    falda: armar([[tubo(0.2, 0.33, 0.5), '#b5502f', 0, -0.1, 0], [tubo(0.345, 0.345, 0.07), '#7c3420', 0, -0.32, 0], [caja(0.12, 0.14, 0.02), '#dcc08a', 0.09, -0.12, 0.2]]),
    cabeza: armar([[bola(0.155), PIEL, 0, 0.16, 0.01], [bola(0.175), '#4a2418', 0, 0.2, -0.045], [caja(0.2, 0.34, 0.1), '#4a2418', 0, 0.02, -0.14]]),
    ...miembros({ manga: '#c9653c', piel: PIEL, muslo: PIEL, canilla: PIEL, bota: '#4b3020', brazo: 0.05, pierna: 0.068 }),
  },
  hombre: {
    torso: armar([[tubo(0.22, 0.2, 0.48), '#d8c493', 0, 0.36, 0], [tubo(0.2, 0.25, 0.3), '#d8c493', 0, 0, 0], [caja(0.16, 0.1, 0.02), '#a98a55', -0.07, -0.06, 0.18], [tubo(0.215, 0.215, 0.06), '#5a3a22', 0, 0.14, 0]]),
    cabeza: armar([[bola(0.16), PIEL, 0, 0.17, 0.01], [bola(0.172), '#2c1c14', 0, 0.225, -0.035], [bola(0.115).scale(1, 0.72, 0.8), '#2c1c14', 0, 0.075, 0.065]]),
    ...miembros({ manga: '#d8c493', piel: PIEL, muslo: '#5d6472', canilla: '#565d6b', bota: '#3a2618', brazo: 0.06, pierna: 0.082 }),
  },
};
/** Ángulos en radianes. Pierna: cadera hacia adelante, cuánto se dobla la rodilla y cuánto baja la punta del pie. Brazo: hombro hacia adelante y codo. */
interface Pierna { cadera: number; rodilla: number; punta: number }
interface Brazo { hombro: number; codo: number }
interface Pose { alto: number; inclina: number; gira: number; ladea: number; piernas: [Pierna, Pierna]; brazos: [Brazo, Brazo] }
/** Una loma suave alrededor de "centro" en una vuelta que va de 0 a 1. */
const loma = (f: number, centro: number, ancho: number) => { let d = f - centro; d -= Math.round(d); return Math.abs(d) < ancho ? 0.5 + 0.5 * Math.cos((d / ancho) * Math.PI) : 0; };
/** Color de quien queda detrás de un árbol: clara de costumbre y oscura sobre la nieve. */
const CLARA = new THREE.Color('#fff0b8'), OSCURA = new THREE.Color('#6b2a12');

/** El personaje. Al empezar se muestran los dos cuerpos para elegir, por eso puede dibujar más de uno. */
export class Personaje {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group(); /** Dónde se lo dibujó. */ readonly lugar = new THREE.Vector3();
  private partes: Record<string, THREE.InstancedMesh> = {}; private n: Record<string, number> = {}; private sombra: THREE.InstancedMesh; private silueta: THREE.MeshBasicMaterial;
  /** Lo que se suaviza entre cuadros: a qué velocidad se lo ve ir, por dónde anda el paso y cuánto está en el agua. */
  private ritmo = 0; private paso = 0; private agua = 0; private andado = -1; /** Hacia dónde va el paso, visto desde el cuerpo: adelante (1) o atrás (-1), y hacia un costado o el otro. */ private frente = 1; private costado = 0; /** Cuánto se tumba hacia adentro de la curva. */ private ladea = 0;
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

  /**
   * De pie, caminando, corriendo o cruzando el agua. Los pasos salen de los metros que de verdad avanzó: contra un árbol no patina.
   * Cada pierna da la misma vuelta con medio paso de diferencia: apoya el talón adelante (0), empuja con la punta atrás (0,5) y vuelve por el aire con la rodilla doblada.
   */
  private postura(reloj: number): Pose {
    const v = this.ritmo, anda = Math.min(1, v / 1.6), corre = THREE.MathUtils.smoothstep(v, 3, 6.2), mezcla = THREE.MathUtils.lerp, respira = Math.sin(reloj * 1.7), moja = 1 - this.agua * 0.3;
    const pierna = (f: number): Pierna => ({
      cadera: anda * moja * (Math.cos(f * Math.PI * 2) * mezcla(0.46, 0.68, corre) + mezcla(0.05, 0.16, corre) + loma(f, 0.8, 0.25) * mezcla(0.1, 0.28, corre)),
      rodilla: mezcla(0.03, mezcla(0.1, 0.24, corre) + loma(f, 0.73, 0.3) * mezcla(0.95, 1.75, corre) + loma(f, 0.13, 0.16) * mezcla(0.16, 0.3, corre), anda),
      punta: anda * (loma(f, 0.58, 0.24) * mezcla(0.6, 0.95, corre) - loma(f, 0, 0.13) * mezcla(0.28, 0.1, corre)),
    });
    const f = this.paso - Math.floor(this.paso), piernas: [Pierna, Pierna] = [pierna(f), pierna((f + 0.5) % 1)], s = Math.cos(f * Math.PI * 2);
    // La cadera queda a la altura que deja apoyado el pie más bajo. Al correr hay un instante en el aire.
    const largo = (p: Pierna) => MUSLO * Math.cos(p.cadera) + CANILLA * Math.cos(p.cadera - p.rodilla), alto = Math.max(largo(piernas[0]), largo(piernas[1])) + TOBILLO + corre * 0.07 * s * s;
    const brazo = (lado: number): Brazo => ({ hombro: anda * (lado * s * mezcla(0.42, 0.72, corre) - corre * 0.12), codo: mezcla(0.16 + respira * 0.015, mezcla(0.34, 1.5, corre) + lado * s * mezcla(0.14, 0.22, corre), anda) });
    return { alto: alto - (1 - anda) * (0.004 + respira * 0.004), inclina: 0.04 * anda + 0.17 * corre + this.agua * 0.06, gira: -s * mezcla(0.09, 0.17, corre) * anda, ladea: this.ladea, piernas, brazos: [brazo(-1), brazo(1)] };
  }
  /** Dibuja a quien se juega. "parte" es cuánto pasó del tick en curso; "apunta", si mira para un lado aunque camine para otro. */
  dibujar(p: Persona, parte: number, dt: number, reloj: number, apunta: boolean) {
    const e = p.antesEste + (p.este - p.antesEste) * parte, s = p.antesSur + (p.sur - p.antesSur) * parte, v = Math.hypot(p.este - p.antesEste, p.sur - p.antesSur) * TICKS, y = this.altura(e, s);
    this.ritmo += (v - this.ritmo) * (1 - Math.exp(-dt * 12)); this.agua += (THREE.MathUtils.clamp(-y / 0.3, 0, 1) - this.agua) * (1 - Math.exp(-dt * 6));
    // Cada par de pasos cubre más camino cuanto más rápido va.
    const andado = p.andado - (1 - parte) * (v / TICKS); if (this.andado >= 0) this.paso += Math.max(0, andado - this.andado) / ((1.15 + 0.32 * this.ritmo) * (1 - 0.35 * Math.abs(this.costado))); this.andado = andado; if (this.ritmo < 0.15) this.paso += (Math.round(this.paso * 2) / 2 - this.paso) * 0.1;
// Todo el cuerpo mira hacia donde se le pide; si va para otro lado, camina de costado o para atrás.
    const mira = p.antesMira + (p.mira - p.antesMira) * parte, k = 1 - Math.exp(-dt * 16); let va = 0; if (apunta && v > 0.1) va = Math.atan2(p.este - p.antesEste, p.sur - p.antesSur) - mira;
    this.frente += (Math.cos(va) - this.frente) * k; this.costado += (Math.sin(va) - this.costado) * k;
    let vira = p.mira - p.antesMira; vira -= Math.round(vira / (2 * Math.PI)) * 2 * Math.PI; this.ladea += ((apunta ? 0 : THREE.MathUtils.clamp(-vira * TICKS * this.ritmo * 0.006, -0.22, 0.22)) - this.ladea) * (1 - Math.exp(-dt * 9));
    this.empezar(); this.poner(p.sexo, e, y, s, mira, this.postura(reloj), this.frente, this.costado); this.lugar.set(e, y, s); this.terminar();
  }
  /** Los dos cuerpos, uno al lado del otro, para elegir. "marcado" se adelanta un poco. */
  mostrar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number) {
    this.empezar(); this.ritmo = 0; cuerpos.forEach((c, i) => this.poner(c.sexo, c.este, this.altura(c.este, c.sur), c.sur, mira, this.postura(reloj + i * 1.3))); this.terminar();
  }
  private cuantos = 0;
  private empezar() { this.n = {}; this.cuantos = 0; this.silueta.color.lerpColors(CLARA, OSCURA, U.uNieve.value); }
  private poner(c: Sexo, e: number, y: number, s: number, mira: number, p: Pose, frente = 1, costado = 0) {
    const B = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), { alto } = p;
    /** Pone una pieza colgada de otra y devuelve dónde quedó, para colgarle la que sigue. */
    const pieza = (k: string, base: THREE.Matrix4, x: number, h: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = this.partes[`${c}_${k}`], i = (this.n[`${c}_${k}`] = (this.n[`${c}_${k}`] ?? 0) + 1) - 1, r = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, h, z).premultiply(base); m.setMatrixAt(i, r); return r; };
    B.compose(v.set(e, y + 0.03, s), q.setFromAxisAngle(eje, mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA)); T.makeRotationFromEuler(new THREE.Euler(p.inclina * frente, p.gira * frente, p.ladea - costado * p.inclina * 0.5, 'YXZ')).setPosition(0, alto, 0).premultiply(B);
    pieza('torso', T, 0, 0, 0); if (c === 'mujer') pieza('falda', B, 0, alto, 0, p.inclina * 0.4 * frente, -p.gira * 0.5 * frente, p.ladea * 0.5); pieza('cabeza', T, 0, 0.6, 0.01, -p.inclina * 0.7 * frente, -p.gira * frente, -p.ladea * 0.5);
    // De costado, el paso es más corto, una pierna se abre y la otra la alcanza sin cruzarse, y la rodilla siempre se dobla hacia adelante.
    const lateral = Math.abs(costado), corto = 1 - 0.45 * lateral, brazos = 0.35 + 0.65 * Math.abs(frente);
    [-1, 1].forEach((lado, i) => {
      const b = p.brazos[i], g = p.piernas[i], hombro = pieza('brazo', T, lado * (c === 'mujer' ? 0.215 : 0.265), 0.52, 0, -b.hombro * brazos, 0, lado * 0.1); pieza('antebrazo', hombro, 0, -BRAZO, 0, -b.codo, 0, -lado * 0.12);
      const paso = g.cadera * corto, rodilla = g.rodilla * (1 - 0.35 * lateral - 0.3 * Math.max(0, -frente)), alza = rodilla * 0.5 * Math.max(lateral, -frente), adelante = paso * frente + alza, abre = paso * costado + lado * (0.02 + 0.13 * lateral * Math.min(1, this.ritmo / 1.6));
      const muslo = pieza('muslo', B, lado * 0.095, alto, 0, -adelante, 0, abre), canilla = pieza('canilla', muslo, 0, -MUSLO, 0, rodilla); pieza('pie', canilla, 0, -CANILLA, 0.005, adelante - rodilla + g.punta * Math.max(0.25, frente), 0, -abre);
    });
    const sol = U.uDirSol.value, largo = Math.min(4, (1.5 * Math.hypot(sol.x, sol.z)) / sol.y); this.sombra.setMatrixAt(this.cuantos++, M.compose(v.set(e, Math.max(y, 0) + 0.06, s), q.setFromAxisAngle(eje, Math.atan2(sol.z, -sol.x)), new THREE.Vector3(largo, 1, 0.55)));
  }
  private terminar() {
    this.sombra.count = this.cuantos; this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = this.n[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh; y.count = m.count; y.visible = m.visible; }
  }
}
