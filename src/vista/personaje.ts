import * as THREE from 'three';
import type { Persona, Sexo } from '../sim/juego';
import { TICKS } from '../sim/reloj';
import { U } from './ambiente';
import { armar, caja } from './piezas';
import { ANCHO_CADERA, BOLA, CANILLA, ESCALA, MUSLO, Pasos, type Terreno, TOBILLO } from './pasos';
import type { Recursos } from './recursos';
import type { EnAgua } from './estela';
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
interface Pose { /** De 0 a 1: cuánto nada, y dentro de eso cuánto avanza estirado en vez de quedarse flotando. */ nado?: number; estira?: number; brazada?: number; pasos: Pasos; inclina: number; gira: number; ladea: number; respira: number; brazos: [Brazo, Brazo] }
/**
 * Una brazada de pecho, de 0 a 1: tira con los brazos, junta manos y talones, patea abriendo las piernas y se deja ir estirado.
 * Brazos: hombro, cuánto abre y codo. Piernas, desde la cadera: cuánto quedan atrás, a los costados y hacia arriba.
 */
const BRAZOS_NADO = [[0, 2.95, 0.1, 0.08], [0.3, 1.85, 0.85, 0.9], [0.45, 1.0, 0.1, 2.1], [0.62, 2.9, 0.06, 0.25], [1, 2.95, 0.1, 0.08]], PIERNAS_NADO = [[0, 0.73, 0.08, 0.03], [0.25, 0.72, 0.09, 0.02], [0.47, 0.34, 0.2, 0.02], [0.58, 0.5, 0.42, -0.02], [0.72, 0.73, 0.08, 0.03], [1, 0.73, 0.08, 0.03]];
const cuadroDe = (l: number[][], w: number): number[] => { let i = 0; while (i < l.length - 2 && w > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], k = THREE.MathUtils.smoothstep(w, a[0], b[0]); return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k); };
/** Color de quien queda detrás de un árbol: clara de costumbre y oscura sobre la nieve. */
const CLARA = new THREE.Color('#fff0b8'), OSCURA = new THREE.Color('#6b2a12');

