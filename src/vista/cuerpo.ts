import * as THREE from 'three';
import datos from '../datos/cuerpo.json';
import type { Sexo } from '../sim/juego';

/**
 * El cuerpo: un esqueleto que mueve la piel, el pelo y lo que tenga puesto.
 * Las medidas están en `src/datos/cuerpo.json` y la forma la arma `muneco.ts`; una prenda nueva es una malla más con los mismos huesos, y por eso no se atraviesa con la piel.
 * No sabe caminar ni trabajar: se le da una `Postura` (dónde van la cadera, las manos y los pies) y resuelve codos, rodillas y todo lo demás.
 * Todo va en metros, visto desde el personaje: x hacia su izquierda, y hacia arriba, z hacia adelante. El lado 0 es el derecho (-1) y el 1, el izquierdo (+1).
 */
export type Medidas = (typeof datos)['hombre']; export type Pierna = Medidas['pierna']; type Punto = keyof Medidas['puntos'];
export const MEDIDAS: Record<Sexo, Medidas> = { hombre: datos.hombre, mujer: datos.mujer };
export const LADOS = [-1, 1] as const, LETRA = ['D', 'I'] as const;
type V3 = THREE.Vector3; type Q4 = THREE.Quaternion;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), EJE_X = v3(1), EJE_Y = v3(0, 1), EJE_Z = v3(0, 0, 1), entre = THREE.MathUtils.clamp;

/** Una mano: dónde está la muñeca, cómo está girada (los dedos hacia -y, el pulgar hacia +z), hacia dónde apunta el codo y cuánto cierra los dedos. */
export interface Mano { p: V3; q: Q4; codo: V3; cierra: number }
/** Un pie: el tobillo, cómo está girado, hacia dónde apunta la rodilla y cuánto se dobla la punta. */
export interface PieFijo { p: V3; q: Q4; rodilla: V3; punta: number }
/** Todo lo que define una pose. Los giros van en radianes: inclinar hacia adelante, girar hacia la izquierda, ladear. */
export class Postura {
  cadera = v3(0, 0.9); giro = v3(); espalda = v3(); cabeza = v3(); /** Cuánto se llena de aire el pecho. */ infla = 0; /** Cuánto gira sobre su propio largo, ya inclinado: al nadar, se hamaca de un hombro al otro. */ rola = 0;
  manos: [Mano, Mano] = [0, 1].map(() => manoNueva()) as [Mano, Mano];
  pies: [PieFijo, PieFijo] = [0, 1].map(() => ({ p: v3(), q: new THREE.Quaternion(), rodilla: v3(0, 0, 1), punta: 0 })) as [PieFijo, PieFijo];
  /** Todos sus números en fila, para poder mezclar una pose con otra. */
  lista(l: number[] = []): number[] {
    l.length = 0; for (const v of [this.cadera, this.giro, this.espalda, this.cabeza]) l.push(v.x, v.y, v.z); l.push(this.infla, this.rola);
    for (const m of this.manos) l.push(m.p.x, m.p.y, m.p.z, m.codo.x, m.codo.y, m.codo.z, m.cierra, m.q.x, m.q.y, m.q.z, m.q.w); for (const m of this.pies) l.push(m.p.x, m.p.y, m.p.z, m.rodilla.x, m.rodilla.y, m.rodilla.z, m.punta, m.q.x, m.q.y, m.q.z, m.q.w); return l;
  }
  deLista(l: number[]): this {
    let i = 0; for (const v of [this.cadera, this.giro, this.espalda, this.cabeza]) { v.fromArray(l, i); i += 3; } this.infla = l[i++]; this.rola = l[i++];
    for (const m of this.manos) { m.p.fromArray(l, i); m.codo.fromArray(l, i + 3); m.cierra = l[i + 6]; m.q.fromArray(l, i + 7).normalize(); i += 11; } for (const m of this.pies) { m.p.fromArray(l, i); m.rodilla.fromArray(l, i + 3); m.punta = l[i + 6]; m.q.fromArray(l, i + 7).normalize(); i += 11; } return this;
  }
}
/** Dónde empiezan los pies en la fila, y dónde cada giro de cuatro números: dos giros opuestos en signo son el mismo, y al mezclarlos hay que elegir el más cercano. */
const PRIMERO = 14, PIES = [PRIMERO + 22, PRIMERO + 33], GIROS = [0, 1, 2, 3].map((i) => PRIMERO + i * 11 + 7);
const acercar = (l: number[], a: number[]) => { for (const i of GIROS) if (l[i] * a[i] + l[i + 1] * a[i + 1] + l[i + 2] * a[i + 2] + l[i + 3] * a[i + 3] < 0) for (let k = 0; k < 4; k++) l[i + k] *= -1; };
/** Pasa una pose hacia otra: con "k" en 0 queda igual y en 1 es la otra. */
export function mezclar(p: Postura, a: Postura, k: number): Postura { if (k <= 0) return p; const l = p.lista(), m = a.lista(); if (k < 1) { acercar(m, l); for (let i = 0; i < l.length; i++) m[i] = l[i] + (m[i] - l[i]) * k; } return p.deLista(m); }
/** Lo mismo con una sola mano. */
export function mezclarMano(m: Mano, a: Mano, k: number): Mano { m.p.lerp(a.p, k); m.codo.lerp(a.codo, k); m.cierra += (a.cierra - m.cierra) * k; m.q.slerp(a.q, k); return m; }
export const manoNueva = (): Mano => ({ p: v3(), q: new THREE.Quaternion(), codo: v3(0, 0, -1), cierra: 0.25 });
/** Dónde y para dónde está el cuerpo: lo que hace falta para pasar una pose de un cuadro al siguiente aunque se haya movido. */
interface Donde { o: V3; giro: Q4; inv: Q4; adentro(v: V3): V3 }
interface Visto { l: number[]; o: V3; q: Q4; dt: number }
const PUNTOS = [0, PRIMERO, PRIMERO + 11, ...PIES], VE = v3(), GI = new THREE.Quaternion(), GI2 = new THREE.Quaternion();
/** Lo más rápido que sigue de largo una parte del cuerpo al cambiar de movimiento, en metros por segundo. */ const INERCIA = 5;
/**
 * Pasa de un movimiento a otro sin saltos: en el momento del cambio se guarda cuánto difería lo que se veía de lo nuevo, y esa diferencia se va apagando.
 * También guarda la velocidad que traía cada parte: nada se frena ni arranca de golpe. Todo se compara en el mundo, no en el cuerpo, que en ese instante puede cambiar de lugar.
 * Así el movimiento nuevo corre a su velocidad de siempre desde el primer cuadro, y nunca hace falta esperar.
 */
