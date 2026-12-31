import * as THREE from 'three';
import { type Accion, type Asiento, avance, type Juego, type Persona, type Sexo } from '../sim/juego';
import { material, MATERIALES, receta, sirven, tipoBolsa } from '../sim/cosas';
import { casillas, cualUsa, montonDe } from '../sim/inventario';
import { type Herida, seNota, type SeNota } from '../sim/cuerpo';
import { hastaElBorde } from '../sim/bordes';
import type { Cosa, Piedra } from '../sim/mundo';
import type { Arriba } from '../sim/relieve';
import { type Piel, solEn } from '../sim/piel';
import { VIDA } from '../sim/cosas';
import juego from '../datos/juego.json';
import mundo from '../datos/mundo.json';
import controles from '../datos/controles.json';
import { TICKS } from '../sim/reloj';
import { U } from './ambiente';
import { Enlace, Esqueleto, LADOS, MEDIDAS, Postura } from './cuerpo';
import { desplomar } from './caida';
import { Ademanes, sentar } from './descanso';
import type { EnAgua } from './estela';
import { Inercia } from './inercia';
import { DE_RODILLAS, caminoBolsa, type EnMano, ESCALA_HACHA, type Gesto, GOLPE, librarManos, type Pieza, sacarBolsa, sostener, trabajar, viajeBolsa } from './gestos';
import { aMedioHacer, type Forma, formaDe, HACHA, MEDIAS } from './piezas';
import { Pasos, type Pie, type Terreno } from './pasos';
import { muneco } from './muneco';
import { ponerHeridas } from './heridas';
import { type Aire, conPeinado, materialPelo, type Pelo, PeloCorto, PeloLargo } from './pelo';
import { ESTADO, materialPiel, materialTela, SOL } from './piel';
import { acostar, andar, enCuclillas, type Animo, Lugar, nadar, type Nado, suave } from './posturas';
import type { Pisada } from './huellas';
import type { Escurre } from './escurre';
import type { Gotita } from './descanso';
import type { Recursos } from './recursos';
import { agazapar } from './agachado';
import { agachar, trepar, volar } from './saltos';
import { materialPiezas } from './telas';

