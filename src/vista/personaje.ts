import * as THREE from 'three';
import type { Persona, Sexo } from '../sim/juego';
import { TICKS } from '../sim/reloj';
import { U } from './ambiente';
import { armar, caja } from './piezas';
import { ANCHO_CADERA, BOLA, CANILLA, ESCALA, MUSLO, Pasos, type Terreno, TOBILLO } from './pasos';
import type { Recursos } from './recursos';
import { materialPiezas } from './telas';

const tubo = (arriba: number, abajo: number, alto: number, lados = 8) => { const g = new THREE.CylinderGeometry(arriba, abajo, alto, lados); g.scale(1, 1, 0.72); return g; };
const bola = (r: number) => new THREE.IcosahedronGeometry(r, 1);
const PIEL = '#d59a6c';
/** Del hombro al codo. Las medidas de las piernas están en `pasos.ts`. */
const BRAZO = 0.27;
const hueso = (arriba: number, abajo: number, alto: number) => new THREE.CylinderGeometry(arriba, abajo, alto, 8);
/** Brazos y piernas en tramos que se doblan. Cada uno cuelga de su articulación, y la bola de la punta tapa la unión. */
const miembros = (c: { manga: string; piel: string; muslo: string; canilla: string; bota: string; brazo: number; pierna: number }): Record<string, THREE.BufferGeometry> => ({
  brazo: armar([[bola(c.brazo * 1.18), c.manga, 0, 0, 0], [hueso(c.brazo * 1.2, c.brazo, BRAZO), c.manga, 0, -BRAZO / 2, 0], [bola(c.brazo * 0.95), c.piel, 0, -BRAZO, 0]]),
  antebrazo: armar([[hueso(c.brazo * 0.9, c.brazo * 0.66, 0.24), c.piel, 0, -0.12, 0], [bola(c.brazo * 0.95), c.piel, 0, -0.265, 0.01]]),
  muslo: armar([[bola(c.pierna * 1.12), c.muslo, 0, 0, 0], [hueso(c.pierna * 1.12, c.pierna * 0.84, MUSLO), c.muslo, 0, -MUSLO / 2, 0], [bola(c.pierna * 0.86), c.canilla, 0, -MUSLO, 0]]),
  canilla: armar([[hueso(c.pierna * 0.86, c.pierna * 0.62, CANILLA), c.canilla, 0, -CANILLA / 2, 0], [hueso(c.pierna * 0.86, c.pierna * 0.8, 0.13), c.bota, 0, -CANILLA + 0.03, 0]]),
  pie: armar([[bola(0.07), c.bota, 0, -0.01, -0.01], [caja(0.11, 0.073, 0.155), c.bota, 0, -0.0385, 0.017], [caja(0.1, 0.05, 0.05), c.bota, 0, -0.012, 0.045]]),
  // La punta es otra pieza: se dobla al despegar.
  punta: armar([[bola(0.055).scale(1.02, 0.62, 0.7), c.bota, 0, 0.034, 0], [bola(0.056).scale(1, 0.6, 1.25), c.bota, 0, 0.0335, 0.025]]),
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
/** Ángulos en radianes. Brazo: hombro hacia adelante y codo. */
interface Brazo { hombro: number; codo: number }
interface Pose { pasos: Pasos; inclina: number; gira: number; ladea: number; respira: number; brazos: [Brazo, Brazo] }
/** Color de quien queda detrás de un árbol: clara de costumbre y oscura sobre la nieve. */
const CLARA = new THREE.Color('#fff0b8'), OSCURA = new THREE.Color('#6b2a12');

/** El personaje. Al empezar se muestran los dos cuerpos para elegir, por eso puede dibujar más de uno. */
export class Personaje {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group(); /** Dónde se lo dibujó. */ readonly lugar = new THREE.Vector3();
  private partes: Record<string, THREE.InstancedMesh> = {}; private n: Record<string, number> = {}; private sombra: THREE.InstancedMesh; private silueta: THREE.MeshBasicMaterial;
  /** Lo que se suaviza entre cuadros: cuánto está en el agua y cuánto se tumba hacia adentro de la curva. */
  private agua = 0; private ladea = 0;
  /** Los pies de quien se juega, y los de cada cuerpo al elegir. */ readonly pasos: Pasos; private parados: Pasos[] = []; private altura: (e: number, s: number) => number;
  constructor(private suelo: Terreno, r: Recursos) {
    this.altura = suelo.altura; this.pasos = new Pasos(suelo);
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

  /** De pie, caminando, corriendo o cruzando el agua. Las piernas salen de dónde pisa cada pie (`pasos.ts`), y el resto del cuerpo las acompaña. */
  private postura(p: Pasos, reloj: number, ladea = 0): Pose {
    const { anda, corre, tijera: s } = p, mezcla = THREE.MathUtils.lerp, respira = Math.sin(reloj * 1.7);
    const brazo = (lado: number): Brazo => ({ hombro: lado * s * mezcla(0.42, 0.72, corre) - corre * 0.12, codo: mezcla(0.16 + respira * 0.015, mezcla(0.34, 1.5, corre) + lado * s * mezcla(0.14, 0.22, corre), anda) });
    return { pasos: p, inclina: 0.04 * anda + 0.17 * corre + this.agua * 0.06, gira: -s * mezcla(0.09, 0.17, corre), ladea, respira: (1 - anda) * (0.004 + respira * 0.004), brazos: [brazo(-1), brazo(1)] };
  }
  /** Dibuja a quien se juega. "parte" es cuánto pasó del tick en curso; "apunta", si mira para un lado aunque camine para otro. */
  dibujar(p: Persona, parte: number, dt: number, reloj: number, apunta: boolean) {
    const e = p.antesEste + (p.este - p.antesEste) * parte, s = p.antesSur + (p.sur - p.antesSur) * parte, y = this.altura(e, s), mira = p.antesMira + (p.mira - p.antesMira) * parte;
    this.agua += (THREE.MathUtils.clamp(-y / 0.3, 0, 1) - this.agua) * (1 - Math.exp(-dt * 6));
    this.pasos.actualizar(dt, e, s, (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS, mira, this.agua);
    let vira = p.mira - p.antesMira; vira -= Math.round(vira / (2 * Math.PI)) * 2 * Math.PI; this.ladea += ((apunta ? 0 : THREE.MathUtils.clamp(-vira * TICKS * this.pasos.rapidez * 0.006, -0.22, 0.22)) - this.ladea) * (1 - Math.exp(-dt * 9));
    this.empezar(); this.poner(p.sexo, e, y, s, mira, this.postura(this.pasos, reloj, this.ladea)); this.lugar.set(e, y, s); this.terminar();
  }
  /** Los dos cuerpos, uno al lado del otro, para elegir. "marcado" se adelanta un poco. */
  mostrar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number) {
    this.empezar(); cuerpos.forEach((c, i) => { const p = (this.parados[i] ??= new Pasos(this.suelo)); p.actualizar(0.016, c.este, c.sur, 0, 0, mira); this.poner(c.sexo, c.este, this.altura(c.este, c.sur), c.sur, mira, this.postura(p, reloj + i * 1.3)); }); this.terminar();
  }
  private cuantos = 0;
  private empezar() { this.n = {}; this.cuantos = 0; this.silueta.color.lerpColors(CLARA, OSCURA, U.uNieve.value); }
  private poner(c: Sexo, e: number, y: number, s: number, mira: number, p: Pose) {
    const { pasos, inclina, gira } = p, { frente, costado, cadera, peso, anda } = pasos, B = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    const meter = (k: string, m: THREE.Matrix4) => { const x = this.partes[`${c}_${k}`], i = (this.n[`${c}_${k}`] = (this.n[`${c}_${k}`] ?? 0) + 1) - 1; x.setMatrixAt(i, m); return m; };
    /** Pone una pieza colgada de otra y devuelve dónde quedó, para colgarle la que sigue. */
    const pieza = (k: string, base: THREE.Matrix4, x: number, h: number, z: number, rx = 0, ry = 0, rz = 0) => meter(k, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, h, z).premultiply(base));
    // B es el piso bajo la cadera, T la cadera con el torso encima. El lado que está en el aire cae un poco y el torso lo compensa.
    B.compose(v.set(cadera.x, y + 0.015, cadera.z), q.setFromAxisAngle(eje, mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA)); const alto = (cadera.y - y) / ESCALA, cae = peso * 0.05 * anda;
    T.makeRotationFromEuler(new THREE.Euler(inclina * frente, gira * frente, p.ladea - costado * inclina * 0.5 - cae * 0.6, 'YXZ')).setPosition(0, alto - p.respira, 0).premultiply(B);
    pieza('torso', T, 0, 0, 0); 
    // La falda se abre con la zancada: la rodilla la empuja y asoma por debajo.
    if (c === 'mujer') { const abre = Math.max(0, ...pasos.pies.map((x) => Math.abs((x.tobillo.x - cadera.x) * Math.sin(mira) + (x.tobillo.z - cadera.z) * Math.cos(mira)))), vuela = 1 + 0.16 * anda + Math.min(0.24, abre * 0.45); meter('falda', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.2 * anda, -gira * 0.8 * frente, p.ladea * 0.5 + cae, 'YXZ')).scale(new THREE.Vector3(1 + 0.05 * anda, 1 - 0.14 * anda, vuela)).setPosition(0, alto, 0).premultiply(B)); }
    pieza('cabeza', T, 0, 0.6, 0.01, -inclina * 0.7 * frente, -gira * frente, -p.ladea * 0.5 + cae * 0.6);
    const brazos = 0.35 + 0.65 * Math.abs(frente), dentro = B.clone().invert(), H = new THREE.Vector3(), A = new THREE.Vector3(), K = new THREE.Vector3(), dobla = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), sinGiro = q.clone().invert(), qp = new THREE.Quaternion();
    /** Un tramo de la pierna, de una articulación a la otra, con la rodilla mirando hacia "dobla". */
    const tramo = (k: string, de: THREE.Vector3, a: THREE.Vector3) => { ey.subVectors(de, a).normalize(); ex.crossVectors(ey, dobla).normalize(); ez.crossVectors(ex, ey); meter(k, new THREE.Matrix4().makeBasis(ex, ey, ez).setPosition(de).premultiply(B)); };
    [-1, 1].forEach((lado, i) => {
      const b = p.brazos[i], hombro = pieza('brazo', T, lado * (c === 'mujer' ? 0.215 : 0.265), 0.52, 0, -b.hombro * brazos, 0, lado * 0.1); pieza('antebrazo', hombro, 0, -BRAZO, 0, -b.codo, 0, -lado * 0.12);
      // La pierna se arma entre la cadera y el pie, que ya está puesto: la rodilla se dobla lo que haga falta.
      const pie = pasos.pies[i], vira = -gira * 0.8 * frente; H.set(lado * ANCHO_CADERA * Math.cos(vira), alto - 0.015 + lado * cae * ANCHO_CADERA, -lado * ANCHO_CADERA * Math.sin(vira)); A.copy(pie.tobillo).setY(pie.tobillo.y + 0.015).applyMatrix4(dentro);
      ey.subVectors(A, H); const d = Math.max(0.12, Math.min(ey.length(), (MUSLO + CANILLA) * 0.9995)); ey.normalize(); const x = (MUSLO * MUSLO + d * d - CANILLA * CANILLA) / (2 * d); if (!pie.apoyado) A.copy(H).addScaledVector(ey, d);
      qp.copy(sinGiro).multiply(pie.giro); dobla.set(0, 0, 1).applyQuaternion(qp).setY(0).normalize().add(K.set(lado * 0.08, 0, 1)); dobla.addScaledVector(ey, -dobla.dot(ey)).normalize(); K.copy(H).addScaledVector(ey, x).addScaledVector(dobla, Math.sqrt(Math.max(0, MUSLO * MUSLO - x * x)));
      tramo('muslo', H, K); tramo('canilla', K, A); const m = meter('pie', new THREE.Matrix4().makeRotationFromQuaternion(qp).setPosition(A).premultiply(B)); pieza('punta', m, 0, -TOBILLO, BOLA, -Math.max(0, pie.cabeceo) * (pie.apoyado ? 1 : 1 - pie.vuelo));
    });
    const sol = U.uDirSol.value, largo = Math.min(4, (1.5 * Math.hypot(sol.x, sol.z)) / sol.y); this.sombra.setMatrixAt(this.cuantos++, M.compose(v.set(e, Math.max(y, 0) + 0.06, s), q.setFromAxisAngle(eje, Math.atan2(sol.z, -sol.x)), new THREE.Vector3(largo, 1, 0.55)));
  }
  private terminar() {
    this.sombra.count = this.cuantos; this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = this.n[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh; y.count = m.count; y.visible = m.visible; }
  }
}