/** El personaje. Al empezar se muestran los dos cuerpos para elegir, por eso puede dibujar más de uno. */
export class Personaje {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group(); /** Dónde se lo dibujó. */ readonly lugar = new THREE.Vector3();
  private partes: Record<string, THREE.InstancedMesh> = {}; private n: Record<string, number> = {}; private sombra: THREE.InstancedMesh; private silueta: THREE.MeshBasicMaterial;
  /** Lo que se suaviza entre cuadros: cuánto está en el agua y cuánto se tumba hacia adentro de la curva. */
  private agua = 0; private ladea = 0; private traba = 0; private nado = 0; private estira = 0; private brazada = 0; private antesPies = [true, true];
  /** Hasta dónde se mojó la ropa, contando desde los pies, y cuánto le queda; y hace cuánto que salió. */ private mojado = { alto: 0, queda: 0, afuera: 99 };
  /** Lo que el cuerpo le hace al agua en este cuadro: ver `estela.ts`. */ readonly enAgua: EnAgua = { lugar: this.lugar, hondo: 0, nado: 0, ve: 0, vs: 0, golpes: [], moja: 0 };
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
    // Con agua o plantas a la cintura, los brazos van más altos y abiertos.
    const alza = p === this.pasos ? this.traba * 0.45 : 0, brazo = (lado: number): Brazo => ({ hombro: lado * s * mezcla(0.42, 0.72, corre) - corre * 0.12 + alza, codo: mezcla(0.16 + respira * 0.015, mezcla(0.34, 1.5, corre) + lado * s * mezcla(0.14, 0.22, corre), anda) + alza * 1.3 });
    return { pasos: p, inclina: 0.04 * anda + 0.17 * corre + this.traba * 0.2 * anda, nado: this.nado, estira: this.estira, brazada: this.brazada, gira: -s * mezcla(0.09, 0.17, corre), ladea, respira: (1 - anda) * (0.004 + respira * 0.004), brazos: [brazo(-1), brazo(1)] };
  }
  /** Dibuja a quien se juega. "parte" es cuánto pasó del tick en curso; "apunta", si mira para un lado aunque camine para otro. */
  dibujar(p: Persona, parte: number, dt: number, reloj: number, apunta: boolean) {
    const e = p.antesEste + (p.este - p.antesEste) * parte, s = p.antesSur + (p.sur - p.antesSur) * parte, y = this.altura(e, s), mira = p.antesMira + (p.mira - p.antesMira) * parte;
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)), ve = (p.este - p.antesEste) * TICKS, vs = (p.sur - p.antesSur) * TICKS, hondo = Math.max(0, -y);
    this.agua = va(this.agua, Math.min(1, hondo / 0.8), 6); this.traba = va(this.traba, Math.max(this.agua, 0.8 * (this.suelo.maleza?.(e, s) ?? 0)), 8);
    this.pasos.actualizar(dt, e, s, ve, vs, mira, this.traba); this.nadar(p, dt, y, ve, vs);
    let vira = p.mira - p.antesMira; vira -= Math.round(vira / (2 * Math.PI)) * 2 * Math.PI; this.ladea += ((apunta ? 0 : THREE.MathUtils.clamp(-vira * TICKS * this.pasos.rapidez * 0.006, -0.22, 0.22)) - this.ladea) * (1 - Math.exp(-dt * 9));
    this.empezar(); this.poner(p.sexo, e, y, s, mira, this.postura(this.pasos, reloj, this.ladea)); this.lugar.set(e, THREE.MathUtils.lerp(y, -0.9, this.nado), s); this.mojar(dt, hondo); this.terminar();
  }
  /** Pasa de caminar a nadar y al revés, lleva la cuenta de las brazadas y anota dónde se golpea el agua. */
  private nadar(p: Persona, dt: number, y: number, ve: number, vs: number) {
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)), v = Math.hypot(ve, vs), A = this.enAgua, m = p.mira; A.golpes.length = 0;
    this.nado = va(this.nado, p.nada ? 1 : 0, 4.5); if (this.nado < 0.002) this.nado = 0;
    // De costado o para atrás no se estira: flota parado.
    this.estira = va(this.estira, p.nada ? THREE.MathUtils.smoothstep(ve * Math.sin(m) + vs * Math.cos(m), 0.25, 1.1) : 0, 3.5);
    const antes = this.brazada; this.brazada = (this.brazada + dt * (0.42 + 0.17 * v)) % 1; const paso = (w: number) => antes < w && this.brazada >= w;
    if (this.nado > 0.6 && this.estira > 0.5) {
      if (paso(0.12)) for (const l of [-1, 1]) A.golpes.push({ x: p.este + Math.sin(m) * 0.75 + Math.cos(m) * l * 0.4, z: p.sur + Math.cos(m) * 0.75 - Math.sin(m) * l * 0.4, fuerza: 0.22 });
      if (paso(0.6)) for (const l of [-1, 1]) A.golpes.push({ x: p.este - Math.sin(m) * 1.0 + Math.cos(m) * l * 0.3, z: p.sur - Math.cos(m) * 1.0 - Math.sin(m) * l * 0.3, fuerza: 0.25 + v * 0.12 });
    } else if (this.nado > 0.6 && paso(0.5)) A.golpes.push({ x: p.este, z: p.sur, fuerza: 0.2 });
    // Cada pie golpea al entrar al agua y otra vez, más flojo, al salir.
    this.pasos.pies.forEach((q, i) => { const cambio = q.apoyado !== this.antesPies[i]; this.antesPies[i] = q.apoyado; if (cambio && this.nado < 0.4 && q.huella.punto.y < -0.03 && v > 0.3) A.golpes.push({ x: q.tobillo.x, z: q.tobillo.z, fuerza: Math.min(1, (q.apoyado ? 0.16 : 0.08) + v * 0.09) }); });
    A.hondo = Math.max(0, -y); A.nado = this.nado; A.ve = ve; A.vs = vs;
  }
  /** La ropa queda mojada hasta donde llegó el agua, gotea un rato y se seca en un minuto. */
  private mojar(dt: number, hondo: number) {
    const m = this.mojado, llega = this.nado > 0.5 ? 2.4 : hondo > 0.03 ? hondo + 0.06 : 0; m.afuera = hondo > 0.03 ? 0 : m.afuera + dt;
    if (llega >= m.alto || m.queda <= 0) { m.alto = llega; m.queda = llega ? 1 : 0; } else m.queda = Math.max(0, m.queda - dt / 60);
    this.enAgua.moja = m.queda > 0 ? Math.min(1, 0.3 + m.alto * 0.7) * Math.exp(-m.afuera / 5) : 0; U.uMojado.value.set(this.lugar.y, m.alto, Math.min(1, m.queda * 1.4));
  }
  /** Los dos cuerpos, uno al lado del otro, para elegir. "marcado" se adelanta un poco. */
  mostrar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number) {
    this.empezar(); cuerpos.forEach((c, i) => { const p = (this.parados[i] ??= new Pasos(this.suelo)); p.actualizar(0.016, c.este, c.sur, 0, 0, mira); this.poner(c.sexo, c.este, this.altura(c.este, c.sur), c.sur, mira, this.postura(p, reloj + i * 1.3)); }); this.terminar();
  }
  private cuantos = 0;
  private empezar() { this.n = {}; this.cuantos = 0; this.silueta.color.lerpColors(CLARA, OSCURA, U.uNieve.value); }
  private poner(c: Sexo, e: number, y: number, s: number, mira: number, p: Pose) {
    const nado = p.nado ?? 0, estira = p.estira ?? 0, W = p.brazada ?? 0, L = THREE.MathUtils.lerp, onda = Math.sin(W * 2 * Math.PI);
    const { pasos, gira } = p, { frente, costado, cadera, peso, anda } = pasos, B = new THREE.Matrix4(), T = new THREE.Matrix4(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    const meter = (k: string, m: THREE.Matrix4) => { const x = this.partes[`${c}_${k}`], i = (this.n[`${c}_${k}`] = (this.n[`${c}_${k}`] ?? 0) + 1) - 1; x.setMatrixAt(i, m); return m; };
    /** Pone una pieza colgada de otra y devuelve dónde quedó, para colgarle la que sigue. */
    const pieza = (k: string, base: THREE.Matrix4, x: number, h: number, z: number, rx = 0, ry = 0, rz = 0) => meter(k, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, h, z).premultiply(base));
    // B es el piso bajo la cadera, T la cadera con el torso encima. El lado que está en el aire cae un poco y el torso lo compensa.
    B.compose(v.set(cadera.x, y + 0.015, cadera.z), q.setFromAxisAngle(eje, mira), new THREE.Vector3(ESCALA, ESCALA, ESCALA));
    // Nadando, la cadera sube a la superficie y queda un poco atrás; el cuerpo se acuesta si avanza, y sube y baja con cada brazada.
    const alto = (L(cadera.y, L(-0.5, -0.2, estira) + 0.03 * onda, nado) - y) / ESCALA, atras = -0.4 * estira * nado, cae = peso * 0.05 * anda * (1 - nado), acuesta = L(0.18, 1.32 - 0.16 * Math.max(0, onda), estira), inclina = L(p.inclina * frente, acuesta, nado), camina = 1 - nado;
    T.makeRotationFromEuler(new THREE.Euler(inclina, gira * frente * camina, (p.ladea - costado * p.inclina * 0.5) * camina - cae * 0.6, 'YXZ')).setPosition(0, alto - p.respira, atras).premultiply(B);
    pieza('torso', T, 0, 0, 0); 
    // La falda se abre con la zancada: la rodilla la empuja y asoma por debajo.
    if (c === 'mujer') { const abre = Math.max(0, ...pasos.pies.map((x) => Math.abs((x.tobillo.x - cadera.x) * Math.sin(mira) + (x.tobillo.z - cadera.z) * Math.cos(mira)))), vuela = 1 + 0.16 * anda + Math.min(0.24, abre * 0.45); meter('falda', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(L(-0.2 * anda, acuesta * 0.95, nado), -gira * 0.8 * frente * camina, p.ladea * 0.5 + cae, 'YXZ')).scale(new THREE.Vector3(1 + 0.05 * anda, 1 - 0.14 * anda, vuela)).setPosition(0, alto, atras).premultiply(B)); }
    pieza('cabeza', T, 0, 0.6, 0.01, L(-inclina * 0.7, -acuesta * 0.72, nado), -gira * frente * camina, -p.ladea * 0.5 + cae * 0.6);
    const [nh, na, nc] = cuadroDe(BRAZOS_NADO, W), [pa, pl, ps] = cuadroDe(PIERNAS_NADO, W), brazos = 0.35 + 0.65 * Math.abs(frente), dentro = B.clone().invert(), H = new THREE.Vector3(), A = new THREE.Vector3(), K = new THREE.Vector3(), dobla = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), sinGiro = q.clone().invert(), qp = new THREE.Quaternion();
    /** Un tramo de la pierna, de una articulación a la otra, con la rodilla mirando hacia "dobla". */
    const tramo = (k: string, de: THREE.Vector3, a: THREE.Vector3) => { ey.subVectors(de, a).normalize(); ex.crossVectors(ey, dobla).normalize(); ez.crossVectors(ex, ey); meter(k, new THREE.Matrix4().makeBasis(ex, ey, ez).setPosition(de).premultiply(B)); };
    [-1, 1].forEach((lado, i) => {
      const b = p.brazos[i], hombro = pieza('brazo', T, lado * (c === 'mujer' ? 0.215 : 0.265), 0.52, 0, -L(b.hombro * brazos, L(0.95 + 0.25 * onda, nh, estira), nado), 0, lado * L(0.1, L(0.5 + 0.35 * Math.cos(W * 2 * Math.PI), na, estira), nado)); pieza('antebrazo', hombro, 0, -BRAZO, 0, -L(b.codo, L(0.7, nc, estira), nado), 0, -lado * 0.12);
      // La pierna se arma entre la cadera y el pie, que ya está puesto: la rodilla se dobla lo que haga falta.
      const pie = pasos.pies[i], vira = -gira * 0.8 * frente * camina; H.set(lado * ANCHO_CADERA * Math.cos(vira), alto - 0.015 + lado * cae * ANCHO_CADERA, atras - lado * ANCHO_CADERA * Math.sin(vira)); A.copy(pie.tobillo).setY(pie.tobillo.y + 0.015).applyMatrix4(dentro);
      // Flotando en el lugar, pedalea despacio; avanzando, patada de pecho.
      const pedal = W * 2 * Math.PI + (lado > 0 ? Math.PI : 0); if (nado) A.lerp(K.set(lado * L(0.14, pl, estira), alto + L(-0.6 + 0.09 * Math.sin(pedal), ps - 0.02, estira), atras + L(0.05 + 0.14 * Math.cos(pedal), -pa, estira)), nado);
      ey.subVectors(A, H); const d = Math.max(0.12, Math.min(ey.length(), (MUSLO + CANILLA) * 0.9995)); ey.normalize(); const x = (MUSLO * MUSLO + d * d - CANILLA * CANILLA) / (2 * d); if (!pie.apoyado || nado) A.copy(H).addScaledVector(ey, d);
      qp.copy(sinGiro).multiply(pie.giro); dobla.set(0, 0, 1).applyQuaternion(qp).setY(0).normalize().add(K.set(lado * 0.08, 0, 1)); if (nado) { dobla.lerp(K.set(lado * 0.7, -1.4 * estira, 2 * (1 - estira)), nado); qp.slerp(q.setFromAxisAngle(ex.set(1, 0, 0), L(0.7, 2.7, estira)), nado); } dobla.addScaledVector(ey, -dobla.dot(ey)).normalize(); K.copy(H).addScaledVector(ey, x).addScaledVector(dobla, Math.sqrt(Math.max(0, MUSLO * MUSLO - x * x)));
      tramo('muslo', H, K); tramo('canilla', K, A); const m = meter('pie', new THREE.Matrix4().makeRotationFromQuaternion(qp).setPosition(A).premultiply(B)); pieza('punta', m, 0, -TOBILLO, BOLA, -Math.max(0, pie.cabeceo) * (pie.apoyado ? 1 : 1 - pie.vuelo));
    });
    const sol = U.uDirSol.value, largo = Math.min(4, (1.5 * Math.hypot(sol.x, sol.z)) / sol.y); this.sombra.setMatrixAt(this.cuantos++, M.compose(v.set(e, Math.max(y, 0) + 0.06, s), q.setFromAxisAngle(eje, Math.atan2(sol.z, -sol.x)), new THREE.Vector3(largo, 1, 0.55)));
  }
  private terminar() {
    this.sombra.count = this.cuantos; this.sombra.instanceMatrix.needsUpdate = true;
    for (const [k, m] of Object.entries(this.partes)) { m.count = this.n[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; const y = m.userData.silueta as THREE.InstancedMesh; y.count = m.count; y.visible = m.visible; }
  }
}