/** Color de quien queda detrás de un árbol: clara de costumbre y oscura sobre la nieve. */
const CLARA = new THREE.Color('#fff0b8'), OSCURA = new THREE.Color('#6b2a12');
const va = (de: number, a: number, dt: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto));
/** Segundos en sacarse la mochila y abrirla, en ponérsela, y en ponérsela apurado. */ const ABRIR = controles.mochila;
/** Los dos lugares de los que cuelga algo: "bolsa", del hombro; "mochila", de la espalda. Qué bolsa va ahí lo dice `bolsas.json`. */
type Colgado = 'bolsa' | 'mochila'; const COLGADOS = ['bolsa', 'mochila'] as const, donde = (clave: string): Colgado | null => { const l = tipoBolsa(clave).lugar; return l === 'espalda' ? 'mochila' : l === 'hombro' ? 'bolsa' : null; };
/** Lo que se nota de lo que lleva: qué tan llena está cada una, de 0 a 1, y lo que va atado por afuera. */ export interface Cargado { llena: Record<Colgado, number>; ata: string[] }
/** Uno de los dos cuerpos: sus mallas, sus huesos, su pelo y sus pies. */
class Figura {
  readonly grupo = new THREE.Group(); readonly silueta = new THREE.Group(); /** Lo mismo, para dibujar su sombra. */ readonly bulto = new THREE.Group();
  readonly K: Esqueleto; readonly en = new Lugar(); readonly postura = new Postura(); readonly enlace = new Enlace(); readonly pasos: Pasos; readonly pelo: Pelo; private estadoPelo = new THREE.Vector2(); readonly peinados: THREE.Mesh[] = [];
  /** Dónde pisa cada pie en el mundo: el medio de la planta. Los otros dos son de trabajo. */ readonly pisa = [0, 1, 2, 3].map(() => new THREE.Vector3());
  constructor(readonly sexo: Sexo, suelo: Terreno, r: Recursos, tapado: THREE.MeshBasicMaterial, oscuro: THREE.MeshBasicMaterial) {
    this.K = new Esqueleto(sexo); this.pasos = new Pasos(suelo, MEDIDAS[sexo].pierna);
    const M0 = muneco(sexo); this.vestir(M0.piel, materialPiel(sexo), tapado, oscuro); this.vestir(M0.ropa, materialTela(r), tapado, oscuro); for (const k of COLGADOS) this.puestas[k] = { mallas: [...this.vestir(M0.correas[k], materialTela(r), tapado, oscuro), ...([[this.grupo, materialPiezas(r), 2], [this.silueta, tapado, 1], [this.bulto, oscuro, 0]] as [THREE.Group, THREE.Material, number][]).map(([a, m, orden]) => { const x = new THREE.Mesh(formaDe(k).forma, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = orden; x.receiveShadow = orden === 2; a.add(x); return x; })], ...M0.cuelga[k] }; this.vestir(M0.gorro, materialPelo(null, 'firme', this.estadoPelo), tapado, oscuro);
    this.pelo = sexo === 'mujer' ? new PeloLargo(M0, this.K) : new PeloCorto(M0); const mat = materialPelo(this.pelo.peinado, sexo, this.estadoPelo);
    const forma = (m: THREE.MeshBasicMaterial) => { const c = m.clone(), antes = m.onBeforeCompile; c.color = m.color; conPeinado(c, this.pelo.peinado, `${m.name}${sexo}`, (s) => antes.call(m, s, null as unknown as THREE.WebGLRenderer)); return c; };
    for (const [g, m, orden] of [[this.grupo, mat, 2], [this.silueta, forma(tapado), 1], [this.bulto, forma(oscuro), 0]] as [THREE.Group, THREE.Material, number][]) { const x = new THREE.Mesh(this.pelo.geo, m); x.frustumCulled = false; x.matrixAutoUpdate = !this.pelo.pegado; x.renderOrder = orden; x.receiveShadow = orden === 2; g.add(x); this.peinados.push(x); }
  }
  /** Suma una malla que se mueve con los huesos: la piel, o cualquier prenda. */
  private vestir(g: THREE.BufferGeometry, piel: THREE.Material, tapado: THREE.Material, oscuro: THREE.Material): THREE.Mesh[] {
    const l: THREE.Mesh[] = [];
    for (const [a, m, orden] of [[this.grupo, piel, 2], [this.silueta, tapado, 1], [this.bulto, oscuro, 0]] as [THREE.Group, THREE.Material, number][]) { const x = new THREE.SkinnedMesh(g, m); x.bindMode = THREE.DetachedBindMode; x.bind(this.K.huesos, new THREE.Matrix4()); x.frustumCulled = false; x.renderOrder = orden; x.receiveShadow = orden === 2; a.add(x); l.push(x); } return l;
  }
  /** Lo que lleva colgado: sus correas, que se mueven con el cuerpo, y la bolsa, que cuelga. */ private puestas = {} as Record<Colgado, { mallas: THREE.Mesh[]; p: THREE.Vector3; gira: number }>; private vaiven = { x: 0, z: 0, vx: 0, vz: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), listo: false }; private rebote = { x: 0, y: 0, vx: 0, vy: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), listo: false };
  /** Qué tiene puesto, y cómo de lleno. */
  lleva(l: string[], c?: Cargado) {
    for (const k of COLGADOS) { const clave = l.find((q) => donde(q) === k), x = this.puestas[k]; for (const m of x.mallas) m.visible = !!clave; this.llena[k] = c ? c.llena[k] : 0.5; if (!clave) continue; const F = formaDe(clave), g = this.viaje?.de === k && this.viaje.w > 0.97 && F.abierta ? F.abierta : F.forma; for (const m of x.mallas.slice(3)) m.geometry = g; }
    const ata = c && this.tiene('mochila') ? c.ata : []; for (let i = 0; i < Math.max(ata.length, this.atadas.length); i++) { const l = (this.atadas[i] ??= this.puestas.mochila.mallas.slice(3).map((m) => { const x = new THREE.Mesh(m.geometry, m.material); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = m.renderOrder; x.receiveShadow = m.receiveShadow; m.parent!.add(x); return x; })), q = ata[i]; for (const m of l) { m.visible = !!q; if (q) m.geometry = formaDe(q).carga; } }
  }
  tiene(k: Colgado): boolean { return this.puestas[k].mallas[3].visible; } private llena: Record<Colgado, number> = { bolsa: 0.5, mochila: 0.5 }; private atadas: THREE.Mesh[][] = [];
  /** Se la está sacando para abrirla: cuál, y cuánto del camino hizo (ver `sacarBolsa`). */ viaje: { de: Colgado; w: number } | null = null;
  /** Dónde queda puesta, parado, y cuánto mide de alto. */ colgada(k: Colgado): { p: THREE.Vector3; alto: number } { const g = this.puestas[k].mallas[3].geometry; if (!g.boundingBox) g.computeBoundingBox(); return { p: this.puestas[k].p, alto: g.boundingBox!.max.y }; }
  /** Pone lo colgado en su lugar. "tumba": acostado, lo deja al lado, en el suelo. "piso": la altura del suelo en ese punto, desde el cuerpo. */
  private colgar(dt: number, tumba: number, piso: (x: number, z: number) => number) {
    const { nudos: N, restos: R } = this.K, p = new THREE.Vector3(), q = new THREE.Quaternion(), al = new THREE.Vector3(), poner = (k: Colgado) => { if (tumba > 0) { const w = suave(tumba), c = N.pecho.p, x = c.x + (k === 'bolsa' ? 0.5 : 0.62), z = c.z + (k === 'bolsa' ? -0.32 : 0.08); al.set(x, piso(x, z) + 0.01, z); p.lerp(al, w); p.y += Math.sin(w * Math.PI) * 0.22; q.slerp(Q2.setFromAxisAngle(ARRIBA, k === 'bolsa' ? 0.7 : -0.4), w); }
      const v = this.viaje?.de === k ? this.viaje.w : 0; if (v > 0) { const g = caminoBolsa(v, V.copy(p), piso(0, 0.5) + 0.015, al); p.copy(al); q.slerp(Q2.setFromAxisAngle(ARRIBA, g), suave(Math.min(1, v * 4))); }
      // Llena abulta más para afuera; contra el cuerpo queda siempre igual. Lo atado va parado a los costados, y lo tercero, atrás.
      M.compose(p, q, UNO); if (k === 'mochila') this.atadas.forEach((l) => l.forEach((m) => { if (m.visible) m.matrix.copy(M); })); const caja = this.puestas[k].mallas[3].geometry.boundingBox ?? (this.puestas[k].mallas[3].geometry.computeBoundingBox(), this.puestas[k].mallas[3].geometry.boundingBox!), gordo = 0.84 + 0.24 * this.llena[k]; M2.makeTranslation(0, 0, caja.min.z * (1 - gordo)).scale(V.set(1, 1, gordo)); M.multiply(M2);
      this.puestas[k].mallas.forEach((m, i) => { if (i > 2) { m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; } else m.visible = m.visible && tumba < 0.25 && v < 0.12; });
      if (k === 'mochila') this.atadas.forEach((l, n) => { if (!l[0].visible) return; const b = l[0].geometry.boundingBox ?? (l[0].geometry.computeBoundingBox(), l[0].geometry.boundingBox!), t = b.getSize(V), largo = Math.max(t.x, t.y, t.z), hacha = l[0].geometry === HACHA, e = hacha ? ESCALA_HACHA : 1, parada = M2.makeRotationZ(largo === t.x ? Math.PI / 2 : 0).scale(ESCALA.setScalar(e)), alto = Math.max(caja.max.y * 0.42, (largo * e) / 2 - 0.16) + (v > 0 ? 0.17 * suave(v) : 0), quien = l[0].matrix; if (n < 2) quien.multiply(M.makeRotationZ(n ? -0.07 : 0.07).setPosition((n ? 1 : -1) * (caja.max.x + 0.02), alto, 0.015)); else quien.multiply(M.makeRotationZ(0.5).setPosition(0, caja.max.y * 0.55, caja.max.z * gordo + 0.03)); quien.multiply(parada); for (const m of l) { m.matrix.copy(quien); m.matrixWorldNeedsUpdate = true; } }); };
    if (this.tiene('mochila')) { const n = N.pecho, r = R.pecho; q.copy(n.q).multiply(Q2.copy(r.q).invert()); p.copy(this.puestas.mochila.p).sub(r.p).applyQuaternion(q).add(n.p); q.multiply(Q2.setFromAxisAngle(ARRIBA, Math.PI));
      // Acompaña al cuerpo con un poco de atraso: sube y baja, y al frenar o doblar se inclina. Llena, más.
      const S = this.rebote, w = this.en.afuera(al.copy(n.p)), v = V.copy(w).sub(S.p); if (!S.listo || dt <= 0 || v.length() > 2) { S.listo = true; S.x = S.y = S.vx = S.vy = 0; S.v.set(0, 0, 0); } else { v.divideScalar(dt); const lim = (a: number) => THREE.MathUtils.clamp(a, -16, 16), m = this.en.mira, lado = lim(((v.x - S.v.x) * Math.cos(m) - (v.z - S.v.z) * Math.sin(m)) / dt), alto = lim((v.y - S.v.y) / dt), pesa = 0.35 + 0.65 * this.llena.mochila; for (let h = Math.min(dt, 0.1); h > 0; h -= 0.01) { const d = Math.min(h, 0.01); S.vx += (-130 * S.x - 13 * S.vx + 0.5 * pesa * lado) * d; S.vy += (-190 * S.y - 16 * S.vy - 0.16 * pesa * alto) * d; S.x = THREE.MathUtils.clamp(S.x + S.vx * d, -0.05, 0.05); S.y = THREE.MathUtils.clamp(S.y + S.vy * d, -0.014, 0.014); } S.v.copy(v); } S.p.copy(w);
      if (!tumba) { al.set(0, 0.4, 0).applyQuaternion(q); p.add(al); q.multiply(Q2.setFromAxisAngle(V.set(0, 0, 1), S.x)); p.sub(al.set(0, 0.4 - S.y, 0).applyQuaternion(q)); } poner('mochila'); }
    if (this.tiene('bolsa')) {
      // Cuelga de la correa: queda derecha aunque se incline el cuerpo, y se hamaca con el paso sin meterse en la pierna.
      const n = N.pelvis, r = R.pelvis, B = this.puestas.bolsa, S = this.vaiven, h = 0.265; q.copy(n.q).multiply(Q2.copy(r.q).invert()); p.copy(B.p).setY(B.p.y + h).sub(r.p).applyQuaternion(q).add(n.p); const gira = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)) + B.gira, w = this.en.afuera(al.copy(p)), v = V.copy(w).sub(S.p); if (!S.listo || dt <= 0 || v.length() > 2) { S.listo = true; Object.assign(S, { x: 0, z: 0, vx: 0, vz: 0 }); S.v.set(0, 0, 0); } else { v.divideScalar(dt); const ax = (v.x - S.v.x) / dt, az = (v.z - S.v.z) / dt, lim = (a: number) => THREE.MathUtils.clamp(a, -14, 14); for (let k = Math.min(dt, 0.1); k > 0; k -= 0.01) { const d = Math.min(k, 0.01); S.vx += (-38 * S.x - 6 * S.vx - 1.6 * lim(ax)) * d; S.vz += (-38 * S.z - 6 * S.vz - 1.6 * lim(az)) * d; S.x = THREE.MathUtils.clamp(S.x + S.vx * d, -0.3, 0.3); S.z = THREE.MathUtils.clamp(S.z + S.vz * d, -0.3, 0.3); } S.v.copy(v); } S.p.copy(w);
      const o = V2.set(S.x, 0, S.z).applyQuaternion(this.en.inv), sale = o.x * Math.sin(gira) + o.z * Math.cos(gira), mete = Math.min(0, sale + 0.02); o.x -= Math.sin(gira) * mete; o.z -= Math.cos(gira) * mete; q.setFromUnitVectors(ARRIBA, al.set(-o.x, 1, -o.z).normalize()).multiply(Q2.setFromAxisAngle(ARRIBA, gira)); const baja = piso(p.x, p.z) + 0.015 - (p.y - h); if (baja > 0) p.y += baja; p.add(al.set(0, -h, 0).applyQuaternion(q)); poner('bolsa');
    }
  }
  /** Cuánto corre cada mano para no meterse en la bolsa. */ private corre = [new THREE.Vector3(), new THREE.Vector3()];
  /** Con la bolsa al costado, el brazo de ese lado pasa por afuera, como cuando uno la lleva de verdad. Avisa si movió algo. */
  private apartar(dt: number, tumba: number): boolean {
    let movio = false; const x = this.puestas.bolsa.mallas[3], hay = x.visible && tumba < 0.02 && this.viaje?.de !== 'bolsa', inv = M2.copy(x.matrix).invert(), c = x.geometry.boundingBox ?? (x.geometry.computeBoundingBox(), x.geometry.boundingBox!), a = c.max.x + 0.035, b = c.max.z + 0.035;
    this.postura.manos.forEach((h, i) => {
      let empuja = 0; if (hay) for (const d of [0.02, -0.07, -0.16]) { V.set(0, d, 0).applyQuaternion(h.q).add(h.p).applyMatrix4(inv); const u = V.x / a; if (Math.abs(u) >= 1) continue; const alto = suave(THREE.MathUtils.clamp((c.max.y + 0.05 - V.y) / 0.05, 0, 1)) * suave(THREE.MathUtils.clamp((V.y + 0.05) / 0.05, 0, 1)), cerca = suave(THREE.MathUtils.clamp((V.z + b + 0.24) / 0.16, 0, 1)); empuja = Math.max(empuja, (b * Math.sqrt(1 - u * u) - V.z) * alto * cerca); }
      const e = this.corre[i]; V.set(0, 0, empuja).transformDirection(x.matrix).multiplyScalar(empuja); if (dt > 0) e.lerp(V, 1 - Math.exp(-dt / 0.045)); else e.copy(V); if (e.lengthSq() < 1e-8) return; h.p.add(e); movio = true;
    }); return movio;
  }
  set visible(si: boolean) { this.grupo.visible = this.silueta.visible = this.bulto.visible = si; }
  /** Cuánto abre las rodillas para que no se toquen. */ private abre = 0;
  /** Calcula los huesos y el pelo de la postura que tiene, y pone todo en su lugar del mundo. */
  armar(dt: number, a: Aire, tumba = 0, piso: (x: number, z: number) => number = () => 0) {
    const P = this.postura, N0 = this.K.nudos;
    // Al dar una vuelta cerrada, el pie que va en el aire pasa por encima del otro, no a través.
    if (!tumba) { const [x, y] = P.pies, alto = x.p.y > y.p.y ? x : y, bajo = alto === x ? y : x, d = Math.hypot(x.p.x - y.p.x, x.p.z - y.p.z), sube = Math.sqrt(Math.max(0, 0.105 ** 2 - d * d)) - (alto.p.y - bajo.p.y); if (sube > 0) alto.p.y += sube; }
    // Las rodillas no se atraviesan: se abren lo que haga falta, sin sacudirse.
    const poner = () => { for (const i of [0, 1]) P.pies[i].rodilla.x += LADOS[i] * this.abre; }, sacar = () => { for (const i of [0, 1]) P.pies[i].rodilla.x -= LADOS[i] * this.abre; }; for (const i of [0, 1]) P.pies[i].rodilla.normalize(); const antes = this.abre; this.abre = 0; this.K.resolver(P);
    for (let v = 0; v < 4; v++) { const junta = 0.115 - N0.canillaD.p.distanceTo(N0.canillaI.p); if (junta < 0.004) break; sacar(); this.abre = Math.min(1.6, this.abre + junta * 7); poner(); this.K.resolver(P); } const quiere = this.abre; sacar(); this.abre = dt > 0 ? antes + (quiere - antes) * (1 - Math.exp(-dt * (quiere > antes ? 60 : 9))) : quiere; if (this.abre < 0.002) this.abre = 0; poner(); this.K.resolver(P);
    this.colgar(dt, tumba, piso); if (this.apartar(dt, tumba)) this.K.resolver(P);
    this.pelo.mochila = this.tiene('mochila') && !tumba && !(this.viaje?.de === 'mochila' && this.viaje.w > 0.1); this.pelo.actualizar(dt, this.K, this.en, a); this.estadoPelo.x = a.mojado;
    for (const g of [this.grupo, this.silueta, this.bulto]) { g.position.copy(this.en.o); g.quaternion.copy(this.en.giro); }
    const { nudos: N, restos: R } = this.K; (['puntaD', 'puntaI', 'pieD', 'pieI'] as const).forEach((h, i) => { const v = this.en.afuera(this.pisa[i].copy(N[h].p)); if (i < 2) v.y -= R[h].p.y; else this.pisa[i - 2].lerp(V.set(v.x, this.pisa[i - 2].y, v.z), 0.4); });
    if (this.pelo.pegado) { const n = this.K.nudos.cabeza, r = this.K.restos.cabeza; for (const m of this.peinados) { m.matrix.compose(n.p, Q.copy(n.q).multiply(Q2.copy(r.q).invert()), UNO).multiply(M.makeTranslation(-r.p.x, -r.p.y, -r.p.z)); m.matrixWorldNeedsUpdate = true; } }
  }
}
const ARRIBA = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), UNO = new THREE.Vector3(1, 1, 1), ESCALA = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
/** Cómo queda un mango en la mano: a lo largo del pulgar. */
const CRUZADO = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));