export class Enlace {
  private uno: Visto | null = null; private dos: Visto | null = null; private resto: number[] | null = null; private vel: number[] | null = null; private falta = false; /** Los pies van al aire: si no, los que están apoyados no siguen de largo. */ private suelta = false; private clava = false; /** Cuál pie se corre primero, y si se corren los dos. */ private turno: { primero: number; dos: boolean } | null = null; /** Dónde estaban los pies, en el mundo. */ private quedan: V3[] | null = null; private t = 0; private dura = 0.3; private clave = '';
  /** Una pose de un cuadro anterior, vista desde donde está el cuerpo ahora. */
  private traer(v: Visto, en?: Donde): number[] { const l = [...v.l]; if (!en) return l; for (const i of PUNTOS) { en.adentro(VE.fromArray(l, i).applyQuaternion(v.q).add(v.o)); VE.toArray(l, i); } GI2.copy(en.inv).multiply(v.q); for (const i of GIROS) GI.fromArray(l, i).premultiply(GI2).toArray(l, i); return l; }
  /** Dónde estaría todo ahora si nada hubiera cambiado. */
  private sigue(dt: number, en?: Donde): number[] { const a = this.traer(this.uno!, en); if (!this.dos || !(this.uno!.dt > 0)) return a; const b = this.traer(this.dos, en), k = Math.min(1.5, dt / this.uno!.dt); acercar(b, a); return a.map((x, i) => x + (x - b[i]) * k); }
  private crudo: number[] | null = null;
  /** Si entre dos cuadros seguidos la cadera, el tronco o una mano se corrió más de lo que puede moverse un cuerpo. */
  private brusca(l: number[], a: number[], dt: number, trepa: boolean) { const d = (i: number) => Math.hypot(l[i] - a[i], l[i + 1] - a[i + 1], l[i + 2] - a[i + 2]); return d(0) > 0.03 + 3 * dt || d(3) + d(6) > 0.12 + 7 * dt || Math.max(d(PRIMERO), d(PRIMERO + 11)) > (trepa ? 0.04 + 4 * dt : 0.08 + 14 * dt); }
  /** "clave" cambia cuando cambia lo que está haciendo. "clava": al tocar el suelo, los pies no siguen de largo. */
  pasar(p: Postura, clave: string, dt: number, dura = 0.32, en?: Donde, clava = false): Postura {
    const l = p.lista(); if (this.uno) acercar(l, this.uno.l);
    // Lo que les falta a los pies es una distancia en el suelo: si el cuerpo gira, no gira con él.
    if (this.resto && en && this.uno && !this.suelta) { GI2.copy(en.inv).multiply(this.uno.q); for (const b of PIES) VE.fromArray(this.resto, b).applyQuaternion(GI2).toArray(this.resto, b); }
    // Si haciendo lo mismo la pose pega un salto, porque encontró otra manera de llegar, también se pasa de a poco.
    const salto = clave !== '' && !!this.crudo && this.brusca(l, this.crudo, dt, clave.startsWith('trepa')); this.crudo = [...l];
    if (this.uno && (clave !== this.clave || salto)) { const v = this.sigue(dt, en); acercar(v, l); this.resto = l.map((x, i) => v[i] - x); this.vel = null; this.falta = !clava; this.clava = clava; this.suelta = clave === 'vuela'; this.t = 0; this.dura = dura; this.turno = null; this.quedan = en ? PIES.map((b) => new THREE.Vector3().fromArray(v, b).applyQuaternion(en.giro).add(en.o)) : null; if (clava) { this.vel = this.resto.map(() => 0); } }
    else if (this.falta && this.resto && dt > 0) { this.falta = false; const v = this.sigue(dt, en), r = this.resto; acercar(v, l); this.vel = l.map((x, i) => Math.max(-INERCIA, Math.min(INERCIA, (v[i] - x - r[i]) / dt))); if (!this.suelta) for (const b of PIES) for (let i = 0; i < 3; i++) this.vel[b + i] = 0; this.t = 0; }
    this.clave = clave;
    if (this.resto) { if (this.vel) this.t += dt; const u = Math.min(1, this.t / this.dura), k = (1 - u) ** 3, r = this.resto, v = this.vel; for (let i = 0; i < l.length; i++) l[i] += (r[i] * (1 + 3 * u) + (v ? v[i] * this.t : 0)) * k; if (this.clava) for (const b of PIES) { /* tocó el suelo: ahí se queda */ const w = 1 - Math.min(1, this.t / 0.08); for (let i = b; i < b + 3; i++) l[i] += r[i] * (w * w - (1 + 3 * u) * k); } else if (this.suelta) { /* despega: los dos a la vez */ } else {
        // Los pies que se corren lo hacen de a uno, levantándose: primero el que ya venía en el aire o el que quedó más lejos.
        if (!this.turno) { const lejos = PIES.map((b) => Math.hypot(r[b], r[b + 2]) + 4 * Math.max(0, r[b + 1])); this.turno = { primero: lejos[0] >= lejos[1] ? 0 : 1, dos: Math.min(...lejos) > 0.03 }; } const { primero, dos } = this.turno;
        PIES.forEach((b, n) => { const q = dos ? Math.min(1, Math.max(0, (u - (n === primero ? 0 : 0.45)) / 0.55)) : u, m = Math.min(1, Math.max(0, (q - 0.05) / 0.9)), w = (1 - m) ** 2 * (1 + 2 * m); /* primero se levanta, después avanza, y baja derecho */ if (!m && dos && en && this.quedan) { /* mientras espera su turno queda clavado donde estaba, aunque el cuerpo se siga acomodando */ const v = en.adentro(VE.copy(this.quedan[n])), c = (1 + 3 * u) * k; for (let i = 0; i < 3; i++) { const falta = v.getComponent(i) - (l[b + i] - r[b + i] * c); l[b + i] += (falta - r[b + i]) * c; r[b + i] = falta; } } for (let i = b; i < b + 3; i++) l[i] += r[i] * ((i === b + 1 && r[i] < 0 ? Math.max(0, 1 - this.t / 0.12) ** 2 : w) - (1 + 3 * u) * k); /* si quedó más abajo que el suelo, sube ya, sin esperar su turno */ const d = Math.hypot(r[b], r[b + 2]); if (d > 0.03) l[b + 1] += Math.min(0.12, 0.035 + d * 0.5) * Math.sin(Math.PI * q) ** 0.5; });
      } if (u >= 1) this.resto = null; }
    p.deLista(l); this.dos = this.uno; this.uno = { l: p.lista(), o: en ? en.o.clone() : v3(), q: en ? en.giro.clone() : new THREE.Quaternion(), dt }; return p;
  }
  /** La pose se corrigió después de mezclarla: el cuadro que viene sigue desde ahí. */
  corregida(p: Postura) { if (this.uno) this.uno.l = p.lista(); }
  cortar() { this.uno = this.dos = this.resto = this.vel = this.crudo = null; this.falta = false; }
}