/** Cuántas gotas caen por cada planta de pie de agua, y de dónde. */ const GOTAS_POR_PIE = 7, GOTEAN = ['manoI', 'manoD', 'manoI', 'manoD', 'pelvis', 'canillaI', 'canillaD'];
/** El personaje. Al empezar se muestran los dos cuerpos para elegir, por eso hay dos figuras. */
export class Personaje {
  readonly grupo = new THREE.Group(); readonly siluetas = new THREE.Group(); /** Dónde se lo dibujó. */ readonly lugar = new THREE.Vector3(); private figuras: Record<Sexo, Figura>; private altura: (e: number, s: number) => number;
  /** Lo que hace sombra, aparte: ver `sombra.ts`. */ readonly bultos = new THREE.Scene();
  private enLaMano = new Map<string, THREE.Mesh>(); private matMano: THREE.Material; private lleva: string | null = null;
  /** Lo que se suaviza entre cuadros: cuánto está en el agua, cuánto se tumba hacia adentro de la curva y cuánto está acostado. */
  private agua = 0; private ladea = 0; private traba = 0; private hondo = 0; private nado = 0; private nada: Nado = { brazada: 0, estira: 0, crol: 0, lado: 0, atras: 0 }; private tumba = 0; private antesPies = [true, true]; private ocupado = 0;
  /** Hasta dónde se mojó, contando desde los pies, y cuánto le queda; y hace cuánto que salió. */ private mojado = { alto: 0, queda: 0, afuera: 99 };
  /** Lo que el cuerpo le hace al agua en este cuadro: ver `estela.ts`. */ readonly enAgua: EnAgua = { lugar: this.lugar, hondo: 0, nado: 0, ve: 0, vs: 0, golpes: [], suda: 0 };
  /** Lo que se le nota de cómo está, suavizado, y por dónde va la respiración. */ nota: SeNota = { agitado: 0, tiembla: 0, encorva: 0, mareo: 0, nubla: 0, suda: 0, vaho: 0 }; pulmon = 0; private rodillas = 0; readonly boca = new THREE.Vector3();
  /** La pieza de la obra que está poniendo: la da `obras.poniendo`. */ pieza: Pieza | null = null;
  /** El hachazo que acaba de pegar en este cuadro, si pegó en algo. */ hachazo: { este: number; alto: number; sur: number; /** Hacia dónde saltan las astillas. */ ve: number; vs: number; cosa: string; zona: string; id: number } | null = null; private antesK = 0;
  private manos: EnMano[] = []; private plantado = false; private buscada = { clave: '', cosa: undefined as Cosa | undefined };
  private tapado: THREE.MeshBasicMaterial; private aire: Aire = { e: 0, s: 0, mojado: 0, agua: false, reloj: 0, junta: null };
  /** Arriba de qué está, si no es el suelo, y el piso que pisan los pies: el suelo o eso. */ private arriba: Arriba | null = null; private arribaDe = ''; /** De dónde saltó: al irse, los pies no lo atraviesan. */ private deja: Arriba | null = null; private piso: Terreno;
  /** Lo del salto: cuánto se agacha antes, con qué fuerza salió, si ya estaba en el aire, y cómo cayó: qué tan fuerte y hace cuánto. */ private brinco = { agacha: 0, impulso: 1, corre: 0, volaba: false, delante: 0 as 0 | 1, golpe: 0, total: 0, hunde: 0, hundeV: 0, dobla: 0, doblaV: 0, hace: 9, trepaba: false };
  /** Los pies que se apoyaron en el suelo en este cuadro. */ readonly pisadas: Pisada[] = [];
  /** Acaba de caer: dónde y con qué velocidad, para el polvo o la salpicadura. */ cayo: { este: number; alto: number; sur: number; fuerza: number; arriba: boolean } | null = null;
  /** Cuánto está agachado, y cuánto de eso es quieto. */ private abajo = 0; private sosiego = 0; private aparta = [0, 0, 0, 0, 0, 0];
  /** Los gestos que salen solos. */ readonly ademanes = new Ademanes(); /** Cuánto está sentado, y dónde: sigue a la partida apenas suavizado, para que arrepentirse a mitad de camino no sea un tirón. */ private echado = 0; private silla: Asiento | null = null;
  constructor(private suelo: Terreno, r: Recursos) {
    this.altura = suelo.altura; const S = suelo; this.piso = { altura: (e, s) => { const a = this.arriba; return a ? a.apoyo(e, s) ?? a.apoyo(...a.firme(e, s)) ?? S.altura(e, s) : S.altura(e, s); }, firme: (e, s) => this.arriba?.firme(e, s) ?? null, duros: (e, s, d, f) => { if (!this.arriba) S.duros?.(e, s, d, f); }, troncos: (e, s, m, f) => { if (!this.arriba) S.troncos?.(e, s, m, f); }, piedras: (e, s, m, f) => { if (!this.arriba) S.piedras?.(e, s, m, f); } }; this.matMano = materialPiezas(r); for (const m of MATERIALES) this.llevar(m.clave); for (const m of MEDIAS) this.llevar(m);
    // Detrás de un árbol se ve un tramado con su forma, para no perderlo de vista. Solo si lo que tapa está a más de un metro.
    this.tapado = new THREE.MeshBasicMaterial({ name: 'tapado', color: CLARA.clone(), depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -90000 });
    this.tapado.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'); };
    const oscuro = new THREE.MeshBasicMaterial({ name: 'oscuro', color: 0 }); this.figuras = { mujer: new Figura('mujer', this.piso, r, this.tapado, oscuro), hombre: new Figura('hombre', this.piso, r, this.tapado, oscuro) };
    for (const f of Object.values(this.figuras)) { this.grupo.add(f.grupo); this.siluetas.add(f.silueta); this.bultos.add(f.bulto); }
  }
  /** Los pies de quien se juega. */ get pasos(): Pasos { return this.figuras[this.quien].pasos; } private quien: Sexo = 'mujer';
  /** Dónde pisan los que se ven. */ pisan(): THREE.Vector3[] { return Object.values(this.figuras).filter((f) => f.grupo.visible).flatMap((f) => f.pisa.slice(0, 2)); }
  /** La figura con la que se juega, para las pruebas. */ get figura() { return this.figuras[this.quien]; } get todas() { return Object.values(this.figuras); }

  /** Lo que se tiene en la mano, listo desde el principio para que no trabe la primera vez. */
  /** Cada mano tiene su dibujo: puede llevar lo mismo en las dos. */ private llevar(que: string, mano = 0): THREE.Mesh { const cual = mano ? `${que} izquierda` : que; let m = this.enLaMano.get(cual); if (!m) { m = new THREE.Mesh(formaDe(que).carga, this.matMano); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.enLaMano.set(cual, m); this.grupo.add(m); } return m; }
  /** Durante la carga, todo lo que puede llevar tiene que dibujarse una vez. */
  muestra(si: boolean, x = 0, z = 0) { for (const m of this.enLaMano.values()) { m.visible = si; m.matrix.makeTranslation(x, 1, z); } }