/** El orden en que están los huesos en las mallas. */
export const HUESOS = ['pelvis', 'abdomen', 'pecho', 'cuello', 'cabeza', ...['I', 'D'].flatMap((l) => ['clavicula', 'hombro', 'brazo', 'codo', 'antebrazo', 'muneca', 'mano', 'dedos', 'falanges', 'pulgar', 'pulgar2', 'ingle', 'muslo', 'rodilla', 'canilla', 'pie', 'punta'].map((h) => h + l))];
const E = new THREE.Euler(0, 0, 0, 'YXZ'), giroDe = (v: V3, k: number, q: Q4) => q.setFromEuler(E.set(v.x * k, v.y * k, v.z * k, 'YXZ')), BASE = new THREE.Matrix4(), DX = v3(), DZ = v3();
/** El giro que tiene su "arriba" en y y su "adelante" lo más cerca posible de z. */
export const deEjes = (y: V3, z: V3, q: Q4) => { DX.crossVectors(y, z).normalize(); return q.setFromRotationMatrix(BASE.makeBasis(DX, y, DZ.crossVectors(DX, y))); };
/** Hacia dónde sale la articulación del medio, respecto de la línea que une las otras dos. */
const polo = (a: V3, b: V3, c: V3) => { const d = c.clone().sub(a).normalize(), z = b.clone().sub(a); return z.addScaledVector(d, -z.dot(d)).normalize(); };
/** Cuánto gira un hueso sobre su propio largo. */
const torsion = (q: Q4) => { const t = 2 * Math.atan2(q.y, q.w); return t - Math.round(t / (2 * Math.PI)) * 2 * Math.PI; };
/** Una articulación: dónde está y cómo quedó girado el hueso que sale de ella. */
interface Nudo { p: V3; q: Q4 }

export class Esqueleto {
  readonly m: Medidas; readonly huesos: THREE.Skeleton; readonly nudos: Record<string, Nudo> = {}; private bones: Record<string, THREE.Bone> = {}; /** Cómo está cada hueso en la pose en que vienen las mallas. */ readonly restos: Record<string, Nudo> = {};
  /** Largos del brazo, el antebrazo y la mano hasta los nudillos. */ readonly brazo: number; readonly antebrazo: number; readonly palma: number;
  /** Hacia dónde salen los dos tramos de cada pulgar en la pose de las mallas, vistos desde la mano. */ private pulgares: [V3, V3][] = [[v3(), v3()], [v3(), v3()]];
  private tuerceReposo = [0, 0]; private brazoReposo = [v3(), v3()]; private bolaEnPie = v3();
  constructor(readonly sexo: Sexo) {
    const m = (this.m = MEDIDAS[sexo]), r = this.restos, q0 = () => new THREE.Quaternion(), en = (k: Punto, s = 1) => { const p = m.puntos[k]; return v3(p[0] * s, p[1], p[2]); };
    for (const k of ['pelvis', 'abdomen', 'pecho', 'cuello', 'cabeza'] as const) r[k] = { p: en(k), q: q0() };
    this.brazo = en('hombro').distanceTo(en('codo')); this.antebrazo = en('codo').distanceTo(en('muneca')); this.palma = en('muneca').distanceTo(en('nudillos'));
    LADOS.forEach((s, i) => {
      const l = LETRA[i], H = en('hombro', s), C = en('codo', s), W = en('muneca', s), N = en('nudillos', s), adel = polo(H, C, W).negate(), qb = deEjes(H.clone().sub(C).normalize(), adel, q0()), qa = deEjes(C.clone().sub(W).normalize(), adel, q0()), y = W.clone().sub(N).normalize(), z = en('indice', s).sub(en('menique', s)), qm = deEjes(y, z.addScaledVector(y, -z.dot(y)).normalize(), q0());
      const A = en('cadera', s), R = en('rodilla', s), T = en('tobillo', s), B = en('bola', s), rod = polo(A, R, T), qp = deEjes(EJE_Y, B.clone().sub(T).setY(0).normalize(), q0());
      Object.assign(r, { [`clavicula${l}`]: { p: en('clavicula', s), q: q0() }, [`hombro${l}`]: { p: H, q: q0() }, [`brazo${l}`]: { p: H, q: qb }, [`codo${l}`]: { p: C, q: q0() }, [`antebrazo${l}`]: { p: C, q: qa }, [`muneca${l}`]: { p: C, q: qa }, [`mano${l}`]: { p: W, q: qm }, [`dedos${l}`]: { p: N, q: qm }, [`falanges${l}`]: { p: en('falanges', s), q: qm }, [`pulgar${l}`]: { p: en('pulgar', s), q: qm }, [`pulgar2${l}`]: { p: en('pulgar2', s), q: qm },
        [`ingle${l}`]: { p: A, q: q0() }, [`muslo${l}`]: { p: A, q: deEjes(A.clone().sub(R).normalize(), rod, q0()) }, [`rodilla${l}`]: { p: R, q: q0() }, [`canilla${l}`]: { p: R, q: deEjes(R.clone().sub(T).normalize(), rod, q0()) }, [`pie${l}`]: { p: T, q: qp }, [`punta${l}`]: { p: B, q: qp } });
      { const inv = qm.clone().invert(), p1 = en('pulgar', s), p2 = en('pulgar2', s), p3 = en('pulgar3', s); this.pulgares[i][0].copy(p2).sub(p1).applyQuaternion(inv).normalize(); this.pulgares[i][1].copy(p3).sub(p2).applyQuaternion(inv).normalize(); }
      this.tuerceReposo[i] = torsion(qa.clone().invert().multiply(qm)); this.brazoReposo[i].copy(W).sub(H).normalize(); this.bolaEnPie.copy(B).sub(T).applyQuaternion(qp.clone().invert());
    });
    const uno = v3(1, 1, 1), inversas: THREE.Matrix4[] = [], lista = HUESOS.map((h) => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; this.bones[h] = b; this.nudos[h] = { p: r[h].p.clone(), q: r[h].q.clone() }; inversas.push(new THREE.Matrix4().compose(r[h].p, r[h].q, uno).invert()); return b; });
    this.huesos = new THREE.Skeleton(lista, inversas);
  }
  /** Largo del brazo del hombro a la muñeca. */
  get alcance(): number { return this.brazo + this.antebrazo; }
  /** De la muñeca al hueco de la mano, donde queda lo que agarra. */
  get hueco(): number { return this.palma * 0.8; }
  /** Altura de la cadera con las piernas estiradas. */
  get alto(): number { return this.m.pierna.alto; }
  /** Un punto de las medidas, de un lado o del otro. */
  punto(k: Punto, i: 0 | 1 = 1, a = v3()): V3 { const p = this.m.puntos[k]; return a.set(p[0] * LADOS[i], p[1], p[2]); }
  private hija(h: string, de: string, giro: V3 | null = null, k = 1) { const a = this.nudos[de], b = this.nudos[h], r = this.restos; b.p.subVectors(r[h].p, r[de].p).applyQuaternion(QD.copy(a.q).multiply(QC.copy(r[de].q).invert())).add(a.p); b.q.copy(QD).multiply(r[h].q); if (giro) b.q.multiply(giroDe(giro, k, Q)); return b; }
  /** De la cadera a la cabeza. Con esto ya se sabe dónde están los hombros y la boca. */
  tronco(p: Postura): this {
    const n = this.nudos.pelvis; n.p.copy(p.cadera); giroDe(p.giro, 1, n.q); if (p.rola) n.q.multiply(Q.setFromAxisAngle(EJE_Y, p.rola)); this.hija('abdomen', 'pelvis', p.espalda, 0.45); this.hija('pecho', 'abdomen', p.espalda, 0.55); this.hija('cuello', 'pecho', p.cabeza, 0.42); this.hija('cabeza', 'cuello', p.cabeza, 0.58); return this;
  }
  /** Dónde está un hombro con el tronco como quedó. */
  hombro(i: 0 | 1, a = v3()): V3 { return this.enPecho(this.punto('hombro', i, a)); }
  /** Pasa al lugar que corresponde un punto del pecho, de la cadera o de la cabeza, dado como está en la pose de las mallas. */
  enPecho(a: V3): V3 { return this.en('pecho', a); }
  enCabeza(a: V3): V3 { return this.en('cabeza', a); }
  en(h: string, a: V3): V3 { const r = this.restos[h], n = this.nudos[h]; return a.sub(r.p).applyQuaternion(QD.copy(n.q).multiply(QC.copy(r.q).invert())).add(n.p); }
  boca(a = v3()): V3 { const o = this.m.puntos.ojo; return this.enCabeza(a.set(0, o[1] - 0.062, o[2] + 0.035)); }
  /** Pone una mano con el brazo en esos ángulos respecto del pecho: cuánto va hacia adelante, cuánto se abre y cuánto dobla el codo. "gira" vuelca la palma hacia atrás. */
  colgar(p: Postura, i: 0 | 1, adelante: number, abre: number, codo: number, gira = 0, cruza = 0) {
    const s = LADOS[i], m = p.manos[i], H = this.hombro(i), q = this.nudos.pecho.q.clone().multiply(Q.setFromEuler(E.set(-adelante, 0, s * abre, 'YXZ'))); const c = v3(0, -this.brazo).applyQuaternion(q).add(H);
    m.codo.set(s * 0.25, 0, -1).applyQuaternion(q); q.multiply(Q.setFromEuler(E.set(-codo, 0, -s * cruza, 'YXZ'))); m.p.set(0, -this.antebrazo, 0).applyQuaternion(q).add(c); m.q.copy(q).multiply(Q.setFromAxisAngle(EJE_Y, s * gira)); return m;
  }
  /**
   * Lleva la mano a agarrar algo en un punto. "dedos": hacia dónde apuntan los dedos al llegar; "pulgar": hacia dónde mira el pulgar, que en un mango va a lo largo.
   * Lo que se agarra queda en el hueco de la mano y no en la muñeca.
   */
  agarrar(m: Mano, i: 0 | 1, punto: V3, dedos: V3, pulgar: V3, cierra = 1) {
    const y = dedos.clone().negate(), z = pulgar.clone().normalize(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-5) y.set(0, 1, 0).addScaledVector(z, -z.y); y.normalize(); deEjes(y, z, m.q); m.p.set(-LADOS[i] * HONDO, -this.hueco, 0).applyQuaternion(m.q).negate().add(punto); m.cierra = cierra; return m;
  }
  /** El hueco de la mano, donde está lo que agarra. */
  dentro(m: Mano, i: 0 | 1, a = v3()): V3 { return a.set(-LADOS[i] * HONDO, -this.hueco, 0).applyQuaternion(m.q).add(m.p); }
  /** Dónde queda la rodilla con ese pie. Hay que haber puesto antes el tronco. */
  rodilla(p: Postura, i: 0 | 1, a = v3()): V3 {
    const F = p.pies[i], P = this.m.pierna, H = this.en('pelvis', this.punto('cadera', i)), d = F.p.clone().sub(H), D = entre(d.length(), 0.12, (P.muslo + P.canilla) * 0.9995); d.normalize(); const z = F.rodilla.clone().addScaledVector(d, -F.rodilla.dot(d)).normalize(), w = (P.muslo ** 2 + D * D - P.canilla ** 2) / (2 * D);
    return a.copy(H).addScaledVector(d, w).addScaledVector(z, Math.sqrt(Math.max(0, P.muslo ** 2 - w * w)));
  }
  /** Las rodillas nunca cambian de lado en un instante: giran alrededor de la pierna a lo que da una cadera. "antes" guarda dónde estaban, desde la cadera, y hacia dónde apuntaban. */
  suavizarRodillas(p: Postura, antes: { d: V3; z: V3; v: V3 }[], dt: number) {
    this.tronco(p); { // al cruzar una pierna por delante de la otra, las rodillas se corren para no pasar una por adentro de la otra
      const k = [this.rodilla(p, 0), this.rodilla(p, 1)], D = k[1].clone().sub(k[0]), falta = 0.135 - D.length(); if (falta > 0) { D.x += 0.05; D.normalize(); p.pies.forEach((F, i) => { F.rodilla.copy(k[i]).addScaledVector(D, (i ? 1 : -1) * falta * 0.6).sub(this.en('pelvis', this.punto('cadera', i as 0 | 1))); }); }
    }
    p.pies.forEach((F, i) => {
      const H = this.en('pelvis', this.punto('cadera', i as 0 | 1)), d = F.p.clone().sub(H).normalize(), z = F.rodilla.clone().addScaledVector(d, -F.rodilla.dot(d)), a = antes[i]; if (z.lengthSq() < 1e-8) return; z.normalize();
      const gira = (de: V3, tope: number) => { /* de esa dirección hacia la que pide la pose, sin pasarse del tope */ const g = Math.atan2(de.clone().cross(z).dot(d), de.dot(z)); if (Math.abs(g) > tope) { z.copy(de).applyAxisAngle(d, Math.sign(g) * tope); F.rodilla.copy(z); } }, plano = (v: V3) => { v.addScaledVector(d, -v.dot(d)); return v.length() < 0.12 ? v.copy(a.z).addScaledVector(d, -a.z.dot(d)).normalize() : v.normalize(); };
      if (a && dt > 0 && dt < 0.2) { gira(plano(a.d.clone()), 11 * dt); /* cuánto puede girar */ const R = this.rodilla(p, i as 0 | 1).sub(H).cross(d).length(); if (R > 0.12) gira(plano(a.d.clone().addScaledVector(a.v, dt)), (5 * Math.max(dt, 1 / 60)) / R); /* y cuánto puede cambiar ese giro de golpe */ }
      const k = this.rodilla(p, i as 0 | 1).sub(H); antes[i] = { z, v: a && dt > 0 && dt < 0.2 ? k.clone().sub(a.d).divideScalar(dt) : v3(), d: k };
    });
  }
  /** Da vuelta la cara hacia un punto, sin pasarse de lo que da el cuello. */
  mirarA(p: Postura, punto: V3, k = 1) {
    this.tronco(p); const d = punto.clone().sub(this.en('cabeza', this.punto('ojo').setX(0))).applyQuaternion(Q.copy(this.nudos.pecho.q).invert()).normalize(), x = entre(Math.asin(-entre(d.y, -1, 1)) - 0.06, -0.8, 0.85), y = entre(Math.atan2(d.x, Math.max(0.05, d.z)), -1.1, 1.1);
    p.cabeza.x += (x - p.cabeza.x) * k; p.cabeza.y += (y - p.cabeza.y) * k; p.cabeza.z *= 1 - k; this.tronco(p);
  }
  /** Calcula todos los huesos. Si algo queda más lejos de lo que da el brazo o la pierna, llega hasta donde da. */
  resolver(p: Postura) {
    this.tronco(p); const N = this.nudos, P = this.m.pierna, B = this.brazo, A = this.antebrazo, y = v3(), z = v3(), d = v3(), H = v3();
    LADOS.forEach((s, i) => {
      const l = LETRA[i], M = p.manos[i], pecho = N.pecho, cl = this.hija(`clavicula${l}`, 'pecho');
      // La clavícula acompaña al brazo: sube y se adelanta con él, más cuanto más alto va.
      this.hombro(i as 0 | 1, H); d.subVectors(M.p, H).applyQuaternion(Q.copy(pecho.q).invert()).normalize(); QA.setFromUnitVectors(this.brazoReposo[i], d); cl.q.multiply(Q.identity().slerp(QA, 0.13 + 0.14 * entre(d.y + 0.3, 0, 1)));
      const br = this.hija(`brazo${l}`, `clavicula${l}`), an = N[`antebrazo${l}`], co = N[`codo${l}`], ma = N[`mano${l}`], ho = N[`hombro${l}`]; d.subVectors(M.p, br.p); const L = entre(d.length(), 0.1, (B + A) * 0.998); d.normalize(); z.copy(M.codo).addScaledVector(d, -M.codo.dot(d)); if (z.lengthSq() < 1e-6) z.set(0, -1, -0.3).addScaledVector(d, d.y + 0.3 * d.z); z.normalize();
      const u = (B * B + L * L - A * A) / (2 * L), h = Math.sqrt(Math.max(0, B * B - u * u)); an.p.copy(br.p).addScaledVector(d, u).addScaledVector(z, h); ma.p.copy(br.p).addScaledVector(d, L); const adel = z.clone().negate();
      deEjes(y.subVectors(br.p, an.p).normalize(), adel, br.q); deEjes(y.subVectors(an.p, ma.p).normalize(), adel, an.q); co.p.copy(an.p); co.q.copy(this.relativo(`brazo${l}`, QA)).slerp(this.relativo(`antebrazo${l}`, QB), 0.5); ho.p.copy(br.p); ho.q.copy(this.relativo(`clavicula${l}`, QB)).slerp(QA, 0.5);
      // La muñeca no gira sola: se tuerce de a poco a lo largo del antebrazo.
      ma.q.copy(M.q); let tw = torsion(Q.copy(an.q).invert().multiply(ma.q)) - this.tuerceReposo[i]; tw -= Math.round(tw / (2 * Math.PI)) * 2 * Math.PI; const mu = N[`muneca${l}`]; mu.p.copy(an.p); mu.q.copy(an.q).multiply(Q.setFromAxisAngle(EJE_Y, tw * 0.72)); an.q.multiply(Q.setFromAxisAngle(EJE_Y, tw * 0.22));
      const c = -s * M.cierra; this.hija(`dedos${l}`, `mano${l}`).q.multiply(Q.setFromAxisAngle(EJE_Z, c * 1.3)); this.hija(`falanges${l}`, `dedos${l}`).q.multiply(Q.setFromAxisAngle(EJE_Z, c * 1.7));
      // El pulgar, floja la mano, va junto al índice; con el puño cerrado se cruza por delante de los dedos.
      const pu = entre((M.cierra - 0.3) / 0.6, 0, 1), dp = this.pulgares[i]; this.hija(`pulgar${l}`, `mano${l}`).q.multiply(QA.setFromUnitVectors(dp[0], d.set(-s * (0.3 + 0.42 * pu), -0.86 + 0.24 * pu, 0.42 - 0.2 * pu).normalize())); this.hija(`pulgar2${l}`, `pulgar${l}`).q.copy(ma.q).multiply(QA.setFromUnitVectors(dp[1], d.set(-s * (0.34 + 0.3 * pu), -0.92 + 0.62 * pu, 0.12 - 0.9 * pu).normalize()));

      const F = p.pies[i], mus = this.hija(`muslo${l}`, 'pelvis'), ca = N[`canilla${l}`], pi = N[`pie${l}`]; d.subVectors(F.p, mus.p); const D = entre(d.length(), 0.12, (P.muslo + P.canilla) * 0.9995); d.normalize(); z.copy(F.rodilla).addScaledVector(d, -F.rodilla.dot(d)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(d, -d.z); z.normalize();
      const w = (P.muslo ** 2 + D * D - P.canilla ** 2) / (2 * D); ca.p.copy(mus.p).addScaledVector(d, w).addScaledVector(z, Math.sqrt(Math.max(0, P.muslo ** 2 - w * w))); pi.p.copy(mus.p).addScaledVector(d, D);
      deEjes(y.subVectors(mus.p, ca.p).normalize(), z, mus.q); deEjes(y.subVectors(ca.p, pi.p).normalize(), z, ca.q); const ro = N[`rodilla${l}`], ing = N[`ingle${l}`]; ro.p.copy(ca.p); ing.p.copy(mus.p); this.relativo(`muslo${l}`, QA); ing.q.copy(N.pelvis.q).slerp(QA, 0.5); ro.q.copy(QA).slerp(this.relativo(`canilla${l}`, QB), 0.5);
      pi.q.copy(F.q); const pt = N[`punta${l}`]; pt.p.copy(this.bolaEnPie).applyQuaternion(pi.q).add(pi.p); pt.q.copy(pi.q).multiply(Q.setFromAxisAngle(EJE_X, -F.punta));
    });
    const uno = v3(1, 1, 1), hondo = v3(1 + 0.4 * p.infla, 1 + 0.25 * p.infla, 1 + p.infla); for (const h of HUESOS) this.bones[h].matrixWorld.compose(N[h].p, N[h].q, h === 'pecho' ? hondo : uno);
  }
  /** Cuánto giró un hueso desde la pose en que vienen las mallas. */
  private relativo(h: string, a: Q4): Q4 { return a.copy(this.nudos[h].q).multiply(QC.copy(this.restos[h].q).invert()); }
}
/** A qué distancia de la palma queda el centro de lo que se agarra. */
const HONDO = 0.026;
const Q = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), QD = new THREE.Quaternion();