  /** Dibuja a quien se juega. "parte" es cuánto pasó del tick en curso. */
  dibujar(j: Juego, parte: number, dt: number, reloj: number) {
    const muerto = j.muerto; if (muerto) reloj = this.ultimo ??= reloj; else this.ultimo = null; // ya no respira
    const p: Persona = j.persona, f = this.figuras[(this.quien = p.sexo)], { K, en, postura: P } = f, a = j.accion; for (const x of Object.values(this.figuras)) x.visible = x === f;
    const [e, s] = this.pesa(p.antesEste + (p.este - p.antesEste) * parte, p.antesSur + (p.sur - p.antesSur) * parte, dt), a0 = p.antesAlto + (p.alto - p.antesAlto) * parte, mira = p.antesMira + (p.mira - p.antesMira) * parte, ve = (p.este - p.antesEste) * TICKS, vs = (p.sur - p.antesSur) * TICKS, trepando = !!a?.hasta && (a.que === 'trepar' || a.que === 'bajar' && a.falta < a.total), y = p.vuela ? this.enElAire(j, p, parte, e, s, dt) : this.altura(e, s) + a0, hondo = Math.max(0, -y);
    const encima = p.sobre ? j.pisoDe(p.sobre) : null; const cual = encima ? `${encima.zona}/${encima.id}` : ''; if (cual !== this.arribaDe) { this.arribaDe = cual; if (!trepando) f.pasos.soltar(); } this.arriba = encima; if (encima) this.deja = encima; else if (!p.vuela) this.deja = null;
    this.agua = va(this.agua, Math.min(1, hondo / 0.8), dt, 6); this.traba = va(this.traba, Math.max(this.agua, a0 > 0.3 ? 0 : 0.8 * (this.suelo.maleza?.(e, s) ?? 0)), dt, 8); this.hondo = va(this.hondo, hondo, dt, 6);
    const quiere = seNota(j.cuerpo, j.tick, j.carga), hay = j.modo === 'paseo' ? 0 : 1, N = this.nota; for (const k of Object.keys(quiere) as (keyof SeNota)[]) N[k] = va(N[k], quiere[k] * hay, dt, 2.5);
    if (!muerto) this.pulmon += dt * (1.7 + 6.3 * N.agitado); this.rodillas = va(this.rodillas, hay && j.cuerpo.jadea && !a && !p.sentado && Math.hypot(ve, vs) < 0.3 && !p.nada ? 1 : 0, dt, 3); this.enAgua.suda = j.duerme ? 0 : N.suda;
    { const si = j.agachado && !p.nada && !p.vuela && !p.prepara && !trepando && !p.sentado && !j.duerme && !j.muerto; this.abajo = va(this.abajo, si ? 1 : 0, dt, p.prepara ? 8 : 6); if (this.abajo < 0.002) this.abajo = 0; this.sosiego = va(this.sosiego, Math.hypot(ve, vs) < 0.12 ? 1 : 0, dt, Math.hypot(ve, vs) < 0.12 ? 3.2 : 8); f.pasos.bajo = this.abajo; }
    this.saltar(p, parte, f.pasos, dt, e, s, ve, vs, mira, trepando); this.nadar(p, dt, y, ve, vs);
    let vira = p.mira - p.antesMira; vira -= Math.round(vira / (2 * Math.PI)) * 2 * Math.PI; this.ladea = va(this.ladea, j.apunta !== null ? 0 : THREE.MathUtils.clamp(-vira * TICKS * f.pasos.rapidez * 0.006, -0.22, 0.22), dt, 9);
    this.plantado = f.pasos.rapidez < (this.plantado ? 0.5 : 0.25) && Math.abs(vira) * TICKS < (this.plantado ? 2 : 0.7) && f.pasos.pies.every((q) => q.apoyado) && !f.pasos.acomoda; { const X = f.pasos; const quieto = !!a || (!!this.busca.de && this.busca.k > DE_RODILLAS); if (!this.plantado || !quieto) X.fija = null; else if (X.fija === null) X.fija = mira; else { let d = mira - X.fija; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(d) > 0.45) { this.plantado = false; X.fija = null; } /* giró mucho: da un pasito */ } } f.pasos.firmes = this.plantado && ((!!a && !a.va) || (!!this.busca.de && this.busca.k > DE_RODILLAS)); // dándose vuelta camina en el lugar; recién de frente planta los pies
    const cama = a?.que === 'acostarse' || a?.que === 'levantarse', B = this.brinco, k = !a ? 0 : a.asiento && a.falta === a.total ? 0 : Math.min(1, 1 - (a.falta - parte) / a.total); const entra = cama && a!.desde ? avance(a!, parte) : null; /* Muerto: si estaba acostado queda así; si no, se desploma. */ const cae = !muerto || j.duerme ? 0 : Math.min(1, (j.tick + parte - muerto.tick) / (VIDA.muerte.cae * TICKS)); this.tumba = muerto && !a ? va(this.tumba, j.duerme ? 1 : 0, dt, 3) : entra ? entra.tumba : a?.pasa ? (a.que === 'sentarse' ? 1 - k : k) : a?.que === 'acostarse' ? k : a?.que === 'levantarse' ? Math.min(1, 1 - k) : j.duerme ? 1 : va(this.tumba, 0, dt, 8); if (this.tumba < 0.003) this.tumba = 0;
    const silla = cae ? this.silla ?? undefined : a?.asiento && a.que === 'sentarse' && (a.falta < a.total || a.pasa) ? a.asiento : p.sentado; { const va = a?.pasa ? 1 : cae ? 1 - suave(Math.min(1, cae / 0.4)) : !silla || j.duerme ? 0 : a?.que === 'sentarse' ? k : a?.que === 'pararse' ? Math.max(0, Math.min(1, (a.falta - parte) / a.total)) : 1; if (silla) this.silla = silla; this.echado += (va - this.echado) * (1 - Math.exp(-dt / 0.07)); if (a?.pasa || Math.abs(va - this.echado) < 0.004 || (!va && this.echado < 0.08) || (!silla && (p.nada || p.vuela || !!p.alto || j.duerme))) this.echado = va; if (!this.echado) this.silla = null; } const trabaja = !!a && !cama && a.que !== 'sentarse' && a.que !== 'pararse' && !a.va && a.falta < a.total && a.que !== 'trepar' && a.que !== 'bajar' && this.nado < 0.3; this.ocupado = va(this.ocupado, trabaja ? 1 : 0, dt, a ? 14 : 9); this.lleva = this.tieneEnMano(j, trabaja ? a : null);
    if (p.vuela || trepando) en.poner(e, y, s, mira); else en.poner(f.pasos.cadera.x, y, f.pasos.cadera.z, mira);
    const animo: Animo = { reloj, pulmon: this.pulmon, agitado: N.agitado, tiembla: N.tiembla, encorva: N.encorva, mareo: N.mareo, rodillas: this.rodillas, ladea: this.ladea, traba: this.traba, hondo: this.hondo, lleva: !!this.lleva, ocupado: Math.max(this.ocupado, this.nado) };
    andar(P, K, f.pasos, en, animo); if (p.vuela) volar(P, K, { va: (B.impulso - p.sube - ((1 - parte) * juego.salto.peso) / TICKS) / (B.impulso + (p.salva?.cae ?? B.impulso)), corre: B.corre, delante: B.delante }); else if (!trepando) { agazapar(P, K, f.pasos, { k: suave(this.abajo) * (a?.que === 'comer' ? 1 : 1 - this.ocupado) * (1 - this.nado), quieto: suave(this.sosiego), reloj, lleva: !!this.lleva, agitado: N.agitado, pulmon: this.pulmon, dt, aparta: this.aparta }); agachar(P, K, B.agacha, B.corre * 0.8, 1); agachar(P, K, B.hunde, B.corre * 0.8, -1, B.dobla); } if (this.nado > 0) nadar(P, K, -y, this.nada, reloj, this.nado); const echar = () => { const x = Math.sin(mira), z = Math.cos(mira); acostar(P, K, this.tumba, { reloj, pasa: !!a?.pasa, cuesta: j.duerme && j.duerme.obra === null ? THREE.MathUtils.clamp((this.altura(e + x * 0.8, s + z * 0.8) - this.altura(e - x * 0.8, s - z * 0.8)) / 1.6, -0.3, 0.3) : 0 }); for (const q of [...P.pies, ...P.manos]) { /* que ni pies ni manos queden metidos en la tierra */ const v = en.afuera(V.copy(q.p)), falta = this.piso.altura(v.x, v.z) + 0.05 - v.y; if (falta > 0) q.p.y += falta; } }; if (entra) enCuclillas(P, K, entra.cuclillas); if (this.tumba && !a?.pasa) echar();
    const asi = this.silla; if (asi && this.echado > 0) sentar(P, K, f.pasos, en, { corre: ((v) => [v.x, v.z] as [number, number])(en.adentro(V.set(e, y, s))), w: this.echado, alto: (asi.de === 'suelo' ? this.altura(e - Math.sin(asi.mira) * asi.atras, s - Math.cos(asi.mira) * asi.atras) : asi.alto) - en.o.y, atras: asi.atras, piso: asi.de === 'suelo', lleva: !!this.lleva, reloj, tirita: N.tiembla * Math.sin(reloj * 41) });
    if (a?.pasa) echar(); if (cae) desplomar(P, K, { k: cae, agua: -y, nado: this.nado, cuesta: THREE.MathUtils.clamp((this.altura(e + Math.sin(mira) * 0.9, s + Math.cos(mira) * 0.9) - this.altura(e - Math.sin(mira) * 0.7, s - Math.cos(mira) * 0.7)) / 1.6, -0.5, 0.5) * (p.alto > 0.1 ? 0 : 1) }); this.gestos(j, parte, dt, en, e, s, Math.hypot(ve, vs) < 0.1 && !a && !p.nada && !p.vuela && !p.prepara && !trepando && (!j.duerme || j.echado) && !j.muerto && j.pide.rumbo === null && j.usa === null && hondo < 0.05 && this.rodillas < 0.1 && (!this.tumba || (j.echado && this.tumba > 0.999)) && this.nado < 0.05, !a && !p.vuela && !p.prepara && !trepando && !p.sentado && !this.tumba && this.nado < 0.05 && hondo < 0.1);
    if (trepando) { const w = Math.min(1, 1 - (a!.falta - parte + 1) / a!.total), sube = a!.que === 'trepar', x = j.pisoDe({ de: a!.zona === undefined ? 'obras' : 'piedras', id: a!.id!, ...(a!.zona === undefined ? {} : { zona: a!.zona }) }); if (x) trepar(P, K, en, { w: sube ? w : 1 - w, sube, abajo: sube ? a!.desde! : a!.hasta!, arriba: sube ? a!.hasta! : a!.desde!, piso: x, cuesta: a!.zona === undefined, suelo: this.altura,
      pesa: (y) => { const S = this.sentado, quiere = y + en.o.y; for (let q = Math.min(dt, 0.2); q > 0; q -= 0.01) { const h = Math.min(q, 0.01); S.v += ((quiere - S.y) * 225 - 30 * S.v) * h; S.y += S.v * h; } return S.y - en.o.y; } }); }
    this.manos = []; let clave = this.echado > 0 ? 'sentado' : cama ? a!.que : p.vuela ? 'vuela' : trepando ? `trepa${a!.que}` : ''; this.paso = dt; if (trabaja && (k < this.iba - 0.3 || !this.iba)) this.tanda++; this.iba = trabaja ? k : 0; const g = trabaja ? this.gesto(j, a!, k, en, reloj) : null, come = trabaja ? a!.que === 'comer' : !a && j.consume === 'comer' && (this.sinBocado += dt) < 0.2; if (g) this.sinBocado = 0; this.sostiene = va(this.sostiene, come && !this.nado ? 1 : 0, dt, come ? 13 : 7); if (!come && (trabaja || cama || trepando || this.nado || this.sostiene < 0.01)) this.sostiene = 0; if (g) { g.sostiene = this.sostiene; this.manos = trabajar(P, K, f.pasos, en, g); clave = `${a!.que}:${a!.zona ?? ''}:${a!.id ?? ''}:${this.plantado}:${g.pieza ? g.pieza.fin.elements[13] < 0.62 : a!.cosa}:${this.tanda}${p.vuela ? ':aire' : ''}`; if (come) clave = 'comer'; } else if (this.sacarla(j, dt, f, en, reloj)) clave = this.busca.k > DE_RODILLAS ? 'mochila abierta' : 'mochila'; else if (this.sostiene) { sostener(P, K, this.sostiene); if (come) clave = 'comer'; } this.avisarGolpe(j, a, k, g, en);
    if (g) { const J = K.m.pierna, largo = (J.muslo + J.canilla) * 0.995; let baja = 0; P.pies.forEach((q, i) => { const H = K.en('pelvis', K.punto('cadera', i as 0 | 1)), l = Math.min(largo, Math.hypot(q.p.x - H.x, q.p.z - H.z)); baja = Math.max(baja, H.y - q.p.y - Math.sqrt(largo * largo - l * l)); }); this.bajada = THREE.MathUtils.clamp(Math.min(0.2, baja), this.bajada - 1.2 * dt, this.bajada + 1.8 * dt); if (this.bajada > 0) { P.cadera.y -= this.bajada; K.tronco(P); } } else this.bajada = 0; // trabajando, nunca queda más alto de lo que dan las dos piernas
    f.enlace.pasar(P, clave, dt, clave === 'sentado' ? 0.55 : clave.startsWith('construir') || clave.startsWith('fabricar') || clave.startsWith('beber') ? 0.42 : p.vuela ? 0.2 : B.hace < 0.05 ? 0.24 : this.nado > 0.9 ? 0.5 : 0.32, en, B.hace < 0.05); if (p.vuela) { const cae = p.salva ? j.lodeArriba({ de: 'piedras', zona: p.salva.zona, id: p.salva.id }) : this.deja; let toca = false; for (const [i, q] of P.pies.entries()) { /* al despegar cuesta arriba, el pie que empuja no se mete en el suelo */ const w = en.afuera(V.copy(q.p)), abajo = V2.set(0, -K.m.pierna.tobillo, K.m.pierna.bola).applyQuaternion(q.q).y, falta = Math.max(this.piso.altura(w.x, w.z), cae?.apoyo(w.x, w.z) ?? -9, p.alto < 0.45 ? f.pasos.altoEn(w.x, w.z) : -9) - (w.y + Math.min(abajo, -K.m.pierna.tobillo * 0.6)); const alza = (this.alza[i] = Math.max(falta < 0.4 ? falta : 0, this.alza[i] - 3.5 * dt, 0)); /* al pasar el borde de una piedra, baja de a poco */ if (alza > 0) { q.p.y += alza; toca = true; } } if (toca) f.enlace.corregida(P); }
    if (!cae && !this.tumba && !cama && !this.nado && !p.vuela && !trepando && !this.echado) { let toca = false; for (const q of P.pies) { /* al pasar de una pose a otra, ningún pie se mete en el suelo */ const w = en.afuera(V.copy(q.p)), abajo = V2.set(0, -K.m.pierna.tobillo, K.m.pierna.bola).applyQuaternion(q.q).y, falta = this.piso.altura(w.x, w.z) - (w.y + Math.min(abajo, -K.m.pierna.tobillo * 0.6)) - 0.012; if (falta > 0 && falta < 0.3) { q.p.y += falta; toca = true; } } if (toca) f.enlace.corregida(P); }
    if (!cae && !this.tumba && !cama && !this.nado && !p.vuela && !trepando && !this.echado) { const piso = Math.max(-9, ...f.pasos.pies.filter((q) => q.apoyado).map((q) => q.tobillo.y - en.o.y)) + 0.3 * K.alto; { if (this.haciendo !== clave) { this.haciendo = clave; this.apoyada = 0; } /* el paso de una cosa a otra ya lo suaviza el enlace */ const pide = Math.max(0, piso - P.cadera.y); this.apoyada = pide >= this.apoyada ? pide : pide + (this.apoyada - pide) * Math.exp(-dt * 9); if (this.apoyada < 0.002) this.apoyada = 0; } if (this.apoyada > 0) { P.cadera.y += Math.min(0.4, this.apoyada); f.enlace.corregida(P); } } else this.apoyada = 0; // nunca se sienta más abajo que los pies que apoya
    if (!cae && !this.tumba && !cama && !this.nado && !p.vuela && !trepando && !this.echado) { // para sacar un pie de abajo del cuerpo, primero sube la cadera
      let pide = 0; if (!g) P.pies.forEach((q, i) => { if (f.pasos.pies[i].apoyado) return; const H = K.en('pelvis', K.punto('cadera', i as 0 | 1)), l = Math.hypot(q.p.x - H.x, q.p.z - H.z); if (l < 0.3) pide = Math.max(pide, Math.sqrt(0.09 - l * l) - (H.y - q.p.y)); });
      this.despega = THREE.MathUtils.clamp(Math.min(0.25, pide), this.despega - 0.9 * dt, this.despega + 2.4 * dt); if (this.despega > 0) { P.cadera.y += this.despega; K.tronco(P); }
    } else this.despega = 0;
    if (!cae && !this.tumba && !this.nado && !p.vuela && !trepando) { // ninguna rodilla se clava en el suelo: la cadera sube lo que haga falta
      const era = P.cadera.y; let sube = 0; for (let v = 0; v < 3; v++) { let falta = 0; for (const i of [0, 1] as const) { const r = en.afuera(K.rodilla(P, i, V)); falta = Math.max(falta, this.piso.altura(r.x, r.z) + 0.04 - r.y); } if (falta < 0.002) break; sube = Math.min(0.2, sube + falta); P.cadera.y = era + sube; K.tronco(P); }
      this.alzada = Math.max(Math.min(sube, this.alzada + 1.2 * dt), this.alzada - 0.8 * dt, 0); P.cadera.y = era + this.alzada; K.tronco(P);
    } else this.alzada = 0;
    const pisa = !cae && !this.tumba && !cama && !this.nado && !p.vuela && !trepando;
    const hundido = (i: 0 | 1, x: number, y: number, z: number) => { // ni la punta ni el talón se meten en el suelo, por empinado que sea
      if (!pisa) return 0; let falta = 0; for (const l of [K.m.pierna.bola, K.m.pierna.talon]) { V.set(0, -K.m.pierna.tobillo, l).applyQuaternion(P.pies[i].q); const w = en.afuera(V2.set(0, 0, 0)), v = en.afuera(V); const px = x + v.x - w.x, pz = z + v.z - w.z, H = f.pasos.pies[i].huella; falta = Math.max(falta, Math.max(this.piso.altura(px, pz), (H.roca || H.lado === 0) && Math.hypot(px - H.punto.x, pz - H.punto.z) < 0.25 ? H.punto.y : -9) - (y + v.y - w.y) - 0.015); } return falta < 0.35 ? falta : 0;
    }, pisan = f.pasos.pies.map((q) => q.apoyado); this.inercia.pasar('cuerpo', P, K, en, dt, pisa && !this.echado, pisan, hundido);
    if (pisa && !this.echado && !p.sobre && !p.prepara) { // corriendo hay un instante en el aire, pero nunca con los dos pies recogidos a la vez
      const alto = Math.min(...P.pies.map((q) => { const r = en.afuera(V.copy(q.p)); return r.y - K.m.pierna.tobillo - this.piso.altura(r.x, r.z); })), sobra = alto - 0.2; if (sobra > 0) { const baja = sobra - 0.08 * (1 - Math.exp(-sobra / 0.08)); for (const q of P.pies) q.p.y -= baja; }
    }
    if (pisa) P.pies.forEach((q, i) => { for (let v = 0; v < 4; v++) { const r = en.afuera(K.rodilla(P, i as 0 | 1, V)), falta = this.piso.altura(r.x, r.z) + 0.03 - r.y; if (falta <= 0) break; q.rodilla.normalize(); q.rodilla.y += 0.05 + falta * 4; } }); // ni la rodilla
    if (this.nado > 0.5 || cae) this.rodillasDe.length = 0; else K.suavizarRodillas(P, this.rodillasDe, dt);
    this.inercia.pasar('manos', P, K, en, dt, false, pisan, hundido);
    if (!cae && !this.tumba && !this.nado) librarManos(P, K, this.manosDe, dt); else this.manosDe.fill(0);
    this.respirar(dt, j, ve, vs, reloj); f.lleva(j.inv.puestas.map((b) => b.clave), this.cargado(j.inv)); f.armar(dt, this.aire, this.tumba, (x, z) => { const v = en.afuera(new THREE.Vector3(x, 0, z)); return this.piso.altura(v.x, v.z) - en.o.y; }); this.ademanes.gotear(K, en, dt); if (this.salpica && p.chorrea) this.salpicar(ve, vs, this.salpica, 1 - p.chorrea.hace / (VIDA.sacudirse.vence * TICKS)); this.salpica = 0; this.ademanes.juntar(K, en); if (p.vuela) P.pies.forEach((q, i) => en.afuera(this.cayendo[i].copy(q.p))); if (!trepando) { const y1 = P.cadera.y + en.o.y; this.sentado.v = dt > 0 ? THREE.MathUtils.clamp((y1 - this.sentado.y) / dt, -3, 3) : 0; this.sentado.y = y1; }
    this.lugar.set(e, THREE.MathUtils.lerp(y, -0.9, this.nado), s); en.afuera(K.boca(this.boca)); this.mojar(dt, hondo, j.cuerpo.mojado, j.cuerpo.piel, j.cuerpo.heridas); this.tapado.color.lerpColors(CLARA, OSCURA, U.uNieve.value);
    for (const m of this.enLaMano.values()) m.visible = false; if (this.lleva) this.ponerEnMano({ que: this.lleva, mano: 0 }, f); for (const m of this.manos) this.ponerEnMano(m, f);
  }
  /** Lo que hace solo cuando no hace nada: ver `descanso.ts`. */
  private gestos(j: Juego, parte: number, dt: number, en: Lugar, e: number, s: number, libre: boolean, pelo: boolean) {
    const p = j.persona, c = p.chorrea, C = VIDA.sacudirse, G = this.ademanes; if (p.nada) G.escurrido = 0; let fuego: THREE.Vector3 | null = null, d = 3; for (const o of j.obras) if (o.lena) { const l = Math.hypot(o.este - e, o.sur - s); if (l < d) { d = l; fuego = new THREE.Vector3(o.este, this.altura(o.este, o.sur), o.sur); } }
    const [x, y, z] = solEn(j.tick), sol = y > 0.25 && y < 0.78 && j.cuerpo.sombra < 0.3 && !j.techo(p.este, p.sur) ? new THREE.Vector3(x, y, z).applyQuaternion(en.inv) : null, K = this.figura.K, P = this.figura.postura;
    G.sumar(P, K, { dt, libre, pelo, como: j.echado ? 'echado' : p.sentado ? p.sentado.de === 'suelo' ? 'piso' : 'asiento' : p.agachado ? 'agachado' : 'parado', piso: (x, z) => { const v = en.afuera(V.set(x, 0, z)); return this.piso.altura(v.x, v.z) - en.o.y; }, sexo: p.sexo, lleva: !!this.lleva, sentado: !!p.sentado, sacude: c && c.quieto > 0 ? (c.quieto + parte) / TICKS - C.espera : null, fuego: fuego && this.nota.suda < 0.4 ? en.adentro(fuego) : null, sol }); if (P.cadera.y) K.tronco(P);
  }
  /** La hora en que murió. */ private ultimo: number | null = null;
  /** Pisó corriendo con el pelo empapado: de qué lado. */ private salpica = 0;
  /** Corriendo con el pelo empapado, en cada pisada salta agua de las puntas, para el lado al que va el pelo en ese momento. "pie": de qué lado pisó; "queda": cuánta agua le queda, de 1 a 0. */
  private salpicar(ve: number, vs: number, pie: number, queda: number) {
    const v = Math.hypot(ve, vs) || 1, x = vs / v, z = -ve / v, l = Array.from({ length: 2 + Math.round(8 * Math.max(0, queda)) }, () => { const p = new THREE.Vector3(), w = new THREE.Vector3(); this.figura.pelo.punta(p, w); return { p, lado: w.x * x + w.z * z }; }), va = l.reduce((s, q) => s + q.lado, 0) / l.length, lado = Math.abs(va) > 0.12 ? Math.sign(va) : pie, az = (a: number, b: number) => a + Math.random() * (b - a);
    for (const { p } of l) { const s = lado * az(0.7, 1.9); this.ademanes.gotas.push({ x: p.x, y: p.y, z: p.z, vx: ve * az(0.55, 0.85) + x * s, vy: az(0.3, 1.5), vz: vs * az(0.55, 0.85) + z * s, r: az(0.006, 0.013) }); }
  }
  /** Por dónde iba el trabajo en el cuadro anterior, y cuántas veces empezó de nuevo sin parar: cada pieza o cada hachazo es un movimiento aparte. */ private iba = 0; private tanda = 0; /** Comiendo, cuánto tiene la mano adelante del pecho: ver `sostener`. */ private sostiene = 0; /** Segundos desde el último bocado: si se acabó la comida, baja la mano aunque siga apretado. */ private sinBocado = 9; private paso = 0;
  /** Cuánto se agacha para llegar a la pieza, suavizado. */ private doblado = { tanda: -1, x: 0, v: 0 };
  /** Cuánto se levanta cada pie en el aire para no meterse en lo de abajo. */ private alza = [0, 0]; private inercia = new Inercia(); private alzada = 0; private apoyada = 0; private despega = 0; private haciendo = ''; /** Cuánto se aparta cada mano del cuerpo. */ private manosDe = [0, 0, 0, 0, 0, 0]; private bajada = 0; /** Hacia dónde iba cada rodilla. */ private rodillasDe: { d: THREE.Vector3; z: THREE.Vector3; v: THREE.Vector3 }[] = [];
  /** Dónde está cada pie en el aire. */ private cayendo = [new THREE.Vector3(), new THREE.Vector3()];
  /** La altura de la cadera mientras se trepa. */ private sentado = { y: 0, v: 0 };
  /** Cuánto quedó corrido el cuerpo por el envión que traía, por dónde venía y a qué velocidad. */ private envion = { x: 0, y: 0, vx: 0, vy: 0, e: 0, s: 0, ve: 0, vs: 0 };
  /** El cuerpo pesa: si choca, dobla o frena de golpe, sigue unos centímetros de largo y vuelve, en vez de cambiar de dirección en el acto. */
  private pesa(e: number, s: number, dt: number): [number, number] {
    const I = this.envion, W = 15; if (!(dt > 0)) return [e + I.x, s + I.y]; const ve = (e - I.e) / dt, vs = (s - I.s) / dt; if (Math.hypot(ve, vs) > 12) { Object.assign(I, { x: 0, y: 0, vx: 0, vy: 0, e, s, ve: 0, vs: 0 }); return [e, s]; } I.vx += I.ve - ve; I.vy += I.vs - vs; Object.assign(I, { e, s, ve, vs });
    for (let q = Math.min(dt, 0.2); q > 0; q -= 0.01) { const h = Math.min(q, 0.01); I.vx += (-W * W * I.x - 2 * W * I.vx) * h; I.vy += (-W * W * I.y - 2 * W * I.vy) * h; I.x += I.vx * h; I.y += I.vy * h; } const l = Math.hypot(I.x, I.y); if (l > 0.2) { I.x *= 0.2 / l; I.y *= 0.2 / l; } return [e + I.x, s + I.y];
  }
  /** A qué altura va en el aire: la de la partida, que no copia lo que sube o baja el suelo que tiene abajo. Lo que el suelo dibujado difiere del de verdad entra de a poco. */
  private enElAire(j: Juego, p: Persona, parte: number, e: number, s: number, dt: number): number { const H = (x: number, z: number) => j.mundo.altura(x, z), dif = this.altura(e, s) - H(e, s); this.difiere = this.brinco.volaba ? va(this.difiere, Math.max(-0.1, Math.min(0.1, dif)), dt, 8) : Math.max(-0.1, Math.min(0.1, this.altura(p.antesEste, p.antesSur) - H(p.antesEste, p.antesSur))); return THREE.MathUtils.lerp(H(p.antesEste, p.antesSur) + p.antesAlto, H(p.este, p.sur) + p.alto, parte) + this.difiere; }
  private difiere = 0;
  /** Lleva los pies, y la cuenta de cuándo se agacha, despega y cae. */
  private saltar(p: Persona, parte: number, pasos: Pasos, dt: number, e: number, s: number, ve: number, vs: number, mira: number, trepando: boolean) {
    const B = this.brinco; this.cayo = null; if (p.prepara) { B.total = Math.max(B.total, p.prepara); B.corre = THREE.MathUtils.smoothstep(Math.hypot(ve, vs), 1, 3.4); const u = THREE.MathUtils.clamp(1 - (p.prepara - parte) / B.total, 0, 1); B.agacha = (u < 0.55 ? suave(u, 0, 0.55) : 1 - 0.75 * ((u - 0.55) / 0.45) ** 1.7) * (1 - 0.4 * B.corre) * Math.min(1, B.total / 8); } else { B.total = 0; B.agacha = va(B.agacha, 0, dt, 14); }
    // Al caer, las piernas frenan al cuerpo como un resorte: baja con la velocidad que traía y vuelve a subir.
    for (let q = dt; q > 0; q -= 0.01) { const h = Math.min(q, 0.01); B.hundeV += (-81 * B.hunde - 14.4 * B.hundeV) * h; B.hunde = Math.max(0, B.hunde + B.hundeV * h); B.doblaV += (625 * (B.hunde - B.dobla) - 50 * B.doblaV) * h; B.dobla += B.doblaV * h; }
    if (p.vuela) { if (!B.volaba) { B.volaba = true; B.impulso = Math.max(1.2, p.sube); B.corre = THREE.MathUtils.smoothstep(Math.hypot(ve, vs), 1.6, 3.6); B.delante = pasos.tijera > 0 ? 0 : 1; } B.golpe = Math.max(0, -p.sube); return; }
    if (B.volaba) { B.volaba = false; if (!p.nada) { B.hace = 0; pasos.caer(e, s, ve, vs, mira, B.delante, this.cayendo); const f = B.golpe; B.hundeV = Math.min(5, f) / (THREE.MathUtils.lerp(0.25, 0.13, B.corre * 0.8) * (this.figura.K.alto / 0.96)) * (1 - 0.35 * B.corre); this.cayo = { este: e, alto: this.piso.altura(e, s), sur: s, fuerza: f, arriba: !!p.sobre }; } else { pasos.soltar(); this.nado = 1; /* cayó al agua: pasa derecho de cómo venía en el aire a nadar */ } }
    B.hace += dt; if (trepando) { B.trepaba = true; return; } if (B.trepaba) { B.trepaba = false; pasos.soltar(); }
    pasos.actualizar(dt, e, s, ve, vs, mira, this.traba);
  }
  /** A qué altura cae su sombra: en el suelo o en lo que tenga abajo. */ sombraEn(e: number, s: number): number { const h = this.altura(e, s), y = this.arriba?.apoyo(e, s); return y != null && y > h ? y + 0.02 : h; }
  /** El pedazo de pantalla donde está, de 0 a 1, con lugar para los brazos y el pelo. */
  caja(c: THREE.OrthographicCamera): THREE.Vector4 { V.copy(this.lugar).setY(this.lugar.y + 0.9).project(c); const h = 3.2 / (c.top - c.bottom), w = 3.2 / (c.right - c.left); return this.enPantalla.set(V.x / 2 + 0.5 - w / 2, V.y / 2 + 0.5 - h / 2, V.x / 2 + 0.5 + w / 2, V.y / 2 + 0.5 + h / 2); } private enPantalla = new THREE.Vector4();
  private tieneEnMano(j: Juego, a: Accion | null): string | null { const q = j.enMano; return q && !this.tumba && this.nado < 0.3 && (!a || (['juntar', 'agarrar'].includes(a.que) && !!material(q).herramienta)) ? q : null; }
  /** Lo que lleva va en el hueco de la mano, con el mango cruzado como se agarra de verdad. */
  private ponerEnMano(x: EnMano, f: Figura) {
    const m = this.llevar(x.que, x.mano), n = f.K.nudos[x.mano ? 'manoI' : 'manoD'], c = f.K.dentro({ p: n.p, q: n.q, codo: V, cierra: 1 }, x.mano, new THREE.Vector3()), F = formaDe(x.que), hacha = m.geometry === HACHA, k = x.k ?? 1, tam = hacha ? ESCALA_HACHA * k : F.tam * k; if (x.piso) { const b = F.carga.boundingBox ?? (F.carga.computeBoundingBox(), F.carga.boundingBox)!, y = this.piso.altura(f.en.afuera(V.copy(x.piso)).x, V.z) - f.en.o.y; if (x.hecho !== undefined) F.carga.setDrawRange(0, aMedioHacer(x.que, x.hecho)); m.matrix.compose(f.en.o, f.en.giro, UNO).multiply(M.makeTranslation(x.piso.x, y - b.min.y * k, x.piso.z).scale(ESCALA.setScalar(k))); m.visible = true; return; } if (F.cuelga) { this.colgar(m, F, f, c, x.mano); return; } const p = x.p ?? V.set(0, hacha ? -0.11 : 0, 0);
    m.matrix.makeRotationFromQuaternion(x.q ?? CRUZADO).multiply(M.makeTranslation(p.x, p.y, p.z)); if (!hacha) m.matrix.multiply(M.makeRotationZ(Math.PI / 2)); m.matrix.scale(ESCALA.setScalar(tam)); M.makeRotationFromQuaternion(n.q).setPosition(c); m.matrix.premultiply(M).premultiply(M.compose(f.en.o, f.en.giro, UNO)); m.visible = true;
    // Lo largo se agarra más arriba o más abajo, para que la punta no se clave en el suelo.
    if (F.largo && !x.p) { const e = m.matrix.elements, medio = (material(x.que).largo / 200) * k, baja = Math.sign(e[1]) || 1, s = -baja * medio, falta = this.piso.altura(e[12] + e[0] * s, e[14] + e[2] * s) + 0.04 - (e[13] + e[1] * s); if (falta > 0) { const d = Math.min(medio * 0.8, falta / Math.max(0.2, Math.abs(e[1]))) * baja; e[12] += e[0] * d; e[13] += e[1] * d; e[14] += e[2] * d; } }
  }
  /** Una bolsa agarrada de la boca: cuelga derecha al lado de la pierna, sin tocar el suelo ni atravesarla. */
  private colgar(m: THREE.Mesh, F: Forma, f: Figura, c: THREE.Vector3, mano: 0 | 1) { const b = (F.forma.boundingBox ?? (F.forma.computeBoundingBox(), F.forma.boundingBox))!, l = LADOS[mano]; M.makeRotationY((l * Math.PI) / 2).setPosition(c.x + l * (b.max.z + 0.015), Math.max(0.02, c.y - b.max.y - 0.02), c.z); m.matrix.compose(f.en.o, f.en.giro, UNO).multiply(M); m.visible = true; }
  /** Lo que se nota de lo que lleva, guardado hasta que cambia. */ private carga: Cargado | null = null; private cargaDe = '';
  private cargado(inv: Juego['inv']): Cargado {
    const de = JSON.stringify(inv.puestas); if (de === this.cargaDe && this.carga) return this.carga; this.cargaDe = de; const c: Cargado = { llena: { bolsa: 0, mochila: 0 }, ata: [] };
    for (const b of inv.puestas) { const k = donde(b.clave), t = tipoBolsa(b.clave); if (!k) continue; let hay = 0, son = 0; t.partes.forEach((q, i) => { if (q.ata) { if (k === 'mochila' && b.partes[i][0]) c.ata.push(b.partes[i][0].que); return; } son += q.ancho * q.alto; for (const x of b.partes[i]) hay += casillas(x.que).celdas.length * Math.max(0.35, x.n / montonDe(x.que)); }); c.llena[k] = Math.min(1, hay / son); } return (this.carga = c);
  }
  /** Sacarse la mochila para abrirla: cuál, por dónde va (0 puesta, 1 abierta en el suelo) y si va para abierta. */ private busca = { de: null as Colgado | null, k: 0, abre: false };
  /** Si está parado, tranquilo y con algo colgado, empieza a sacárselo. Devuelve cuántos segundos tarda; 0 si se abre sin más. */
  abrirMochila(j: Juego): number { const B = this.busca, p = j.persona, k = j.inv.puestas.map((b) => donde(b.clave)), de = k.includes('mochila') ? 'mochila' : k.includes('bolsa') ? 'bolsa' : null; if (!de || !this.libre(j) || p.alto > 0.05 || this.hondo > 0.1 || Math.hypot(p.ve, p.vs) > 0.4) return 0; if (B.de !== de) B.k = 0; B.de = de; B.abre = true; return ABRIR.abre * (1 - B.k); }
  cerrarMochila() { this.busca.abre = false; }
  /** Nada le impide usar las dos manos en eso. */ libre(j: Juego): boolean { const p = j.persona; return !j.accion && !p.nada && !p.vuela && !p.prepara && !p.sentado && !p.sale && !j.duerme && !j.echado && !j.muerto && j.pide.rumbo === null && j.usa === null && !j.consume && !this.tumba && !this.echado && this.nado < 0.05; }
  /** Avanza eso y pone el cuerpo. Si lo interrumpen, vuelve a la espalda enseguida mientras hace otra cosa. */
  private sacarla(j: Juego, dt: number, f: Figura, en: Lugar, reloj: number): boolean {
    const B = this.busca; if (!B.de) { f.viaje = null; return false; } if (!j.inv.puestas.some((b) => donde(b.clave) === B.de)) { B.de = null; f.viaje = null; return false; }
    const libre = this.libre(j); if (!libre) B.abre = false; B.k = Math.min(1, B.k + (B.abre ? dt / ABRIR.abre : -dt / (libre ? ABRIR.cierra : ABRIR.apuro))); if (B.k <= 0) { B.k = 0; B.de = null; f.viaje = null; return false; } f.viaje = { de: B.de, w: viajeBolsa(B.k) }; if (!libre) return false;
    const c = f.colgada(B.de); sacarBolsa(f.postura, f.K, f.pasos, en, B.k, c.p, c.alto, B.de === 'mochila', reloj); return true;
  }
  /** Lo que hay que saber del trabajo para ponerle las manos: dónde queda lo que toca, y qué tamaño tiene. */
  private gesto(j: Juego, a: Accion, k: number, en: Lugar, reloj: number): Gesto {
    const p = en.adentro(new THREE.Vector3(a.este, this.altura(a.este, a.sur), a.sur)), g: Gesto = { que: a.que, cosa: a.cosa, k, dura: a.total / TICKS, punto: p, alto: 0, ancho: 0, ocupa: !!this.lleva, quieto: this.plantado, arriba: !!this.arriba, lleva: a.lleva ? [a.lleva] : [], pieza: null, reloj, sigue: (x) => { const D = this.doblado; if (D.tanda !== this.tanda) Object.assign(D, { tanda: this.tanda, x, v: 0 }); else for (let q = Math.min(this.paso, 0.2); q > 0; q -= 0.01) { const h = Math.min(q, 0.01); D.v += ((x - D.x) * 100 - 20 * D.v) * h; D.x += D.v * h; } return D.x; } };
    if (this.pieza) { const x = this.pieza, i = new THREE.Matrix4().compose(en.o, en.giro, UNO).invert(); g.pieza = { ...x, m: i.clone().multiply(x.m), fin: i.multiply(x.fin) }; }
    const acercar = (d: number) => { const l = Math.hypot(p.x, p.z) || 1, q = Math.max(0.3, l - d) / l; p.x *= q; p.z *= q; };
    if ((a.que === 'juntar' || a.que === 'golpe') && a.id !== undefined) {
      const clave = `${a.cosa}:${a.zona}:${a.id}`; if (clave !== this.buscada.clave) { const [x, y] = a.zona!.split(',').map(Number); this.buscada = { clave, cosa: j.mundo.zona(x, y)[a.cosa as 'arboles'].find((q) => q.id === a.id) }; } const c = this.buscada.cosa, t = c?.escala ?? 1;
      if (a.que === 'golpe') { const arbol = a.cosa === 'arboles'; g.ancho = arbol ? (c?.radio ?? 0.2) * 0.92 : 0.07; p.y += arbol ? 0.72 : 0.24; }
      else if (a.cosa === 'arbustos') { acercar(mundo.arbusto.copa * t * 0.62); p.y += 0.44 * t; g.ancho = 0.3; } else if (a.cosa === 'juncos') { acercar(0.08); p.y += 0.42; g.ancho = 0.2; } else if (a.cosa === 'piedras') { { const b = c && hastaElBorde(c as Piedra, en.o.x, en.o.z); acercar(b ? Math.max(0, Math.hypot(p.x, p.z) - b - 0.04) : 0); } p.y += Math.min(0.3, 0.16 * t); } else p.y += 0.06;
    } else if (a.que === 'agarrar') p.y += 0.12; else if (a.que === 'comer') g.lleva = [a.cosa!]; else if (a.que === 'lena') g.lleva = [a.cosa!]; else if (a.que === 'fabricar') g.lleva = this.usaria(j, a);
    else if (a.que === 'beber') { const x = a.este - en.o.x, z = a.sur - en.o.z, l = Math.hypot(x, z) || 1; let d = 0.38; while (d < Math.min(1.1, l) && this.altura(en.o.x + (x / l) * d, en.o.z + (z / l) * d) > -0.05) d += 0.04; en.adentro(p.set(en.o.x + (x / l) * d, 0, en.o.z + (z / l) * d)); p.x = 0; }
    return g;
  }
  /** Con qué está trabajando: de cada cosa que pide la receta, lo que gastaría de lo que lleva. */
  private usaria(j: Juego, a: Accion): string[] { const costo = a.remienda !== undefined ? tipoBolsa(a.cosa!).remienda!.costo : receta(a.cosa!).costo; return Object.keys(costo).map((q) => cualUsa(j.inv, q, j.mano) ?? sirven(q)[0]); }
  /** El instante en que el filo toca, y ahí saltan las astillas; o en que las manos entran al agua. */
  private avisarGolpe(j: Juego, a: Accion | null, k: number, g: Gesto | null, en: Lugar) {
    this.hachazo = null; if (g && a!.que === 'beber' && ((this.antesK < 0.3 && k >= 0.3) || (this.antesK < 0.44 && k >= 0.44 && k < 0.6))) { const q = en.afuera(V.copy(g.punto)); this.enAgua.golpes.push({ x: q.x, z: q.z, fuerza: 0.1 }); } const pega = g && a!.que === 'golpe' && g.ancho > 0 && this.antesK < GOLPE && k >= GOLPE && k < GOLPE + 0.2; this.antesK = g ? k : 0; if (!pega) return;
    const p = en.afuera(V.copy(g.punto).add(V2.set(-0.82 * g.ancho, 0, -0.57 * g.ancho))), m = j.persona.mira; this.hachazo = { este: p.x, alto: p.y, sur: p.z, ve: -Math.sin(m) - Math.cos(m) * 0.8, vs: -Math.cos(m) + Math.sin(m) * 0.8, cosa: a!.cosa!, zona: a!.zona!, id: a!.id! };
  }
  /** El viento que le mueve el pelo: el mismo que mueve las plantas, que viene en ráfagas. */
  private respirar(_dt: number, j: Juego, _ve: number, _vs: number, reloj: number) {
    const { x, z } = this.lugar, r = 0.55 + 0.45 * Math.sin(reloj * 0.42 - x * 0.09 - z * 0.06), v = 0.5 + 1.9 * r * r; Object.assign(this.aire, { e: v * 0.83, s: v * 0.55, mojado: this.mojado.alto > 1.45 ? Math.min(1, this.mojado.queda * 1.4) * (1 - 0.55 * this.ademanes.escurrido) : 0, junta: this.ademanes.junta.k > 0.01 ? this.ademanes.junta : null, agua: this.hondo > 0.2, reloj }); void j;
  }
  /** Cómo quedó marcado un pie: justo donde se apoyó, que es donde se queda quieto hasta que se levanta. */
  private pisada(q: Pie, fuerza: number): Pisada {
    const h = q.huella, v = Math.hypot(this.enAgua.ve, this.enAgua.vs), pierna = this.pasos.m; return { x: h.punto.x, y: h.punto.y, z: h.punto.z, normal: h.normal, rumbo: h.rumbo, lado: q.lado, largo: (pierna.bola - pierna.talon) * 1.62, fuerza, corre: this.pasos.corre, arrastra: Math.min(1, Math.max(0, this.frena - 3) / 5 + Math.max(0, v - 4.5) * 0.18), duro: !!this.arriba || h.punto.y > this.altura(h.punto.x, h.punto.z) + 0.05 };
  }
  /** Cuánto mide, en metros. */ get estatura(): number { return this.figura.K.alto * 2.05; } /** Cuánto corre, de 0 a 1. */ get corre(): number { return this.pasos.corre; }
  /** Los pies quietos en el piso, si está parado: ahí se le junta el agua que baja. */
  plantados(): Pisada[] { return this.quieta && Math.hypot(this.enAgua.ve, this.enAgua.vs) < 0.05 ? this.pasos.pies.filter((q) => q.apoyado).map((q) => this.pisada(q, 1)) : []; } private quieta = false;
  /** El agua que gotea del cuerpo mojado: de las puntas del pelo, las manos, la ropa y las rodillas. */
  chorrear(dt: number, x: Escurre): Gotita[] {
    this.chorro += dt * Math.min(16, x.gotea * GOTAS_POR_PIE); const l: Gotita[] = [], { ve, vs } = this.enAgua, pelo = x.empapado / Math.max(0.01, x.empapado + x.piel), { K, en } = this.figura, az = (a: number) => (Math.random() - 0.5) * a;
    while (this.chorro > 1) { this.chorro--; const p = new THREE.Vector3(), w = new THREE.Vector3(); if (Math.random() < pelo) this.figura.pelo.punta(p, w); else { const n = K.nudos[GOTEAN[Math.floor(Math.random() * GOTEAN.length)]]; en.afuera(p.copy(n.p).add(V.set(az(0.1), -0.05, az(0.1)))); if (p.y - this.lugar.y > x.piel * 0.2 + 0.5) continue; } l.push({ x: p.x, y: p.y, z: p.z, vx: ve * 0.8 + az(0.1), vy: -0.1, vz: vs * 0.8 + az(0.1), r: 0.006 + Math.random() * 0.005 }); }
    return l;
  } private chorro = 0;
  /** Cuánto está frenando o torciendo, en metros por segundo cada segundo. */ private frena = 0; private veAntes = [0, 0];
  /** Pasa de caminar a nadar y al revés, lleva la cuenta de las brazadas y anota dónde se golpea el agua. */
  private nadar(p: Persona, dt: number, y: number, ve: number, vs: number) {
    this.pisadas.length = 0; this.frena = va(this.frena, dt > 0 ? Math.hypot(ve - this.veAntes[0], vs - this.veAntes[1]) / dt : 0, dt, 12); this.veAntes = [ve, vs]; const v = Math.hypot(ve, vs), A = this.enAgua, m = p.mira, n = this.nada, mide = this.figura.K.alto; A.golpes.length = 0;
    this.nado = va(this.nado, p.nada ? 1 : 0, dt, 4.5); if (this.nado < 0.002) this.nado = 0;
    // De frente, despacio o normal nada pecho y rápido, crol. Mirando para otro lado queda más derecho: de costado tira con un brazo y tijeretea; para atrás se recuesta, patalea y rema con las manos.
    const frente = ve * Math.sin(m) + vs * Math.cos(m); n.estira = va(n.estira, p.nada ? THREE.MathUtils.smoothstep(frente, 0.2, 0.7) : 0, dt, 3.5); if (n.estira < 0.002) n.estira = 0; n.crol = va(n.crol, frente > (n.crol > 0.5 ? 1.35 : 1.5) ? 1 : 0, dt, 2.5); if (n.crol < 0.002) n.crol = 0; if (n.crol > 0.998) n.crol = 1;
    const costado = ve * Math.cos(m) - vs * Math.sin(m), k = p.nada ? 1 : 0; n.lado = va(n.lado, k * THREE.MathUtils.clamp(costado / 0.6, -1, 1), dt, 4); n.atras = va(n.atras, k * THREE.MathUtils.smoothstep(-frente, 0.1, 0.45), dt, 4);
    const antes = n.brazada; n.brazada = (n.brazada + dt * (0.4 + 0.17 * v)) % 1; const paso = (w: number) => (antes < w && n.brazada >= w) || (n.brazada < antes && (antes < w || n.brazada >= w)), golpe = (x: number, z: number, fuerza: number) => A.golpes.push({ x: p.este + Math.sin(m) * z + Math.cos(m) * x, z: p.sur + Math.cos(m) * z - Math.sin(m) * x, fuerza });
    if (this.nado > 0.6 && n.estira > 0.5) {
      if (n.crol > 0.5) { for (const [i, l] of [[0, -1], [1, 1]]) if (paso((1 - i * 0.5) % 1 || 0.001)) golpe(l * 0.17, 0.75, 0.24); for (let q = 0; q < 6; q++) if (paso((q + 0.5) / 6)) golpe(q % 2 ? 0.1 : -0.1, -0.35 - mide * 0.9, 0.12 + v * 0.03); }
      else { if (paso(0.2)) for (const l of [-1, 1]) golpe(l * 0.4, 0.6, 0.16); if (paso(0.6)) for (const l of [-1, 1]) golpe(l * 0.3, -1.1, 0.2 + v * 0.1); }
    } else if (this.nado > 0.6 && paso(0.5)) golpe(0, 0, 0.2);
    // Cada pie golpea al entrar al agua y otra vez, más flojo, al salir.
    this.pasos.pies.forEach((q, i) => { const cambio = q.apoyado !== this.antesPies[i]; this.antesPies[i] = q.apoyado; if (cambio && q.apoyado && this.nado < 0.1 && !p.vuela && !this.brinco.trepaba) this.pisadas.push(this.pisada(q, 1)); if (cambio && this.nado < 0.4 && q.huella.punto.y < -0.03 && v > 0.3) A.golpes.push({ x: q.tobillo.x, z: q.tobillo.z, fuerza: Math.min(1, (q.apoyado ? 0.16 : 0.08) + v * 0.09) }); });
    this.quieta = this.nado < 0.1 && !p.vuela && !p.sentado && !this.brinco.trepaba && this.echado < 0.01 && this.tumba < 0.01;
    if (p.chorrea && v > juego.persona.trotar[1] + 0.15 && !p.nada && !p.vuela && this.pisadas.length) this.salpica = this.pasos.pies[0].apoyado && !this.pasos.pies[1].apoyado ? 1 : -1;
    const c = this.cayo; if (c) { for (const q of this.pasos.pies) if (c.alto >= 0) { if (q.apoyado) this.pisadas.push(this.pisada(q, 1.35)); } else A.golpes.push({ x: q.huella.punto.x, z: q.huella.punto.z, fuerza: Math.min(1, 0.3 + c.fuerza * 0.2) }); }
    A.hondo = Math.max(0, -y); A.nado = this.nado; A.ve = ve; A.vs = vs;
  }
  /** Queda mojado hasta donde llegó el agua y gotea un rato. Cuánto le queda lo dice la partida: se seca de a poco, y al lado del fuego enseguida. */
  private heridas: Herida[] | undefined; private mojar(dt: number, hondo: number, queda: number, piel: Piel, heridas?: Herida[]) {
    const m = this.mojado, llega = this.nado > 0.5 ? 2.4 : hondo > 0.03 ? hondo + 0.06 : 0; m.afuera = hondo > 0.03 ? 0 : m.afuera + dt;
    if (llega >= m.alto || queda <= 0) { m.alto = llega; m.queda = llega ? Math.max(0.5, queda) : 0; } else m.queda = Math.min(1, queda * 1.3);
    U.uMojado.value.set(this.lugar.y, m.alto, Math.min(1, m.queda * 1.4)); ESTADO.uMoja.value.set(m.alto, Math.min(1, m.queda * 1.4)); ESTADO.uSucio.value.x = this.enAgua.suda;
    // El barro y el polvo cambian de a saltos en la simulación, y acá de a poco.
    const s = piel, u = ESTADO.uSucio.value, b = ESTADO.uBarro.value; u.y = va(u.y, s.polvo, dt, 1.5); b.set(va(b.x, s.barro[0], dt, 2), va(b.y, s.hasta[0], dt, 2), va(b.z, s.barro[1], dt, 2), va(b.w, s.hasta[1], dt, 2)); SOL.value.forEach((v, i) => v.set(s.rojo[i], s.bronce[i], s.pela[i])); if (heridas !== this.heridas) { this.heridas = heridas; ponerHeridas(heridas ?? [], this.figura.sexo); }
  }
  /** Los dos cuerpos, uno al lado del otro, para elegir. */
  mostrar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number, dt = 0.016) {
    this.parar(cuerpos, mira, reloj, dt);
  }
  /** Para sacarle el retrato: parado, tranquilo y con lo que lleva puesto, sin tocar por dónde venía pisando. El próximo cuadro lo vuelve a poner como estaba. */
  posar(puesto: string[], mira: number) {
    const f = this.figura, o = f.en.o, y = o.y, pasos = new Pasos({ altura: () => y } as Terreno, MEDIDAS[f.sexo].pierna); for (let i = 0; i < 30; i++) { pasos.actualizar(0.05, o.x, o.z, 0, 0, mira); f.viaje = null; f.lleva(puesto, this.carga ?? undefined); f.en.poner(pasos.cadera.x, y, pasos.cadera.z, mira); andar(f.postura, f.K, pasos, f.en, { reloj: 1, pulmon: 1, agitado: 0, tiembla: 0, encorva: 0, mareo: 0, rodillas: 0, ladea: 0, traba: 0, hondo: 0, lleva: false, ocupado: 0 }); Object.assign(this.aire, { e: 0, s: 0, mojado: 0, agua: false, reloj: 1, junta: null }); f.armar(0.05, this.aire); }
    for (const m of this.enLaMano.values()) m.visible = false; return f;
  }
  private parar(cuerpos: { sexo: Sexo; este: number; sur: number }[], mira: number, reloj: number, dt: number) {
    cuerpos.forEach((c, i) => { const f = this.figuras[c.sexo], y = this.altura(c.este, c.sur); f.visible = true; f.lleva([]); f.pasos.actualizar(dt, c.este, c.sur, 0, 0, mira); f.en.poner(f.pasos.cadera.x, y, f.pasos.cadera.z, mira); andar(f.postura, f.K, f.pasos, f.en, { reloj: reloj + i * 7.3, pulmon: reloj * 1.7 + i, agitado: 0, tiembla: 0, encorva: 0, mareo: 0, rodillas: 0, ladea: 0, traba: 0, hondo: 0, lleva: false, ocupado: 0 }); this.lugar.set(c.este, y, c.sur); Object.assign(this.aire, { e: 0.9, s: 0.5, mojado: 0, agua: false, reloj, junta: null }); f.armar(dt, this.aire); });
  }
}
