import * as THREE from 'three';
import { alToque, toqueDe } from '../sim/bordes';
import type { Mundo } from '../sim/mundo';
import { type Arriba, piedrasBajas } from '../sim/relieve';
import type { Pierna } from './cuerpo';

/**
 * Los pasos: dónde se apoya cada pie y cuándo se levanta. No mueve al personaje: mira por dónde va y le pone los pies debajo.
 * Un pie apoyado queda clavado en un punto del mundo y el cuerpo le pasa por encima: apoya el talón, después toda la planta, y se va por la punta.
 * El que está en el aire apunta a donde va a estar el cuerpo cuando le toque apoyar. Así el paso mide lo que de verdad se avanza y nada patina.
 */
const ARRIBA = new THREE.Vector3(0, 1, 0);
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), suave = THREE.MathUtils.smoothstep, mezcla = THREE.MathUtils.lerp, vuelta = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Un lugar para apoyar: el punto del suelo bajo el tobillo, cómo está inclinado y hacia dónde mira el pie. */
interface Huella { punto: THREE.Vector3; normal: THREE.Vector3; rumbo: number; /** Si hay un tronco caído al lado: arriba (0) o de qué costado (-1 o 1). */ lado: number | null; /** La piedra chica que está pisando. */ roca: Arriba | null }
export interface Pie {
  readonly lado: -1 | 1; apoyado: boolean; huella: Huella; /** Dónde va a pisar. */ meta: Huella; /** Positivo: talón arriba. Negativo: punta arriba. */ cabeceo: number;
  /** Adónde apunta, antes de esquivar nada, y cuánto lo corrió lo que había en el piso. */ busca: THREE.Vector2; /** Cuánto se abre para no caer encima del otro. */ abre: number; desvio: THREE.Vector2;
  /** De dónde salió, cuánto del vuelo hizo (de 0 a 1) y hace cuánto que apoyó. */ sale: Huella & { tobillo: THREE.Vector3; cabeceo: number }; vuelo: number; /** Cuánto se levanta para no llevarse nada por delante. Nunca de golpe, aunque cambie a mitad de camino dónde va a pisar. */ salva: number; /** De 0 a 1: si es el primer paso, que sale con decisión hacia adelante. */ arranca: number; /** Ya está abajo, esperando que el cuerpo termine de bajar de un tronco. */ cuelga: boolean; /** No pudo ir tan rápido como hacía falta: llega un poco después, frenando. */ tarde?: boolean; hace: number; /** De 0 a 1: cuánto está plantado. Cambia de a poco, para que el cuerpo no salte cuando un pie se levanta a mitad de un trabajo. */ firme: number;
  /** Lo que se dibuja: el tobillo en el mundo y cómo está girado el pie. */ tobillo: THREE.Vector3; giro: THREE.Quaternion;
}
export interface Terreno { altura: (e: number, s: number) => number; /** Lo que no se puede pisar, como círculos. */ duros?: (e: number, s: number, radio: number, hacer: (este: number, sur: number, r: number) => void) => void; /** Cuánta planta hay que apartar ahí, de 0 a 1. */ maleza?: (e: number, s: number) => number; /** Los troncos caídos: ver `Mundo.troncos`. */ troncos?: (e: number, s: number, margen: number, hacer: (cruza: number, ne: number, ns: number, ancho: number, arriba: number, queda: number) => void) => void; /** Las piedras chicas: ver `piedrasBajas`. */ piedras?: (e: number, s: number, margen: number, hacer: (a: Arriba, borde: number) => void) => void; /** Arriba de algo, el lugar firme más cercano a ese punto. */ firme?: (e: number, s: number) => [number, number] | null }

/** El suelo de verdad de un mundo, con todo lo que tienen que saber los pies: lo que no se pisa, y los troncos y las piedras chicas que se pasan por arriba. */
export const sueloDe = (mundo: () => Mundo, altura = (e: number, s: number) => mundo().altura(e, s)): Terreno => ({ altura, duros: (e, s, d, f) => mundo().duros(e, s, d, f, 0, 0, false), piedras: (e, s, m, f) => piedrasBajas(mundo(), e, s, m, f), troncos: (e, s, m, f) => mundo().troncos(e, s, m, f), maleza: (e, s) => mundo().maleza(e, s) });
const huella = (): Huella => ({ punto: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), rumbo: 0, lado: null, roca: null });
const copiar = (a: Huella, b: Huella) => { a.punto.copy(b.punto); a.normal.copy(b.normal); a.rumbo = b.rumbo; a.lado = b.lado; a.roca = b.roca; };
const pie = (lado: -1 | 1): Pie => ({ lado, apoyado: true, huella: huella(), meta: huella(), busca: new THREE.Vector2(), abre: 0, desvio: new THREE.Vector2(), cabeceo: 0, sale: { ...huella(), tobillo: new THREE.Vector3(), cabeceo: 0 }, vuelo: 0, salva: 0, arranca: 0, cuelga: false, hace: 9, firme: 1, tobillo: new THREE.Vector3(), giro: new THREE.Quaternion() });
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), DE = new THREE.Vector3();
const acostado = (h: Huella, q: THREE.Quaternion) => q.setFromUnitVectors(ARRIBA, h.normal).multiply(Q2.setFromAxisAngle(ARRIBA, h.rumbo));
/** Con el talón levantado gira sobre la punta; con la punta levantada, sobre el talón. Lo que toca el suelo no se mueve. */
export function apoyar(m: Pierna, h: Huella, cabeceo: number, tobillo: THREE.Vector3, giro: THREE.Quaternion) {
  const z = cabeceo >= 0 ? m.bola : m.talon; acostado(h, giro); V.set(0, 0, z).applyQuaternion(giro); giro.multiply(Q2.setFromAxisAngle(X, cabeceo)); W.set(0, m.tobillo, -z).applyQuaternion(giro); tobillo.copy(h.punto).add(V).add(W);
}

export class Pasos {
  readonly pies: [Pie, Pie] = [pie(-1), pie(1)];
  /** La cadera, en el mundo. */ readonly cadera = new THREE.Vector3();
  /** Velocidad que se ve, cuánto camina (0 a 1) y cuánto corre (0 a 1). */ rapidez = 0; anda = 0; corre = 0;
  /** Qué pierna va adelante: 1 la primera, -1 la segunda. Los brazos van al revés. */ tijera = 0;
  /** Sobre qué pie está el peso, de -1 a 1. */ peso = 0;
  /** Hacia dónde va, visto desde el cuerpo. */ frente = 1; costado = 0;
  private vel = new THREE.Vector2(); private dir = new THREE.Vector2(0, 1); private antes = new THREE.Vector2(); private mira = 0; private listo = false; private largo = 1; private apoyo = 0.6; private contacto = 0.4;
  /** Lo que da la pierna sin estirarla del todo, y cuánto más larga o más corta es que la de referencia. */ private pierna: number; private tranco: number;
  /** "m" son las medidas de la pierna, en metros: el talón y la bola del pie se cuentan desde el tobillo. */
  constructor(private suelo: Terreno, readonly m: Pierna) { this.pierna = (m.muslo + m.canilla) * 0.996; this.tranco = (m.muslo + m.canilla) / 0.886; }

  /** "ve" y "vs" es la velocidad con que de verdad se mueve, en metros por segundo. "agua" es cuánto cuesta el paso, por el agua o por las plantas: de 0 a 1, levanta más los pies. */
  actualizar(dt: number, e: number, s: number, ve: number, vs: number, mira: number, agua = 0) {
    if (!this.listo || Math.hypot(e - this.antes.x, s - this.antes.y) > 1.5 + 8 * dt) { this.parar(e, s, mira); }
    // El primer cuadro llega sin que haya pasado tiempo: no hay nada que mover, y dividir por cero rompería el cuerpo para siempre.
    if (!(dt > 0)) return;
    // Con pocos cuadros por segundo, cada uno se hace en partes: si no, los pasos rápidos saldrían a los saltos.
    const n = entre(Math.ceil(dt / 0.018), 1, 6), e0 = this.antes.x, s0 = this.antes.y, m0 = this.mira, dm = vuelta(mira - m0), h = Math.min(dt, 0.12) / n;
    for (let i = 1; i <= n; i++) { const k = i / n; this.parte(h, mezcla(e0, e, k), mezcla(s0, s, k), ve, vs, m0 + dm * k, agua); }
    this.antes.set(e, s); this.mira = mira;
  }
  /** Dónde quedaría un pie plantado para trabajar: corrido hacia la izquierda y hacia adelante de donde está parado, abierto y con el talón levantado. Mover el talón no mueve la punta. */
/** Para dónde miraba al plantar los pies: aunque el cuerpo siga girando un poco, los pies no giran por el suelo. */ fija: number | null = null;
  plantar(p: Pie, x: number, z: number, mira: number, abre: number, talon: number, tobillo: THREE.Vector3, giro: THREE.Quaternion) { const h = p.huella.punto, g = this.fija ?? mira, c = Math.cos(g), s = Math.sin(g); this.pisar(this.prueba, h.x + c * x + s * z, h.z - s * x + c * z, p.huella.rumbo + abre); apoyar(this.m, this.prueba, talon, tobillo, giro); }
  /** Se lo pierde de vista: estaba en el aire, trepando o cambió de piso. La próxima vez aparece parado donde esté. */
  soltar() { this.listo = false; }
  /** Vuelve a tocar el suelo. Si venía rápido, cae sobre un pie y sigue de largo, sin frenar para acomodarse. */
  caer(e: number, s: number, ve: number, vs: number, mira: number, delante: 0 | 1, donde?: THREE.Vector3[]) {
    this.parar(e, s, mira); const v = Math.hypot(ve, vs);
    // Cada pie apoya justo donde venía cayendo: no se corre al tocar el suelo.
    if (donde) this.pies.forEach((p, i) => { const d = donde[i], x = d.x - e, z = d.z - s, k = Math.min(1, 0.55 * this.tranco / Math.max(0.01, Math.hypot(x, z))); this.pisar(p.huella, e + x * k, s + z * k, p.huella.rumbo, this.planta); apoyar(this.m, p.huella, 0, p.tobillo, p.giro); p.hace = 0; });
    if (v < 0.8) return; this.vel.set(ve, vs); this.rapidez = this.lenta = v; this.dir.copy(this.vel).divideScalar(v); this.anda = Math.min(1, v / 1.3); this.corre = suave(v, 2.1, 4.9); const giro = Math.atan2(this.dir.x, this.dir.y) - mira; this.frente = Math.cos(giro); this.costado = Math.sin(giro);
    const a = this.pies[delante], b = this.pies[1 - delante], c = 0.3 * this.tranco; if (!donde) this.pisar(a.huella, a.huella.punto.x + this.dir.x * c, a.huella.punto.z + this.dir.y * c, a.huella.rumbo); apoyar(this.m, a.huella, 0, a.tobillo, a.giro); a.hace = 0;
    if (!donde) this.pisar(b.huella, b.huella.punto.x - this.dir.x * c, b.huella.punto.z - this.dir.y * c, b.huella.rumbo); apoyar(this.m, b.huella, 0.6, b.tobillo, b.giro); if (donde) b.tobillo.y = Math.max(b.tobillo.y, donde[1 - delante].y); b.apoyado = false; b.vuelo = 0.3; b.arranca = 0; copiar(b.sale, b.huella); b.sale.tobillo.copy(b.tobillo); b.sale.cabeceo = b.cabeceo = 0.6; b.busca.set(e, s); copiar(b.meta, b.huella);
  }
  /** Aparece quieto, con los dos pies debajo. */
  private parar(e: number, s: number, mira: number) {
    this.antes.set(e, s); this.mira = mira; this.vel.set(0, 0); this.rapidez = this.peso = this.tijera = 0; this.dir.set(Math.sin(mira), Math.cos(mira)); this.frente = 1; this.costado = 0;
    this.planta = null; for (const p of this.pies) p.apoyado = false; this.decidir(e, s, true); for (const p of this.pies) { this.pisar(p.huella, e + Math.cos(mira) * p.lado * 0.105, s - Math.sin(mira) * p.lado * 0.105, mira + p.lado * 0.1, this.planta); p.apoyado = true; p.cabeceo = 0; p.hace = 9; p.desvio.set(0, 0); apoyar(this.m, p.huella, 0, p.tobillo, p.giro); } this.corrido.set(0, 0); this.demora.set(0, 0); this.lenta = 0;
    this.salta = false; this.cae = this.subido = 0; this.piso = this.suelo.altura(e, s); this.alza = Math.max(0, Math.min(...this.pies.map((p) => p.huella.punto.y)) - this.suelo.altura(e, s)); this.cadera.set(e, this.suelo.altura(e, s) + this.alza + (this.pierna + this.m.tobillo) * 0.995, s); this.listo = true;
  }
  /** Busca dónde poner el pie: afuera de troncos y piedras, a la altura del suelo y acostado sobre la pendiente. "lado": de qué costado de un tronco caído ya decidió apoyar. */
  /** La altura de lo que pisaría justo ahí: el suelo, o la piedra chica que haya. */
  altoEn(x: number, z: number): number { const q = this.pisar(this.prueba, x, z, 0).punto; return Math.hypot(q.x - x, q.z - z) < 0.12 ? q.y : -9; }
  private pisar(h: Huella, e: number, s: number, rumbo: number, lado: number | null = null, /** La piedra que ya había elegido, y la que está pisando el otro pie. */ roca: Arriba | null = null, otra: Arriba | null = null): Huella {
    const f = this.suelo.firme?.(e, s); if (f) [e, s] = f;
    let arriba = -1e9; this.suelo.duros?.(e, s, 0.09, (x, y, r) => { const dx = e - x, dy = s - y, d = Math.hypot(dx, dy) || 1; if (d < r + 0.09) { e = x + (dx / d) * (r + 0.09); s = y + (dy / d) * (r + 0.09); } });
    // Un tronco caído se pisa bien arriba o se deja atrás: nunca se apoya en el costado, que resbala.
    h.lado = null; this.suelo.troncos?.(e, s, lado === null ? 0.17 : 0.4, (cruza, ne, ns, ancho, alto, queda) => { const l = lado ?? (!this.punta && queda > 0.25 && Math.abs(cruza) < ancho + 0.04 ? 0 : Math.sign(cruza) || 1), lomo = entre(cruza, -0.42 * ancho, 0.42 * ancho), corre = l ? Math.max(0, ancho + 0.17 - cruza * l) * l : lomo - cruza; e += ne * corre; s += ns * corre; h.lado = l; if (!l) arriba = alto - ancho + Math.sqrt(ancho * ancho - lomo * lomo); });
    // Una piedra chica se pisa arriba: si el pie iba a caer justo antes o justo después, el paso se acorta o se alarga un poco para usarla. El otro pie ya no: cae afuera.
    h.roca = null; this.suelo.piedras?.(e, s, 0.36, (a, borde) => {
      let x = e, z = s, sube = a.apoyo(e, s) !== null; if (!sube) { [x, z] = a.firme(e, s); const dx = x - e, dz = z - s, anda = this.anda > 0.4, largo = Math.abs(dx * this.dir.x + dz * this.dir.y), costado = Math.abs(dx * this.dir.y - dz * this.dir.x); sube = anda ? otra !== a && costado < 0.08 && largo < (roca === a ? 0.32 : 0.21) : Math.hypot(dx, dz) < 0.04; }
      if (sube) { e = x; s = z; arriba = Math.max(arriba, a.apoyo(e, s) ?? a.cima); h.roca = a; } else if (borde < 0.09) toqueDe(a.piedra!, e, s, 0.09, (x, y, r) => { const dx = e - x, dy = s - y, d = Math.hypot(dx, dy) || 1; if (d < r + 0.09) { e = x + (dx / d) * (r + 0.09); s = y + (dy / d) * (r + 0.09); } });
    });
    const a = this.suelo.altura, d = 0.13; h.normal.set(a(e - d, s) - a(e + d, s), 2 * d, a(e, s - d) - a(e, s + d)).normalize(); const plano = Math.hypot(h.normal.x, h.normal.z), sobra = plano > 0.57 ? Math.min(0.12, (plano / h.normal.y - 0.695) * 0.1) : 0; /* más empinado de lo que dobla el tobillo: apoya solo la punta o el talón */ if (plano > 0.57) h.normal.set((h.normal.x / plano) * 0.57, 0.82, (h.normal.z / plano) * 0.57).normalize();
    h.punto.set(e, Math.max(arriba, a(e, s)) + sobra, s); h.rumbo = rumbo; return h;
  }
  /** Cuánto tiene que subir un pie en el aire para no patear un tronco, si va de un lado al otro. Al que se acomoda de un mismo lado no le hace falta. */
  private salva(e: number, s: number, de: THREE.Vector3, a: THREE.Vector3): number { let k = 0; this.suelo.troncos?.(e, s, 0.36, (cruza, ne, ns, ancho, arriba, queda) => { const c1 = cruza + (de.x - e) * ne + (de.z - s) * ns, c2 = cruza + (a.x - e) * ne + (a.z - s) * ns; if (c1 * c2 > 0 && Math.min(Math.abs(c1), Math.abs(c2)) > ancho) return; k = Math.max(k, (arriba + 0.03 - this.suelo.altura(e, s)) * (1 - suave(Math.abs(cruza), ancho + 0.14, ancho + 0.36)) * suave(queda, 0, 0.12)); });
    this.suelo.piedras?.(e, s, 0.2, (r, borde) => { const x = a.x - de.x, z = a.z - de.z, l = Math.hypot(x, z) || 1; if (alToque(r.piedra!, de.x, de.z, x / l, z / l, l) !== null) k = Math.max(k, (r.cima + 0.03 - this.suelo.altura(e, s)) * (1 - suave(borde, 0.03, 0.2))); }); return k; }
  /** Cuánto sube el cuerpo al pasar por arriba de un tronco: de a poco, desde antes de llegar. */
  private lomo(e: number, s: number): number { let k = 0; const margen = 0.62 + 0.1 * this.rapidez; this.suelo.troncos?.(e, s, margen, (cruza, _ne, _ns, ancho, arriba, queda) => { k = Math.max(k, (arriba - this.suelo.altura(e, s)) * 0.9 * (1 - suave(Math.abs(cruza), 0.04, ancho + margen)) * suave(queda, 0, 0.3)); });
    this.suelo.piedras?.(e, s, margen, (a, borde) => { const x = a.este - e, z = a.sur - s, costado = Math.abs(x * this.dir.y - z * this.dir.x) - (Math.hypot(x, z) - borde); k = Math.max(k, (a.cima - this.suelo.altura(e, s)) * 0.9 * (1 - suave(borde, 0.04, margen)) * (1 - suave(costado, 0, 0.2) * Math.min(1, this.anda * 2))); }); return k; }
  private prueba = huella();
  /** La velocidad que ya tomó el peso del cuerpo, y cuánto quedó atrás al arrancar. */ private lenta = 0; private demora = new THREE.Vector2();
  /** Si esa pisada está arriba de algo, y no en el suelo. */
  private encima(h: Huella) { return h.punto.y > this.suelo.altura(h.punto.x, h.punto.z) + 0.05; }
  /** Quieto al lado de un tronco, el cuerpo decide una sola vez dónde se para, y los dos pies le hacen caso: arriba (0) o de qué costado (-1 o 1). Si cada pie eligiera por su cuenta, quedaría despatarrado o cambiando de idea. */ private planta: number | null = null; /** El cuerpo quedó pasando la punta de un tronco: ahí ningún pie se sube. */ private punta = false;
  private decidir(e: number, s: number, quieto: boolean) { let l: number | null = null; this.punta = quieto; if (quieto) this.suelo.troncos?.(e, s, 0.4, (cruza, ne, ns, ancho, _alto, queda) => { this.punta = false; const ya = queda < 0.2 || this.planta === null && Math.abs(cruza) > 0.5 * ancho && this.pies.some((p) => p.apoyado && (cruza + (p.huella.punto.x - e) * ne + (p.huella.punto.z - s) * ns) * Math.sign(cruza) > ancho + 0.1); l = !ya && Math.abs(cruza) < ancho + (this.planta === 0 ? 0.16 : this.planta === null ? 0.1 : -0.5 * ancho) ? 0 : Math.sign(cruza); }); this.planta = l; }
  /** Cuánto se corre el cuerpo para quedar sobre los pies, cuando algo del piso los corrió a ellos. */ private corrido = new THREE.Vector2();
  /** Por dónde va el paso de un pie, de 0 a 1: apoya en 0 y el otro apoya en 0,5. */
  private fase(p: Pie): number { return p.apoyado ? entre(this.avance(p), 0, 1) * this.apoyo : this.apoyo + p.vuelo * (1 - this.apoyo); }
  private lugar = new THREE.Vector2();
  /** El lugar que le toca a un pie si el cuerpo está quieto ahí. */
  private debajo(p: Pie, e: number, s: number, mira: number) { const ancho = p.lado * (mezcla(0.105, 0.075, this.anda) + 0.055 * Math.abs(this.costado) * this.anda); return this.lugar.set(e + Math.cos(mira) * ancho, s - Math.sin(mira) * ancho); }
  /** Cuántos metros quedó corrido un pie hacia el lado del otro. */
  private cruzado(p: Pie, mira: number, donde = p.huella.punto) { const l = this.debajo(p, this.aqui.e, this.aqui.s, mira); return ((l.x - donde.x) * Math.cos(mira) - (l.y - donde.z) * Math.sin(mira)) * p.lado; }
  /** Cuánto va agachado, de 0 a 1: pasos más cortos y pegados al piso, y siempre con un pie apoyado. */ bajo = 0;
  /** El ritmo del cuerpo: la velocidad, pero sin sacudones. Al rozar algo o cambiar de rumbo, los brazos y el tronco no cambian de golpe. */ brio = 0;
  /** Está trabajando con los dos pies puestos: no los corre por poco. */ firmes = false; /** Todavía le falta acomodar algún pie. */ acomoda = false;
  private aqui = { e: 0, s: 0, mira: 0 };
  /** Cuánto del apoyo ya hizo: sale de cuánto le pasó el cuerpo por encima, no del reloj. */
  private avance(p: Pie): number { const l = this.debajo(p, this.aqui.e, this.aqui.s, this.aqui.mira); return ((l.x - p.huella.punto.x) * this.dir.x + (l.y - p.huella.punto.z) * this.dir.y + this.contacto * ADELANTE) / this.contacto; }

  private parte(dt: number, e: number, s: number, ve: number, vs: number, mira: number, agua: number) {
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)); Object.assign(this.aqui, { e, s, mira });
    this.vel.set(va(this.vel.x, ve, 20), va(this.vel.y, vs, 20)); const v = (this.rapidez = this.vel.length()); if (v > 0.15) this.dir.copy(this.vel).divideScalar(v);
    this.brio = va(this.brio, v, 9);
    // Al arrancar, el peso tarda un instante en ponerse en marcha: primero sale una pierna y la otra empuja. Si el cuerpo saliera de golpe, los dos pies quedarían atrás.
    this.lenta = Math.min(va(this.lenta, v, 7), v + 0.4); const atras0 = Math.min(0.24, 0.085 * Math.max(0, v - this.lenta)); const cede = atras0 > this.demora.length() ? 40 : 16; this.demora.set(va(this.demora.x, -this.dir.x * atras0, cede), va(this.demora.y, -this.dir.y * atras0, cede)); e += this.demora.x; s += this.demora.y; Object.assign(this.aqui, { e, s });
    const anda = (this.anda = Math.min(1, v / 1.3)), corre = (this.corre = suave(v, 2.1, 4.9)), giro = v > 0.15 ? Math.atan2(this.dir.x, this.dir.y) - mira : 0;
    this.frente = va(this.frente, Math.cos(giro), 16); this.costado = va(this.costado, Math.sin(giro), 16); const lateral = Math.abs(this.costado), atras = Math.max(0, -this.frente);
    // Cuesta arriba o cuesta abajo, pasos más cortos.
    const { altura } = this.suelo, dx = this.dir.x * 0.4, dy = this.dir.y * 0.4, cuesta = Math.min(0.5, Math.abs(altura(e + dx, s + dy) - altura(e - dx, s - dy)) / 0.8) * anda;
    // Más rápido: pasos más largos y más seguidos. El cuerpo pasa sobre el pie siempre más o menos lo mismo; lo que crece es el tramo en el aire.
    this.contacto = this.tranco * (mezcla(0.44, 0.94, anda) + 0.12 * suave(v, 1.4, 2)) * (1 - 0.5 * lateral) * (1 - 0.25 * atras) * (1 - 0.7 * cuesta) * (1 - 0.2 * this.bajo); const zancada = this.tranco * (0.62 + 0.88 * v - 0.04 * v * v) * (1 - 0.35 * lateral) * (1 - 0.15 * atras) * (1 - 0.35 * cuesta) * (1 - 0.16 * this.bajo);
    // Caminando, por rápido que vaya, siempre hay un pie en el suelo. Desde el trote, no.
    this.apoyo = entre(this.contacto / zancada, mezcla(0.24, 0.52, Math.max((1 - suave(v, 2.1, 2.7)) * suave(this.frente, 0.6, 0.95), this.bajo * (0.96 - 0.4 * suave(v, 1.8, 3.4)))), 0.64); this.largo = this.contacto / this.apoyo;
    this.acomoda = false; const [a, b] = this.pies, quieto = v < 0.35; this.decidir(e, s, quieto);
    // --- ¿Levanta alguno? ---
    // Quieto se compara con el lugar que de verdad puede pisar: si no, al lado de una piedra o un tronco no pararía de moverse.
    const falta = (p: Pie) => { const l = this.debajo(p, e, s, mira); if (quieto) { const q = this.pisar(this.prueba, l.x, l.y, mira, this.planta).punto; return Math.hypot(q.x - p.huella.punto.x, q.z - p.huella.punto.z); } return Math.hypot(l.x - p.huella.punto.x, l.y - p.huella.punto.z); }, torcido = (p: Pie) => Math.abs(vuelta(mira + p.lado * 0.1 - p.huella.rumbo));
    const orden = (quieto ? falta(a) >= falta(b) : this.avance(a) >= this.avance(b) - 0.02) ? [a, b] : [b, a];
    for (const p of orden) {
      if (!p.apoyado) continue; const otro = p === a ? b : a, lejos = falta(p); let sube = lejos > 0.68 * this.tranco;
      if (quieto) { const pide = lejos > (this.firmes ? 0.3 : 0.12) || torcido(p) > (this.firmes ? 1 : 0.5); if (pide) this.acomoda = true; sube ||= otro.apoyado && otro.hace > 0.05 && pide; }
      // Si la pierna ya no llega sin agacharse, por un giro o un arranque, ese pie sale antes.
      else sube ||= this.avance(p) >= 1 || (this.avance(p) > 0.4 && (!this.salta || otro.apoyado || otro.vuelo > 0.45) && p.hace > 0.05 && this.llega(p.tobillo, this.cadera.x, this.cadera.z, p, mira) < this.parado - 0.075) || (otro.apoyado && p.hace > 0.06 && (lejos > this.contacto * 0.72 || torcido(p) > 1.15 || (otro.hace > 1 && p.hace > 1)));
      // Con los dos pies plantados casi juntos no se camina: uno sale ya, sin esperar a quedar atrás. Y nunca salen los dos a la vez.
      if (!quieto && otro.apoyado && p.hace > Math.min(0.04, 0.09 / v) && v > 0.45 && Math.abs(this.avance(p) - this.avance(otro)) < 0.58 && this.avance(p) > 0.3) sube = true;
      // Si el cuerpo dobló y ese pie quedó del lado del otro, lo descruza en cuanto puede.
      if (!quieto && otro.apoyado && p.hace > 0.05 && this.cruzado(p, mira) > 0.16) sube = true;
      if (!quieto && !otro.apoyado && otro.vuelo < 0.32 && lejos < 0.8 * this.tranco) sube = false;
      // Ni se queda atornillado a un pozo del que la pierna ya no llega.
      if (!quieto && this.llega(p.tobillo, this.cadera.x, this.cadera.z, p, mira) < altura(e, s) + 0.6) sube = true;
      // Del tronco se baja empujando: el pie de arriba sale apenas el cuerpo lo pasó, antes de quedar en cuclillas.
      if (!quieto && this.encima(p.huella)) sube ||= this.avance(p) > 0.42 && p.hace > 0.05 && this.cadera.y - p.tobillo.y < 0.8 * this.pierna;
      if (quieto && this.planta && !otro.apoyado && otro.vuelo > 0.5 && p.hace > 0.05 && this.encima(p.huella) && this.cadera.y - p.tobillo.y < 0.5 * this.pierna) sube = true;
      if (!sube) continue;
      p.apoyado = p.tarde = false; p.vuelo = 0; p.arranca = otro.apoyado ? 1 - suave(this.lenta, 0.5, 1.5) : 0; copiar(p.sale, p.huella); p.sale.tobillo.copy(p.tobillo); p.sale.cabeceo = p.cabeceo; const l = this.debajo(p, e, s, mira); p.busca.copy(l); p.abre = 0; this.pisar(p.meta, l.x, l.y, mira, this.planta);
    }
    for (const p of this.pies) p.firme = entre(p.firme + (p.apoyado ? 1 : -1) * dt * 6, 0, 1);
    for (const p of this.pies) if (p.apoyado) this.apoyado(p, dt, mira, corre, quieto); else this.volando(p, p === a ? b : a, dt, e, s, mira, v, corre, agua);
    // Al frenar, el peso va sobre el pie que está apoyado, y recién con el otro en su lugar el cuerpo se le pone encima: como cualquiera al subirse a algo. Andando, solo acompaña a los pies que tuvieron que correrse.
    let cx = 0, cy = 0; const solo = a.apoyado !== b.apoyado; for (const p of this.pies) {
      let x = p.desvio.x, y = p.desvio.y, k = 0.5; if (quieto) { const l = this.debajo(p, e, s, mira), lx = l.x, ly = l.y; if (p.apoyado) { x = p.huella.punto.x - lx; y = p.huella.punto.z - ly; } else { const q = this.pisar(this.prueba, lx, ly, mira, this.planta).punto; x = q.x - lx; y = q.z - ly; } if (solo) k = p.apoyado ? 0.8 : 0.2; }
      cx += x * k; cy += y * k; }
    const c = Math.min(1, 0.34 / Math.max(0.001, Math.hypot(cx, cy))), pronto = quieto ? 11 : 9; { const x = va(this.corrido.x, cx * c, pronto) - this.corrido.x, y = va(this.corrido.y, cy * c, pronto) - this.corrido.y, f = Math.min(1, (1.8 * dt) / Math.max(1e-6, Math.hypot(x, y))); this.corrido.x += x * f; this.corrido.y += y * f; }
    this.colgar(dt, e, s, mira, corre, agua);
  }
  /** Cuánto levanta el talón un pie que quedó "x" metros atrás del cuerpo. Caminando para atrás pasa al revés: apoya primero la punta. */
  private talon(x: number) { return (0.78 + 0.22 * this.corre) * suave(x, 0.13, 0.56); }
  private apoyado(p: Pie, dt: number, mira: number, corre: number, quieto: boolean) {
    p.hace += dt; const h = p.huella, d = vuelta(mira + p.lado * 0.1 - h.rumbo);
    // Si el cuerpo giró mucho, el pie pivota sobre la punta, como cualquiera al darse vuelta: no queda atornillado al piso.
    if (Math.abs(d) > 0.45 && p.cabeceo > -0.01) { const z = this.m.bola; acostado(h, Q); V.set(0, 0, z).applyQuaternion(Q); h.punto.add(V); h.rumbo += Math.sign(d) * (Math.abs(d) - 0.45) * (1 - Math.exp(-dt * 11)); acostado(h, Q); h.punto.sub(V.set(0, 0, z).applyQuaternion(Q)); }
    const l = this.debajo(p, this.aqui.e, this.aqui.s, mira), x = (l.x - h.punto.x) * Math.sin(h.rumbo) + (l.y - h.punto.z) * Math.cos(h.rumbo);
    const baja = quieto ? 0.09 : entre((0.22 * this.contacto) / this.rapidez, 0.035, 0.11), golpe = Math.min(0, this.golpe(corre)) * Math.max(0, 1 - p.hace / baja);
    p.cabeceo += (this.talon(x) + golpe - p.cabeceo) * (1 - Math.exp(-dt * 45)); apoyar(this.m, h, p.cabeceo, p.tobillo, p.giro);
  }
  /** Con qué ángulo toca el suelo: de talón al caminar, casi plano al correr y de punta para atrás. */
  private golpe(corre: number) { return this.frente > 0 ? -mezcla(0.3, 0.05, corre) * this.frente * this.anda : this.talon(-this.contacto * ADELANTE * this.frente * this.anda); }
  /** Cuánto falta para que el cuerpo baje hasta donde ese pie llega al piso: al saltar un tronco, el pie no apoya antes. */
  private cayendo(p: Pie, otro: Pie, e: number, s: number, mira: number) { if (!this.salta || otro.apoyado) return 0; const falta = this.cadera.y - this.llega(V.copy(p.meta.punto).setY(p.meta.punto.y + this.m.tobillo), mezcla(e, p.meta.punto.x, 0.6), mezcla(s, p.meta.punto.z, 0.6), p, mira); return falta > 0.02 ? (this.cae + Math.sqrt(Math.max(0, this.cae * this.cae + 2 * PESO * falta))) / PESO : 0; }
  private fin = { tobillo: new THREE.Vector3(), giro: new THREE.Quaternion() };
  private volando(p: Pie, otro: Pie, dt: number, e: number, s: number, mira: number, v: number, corre: number, agua: number) {
    // Tiene que apoyar justo cuando el otro va por la mitad de su vuelta.
    const de = DE.copy(p.tobillo), f = this.fase(otro), espera = f < 0.5 ? 0.5 - f : p.vuelo < 0.35 && !otro.apoyado ? 1.5 - f : 0, queda = 1 - p.vuelo;
    // Si dobló de golpe y quedó con las piernas cruzadas, ese paso es corto y rápido.
    const apura = v < 0.35 ? 1 : 1 - 0.6 * suave(Math.max(this.cruzado(p, mira, p.tobillo), otro.apoyado ? this.cruzado(otro, mira) : 0), 0.08, 0.22);
    const tarda = Math.max(Math.min((espera * this.largo) / Math.max(v, 0.2), queda * (v < 0.35 ? 0.25 : mezcla(0.62, 0.42, Math.max(suave(v, 0.6, 1.6), suave(Math.abs(this.costado) + Math.max(0, -this.frente), 0.3, 0.8))))) * apura, queda * 0.17 * apura, this.cayendo(p, otro, e, s, mira) * Math.min(1, queda * 2), 0.001); p.vuelo = Math.min(1, p.vuelo + (dt / tarda) * queda);
    const resto = Math.max(0, tarda - dt), l = this.debajo(p, e + this.vel.x * resto, s + this.vel.y * resto, mira), va = this.contacto * ADELANTE * suave(v, 0.15, 0.75), m = p.meta, k = 1 - Math.exp(-dt * 26);
    // La meta se corrige en el aire, sin saltos, por si dobla o frena a mitad del paso. De la mitad en adelante ya no cambia de idea sobre qué costado del tronco pisar.
    const para = v < 0.35, kb = para ? 1 : k; p.busca.set(mezcla(p.busca.x, l.x + this.dir.x * va, kb), mezcla(p.busca.y, l.y + this.dir.y * va, kb)); // Nunca apoya encima del otro pie: si va a caer justo al lado o cruzado, se abre hacia su costado.
    let bx = p.busca.x, by = p.busca.y; { const cx = Math.cos(mira), cz = -Math.sin(mira), ox = bx - otro.huella.punto.x, oz = by - otro.huella.punto.z, sep = (ox * cx + oz * cz) * p.lado, largo = Math.abs(ox * Math.sin(mira) + oz * Math.cos(mira)), pide = 0.14 * (1 - suave(largo, 0.12, 0.26)); p.abre += ((otro.apoyado ? Math.max(0, pide - sep) * suave(sep, -0.18, -0.04) : 0) - p.abre) * (1 - Math.exp(-dt * 22)); bx += cx * p.lado * p.abre; by += cz * p.lado * p.abre; }
    const q = this.pisar(this.prueba, bx, by, m.rumbo + vuelta(mira + p.lado * mezcla(0.1, 0.05, this.anda) - m.rumbo) * k, para ? this.planta : p.vuelo > 0.5 ? m.lado : null, m.roca, otro.huella.roca), corrige = Math.max(k, suave(p.vuelo, 0.5, 0.95));
    if (para || !(p.tarde && p.vuelo >= 1)) { /* el que ya está llegando tarde no cambia más de lugar: si no, lo seguiría arrastrando */ m.punto.lerp(q.punto, corrige); m.normal.lerp(q.normal, corrige).normalize(); m.rumbo = q.rumbo; m.lado = q.lado; m.roca = q.roca; p.desvio.set(q.punto.x - bx, q.punto.z - by); }
    const w = p.vuelo, golpe = this.golpe(corre), va2 = mezcla(w * w * (3 - 2 * w), 1 - (1 - w) ** 2.2, p.arranca), aire = Math.sin(Math.PI * Math.pow(w, 0.8)); apoyar(this.m, m, golpe, this.fin.tobillo, this.fin.giro);
    p.cabeceo = mezcla(p.sale.cabeceo, golpe, suave(w, 0.12, 0.88)) + (0.18 * this.anda + 0.55 * corre) * Math.max(0, this.frente) * Math.sin(Math.PI * Math.min(1, w * 1.35)) ** 2;
    const alto = mezcla(0.045, mezcla(0.1, 0.36, suave(v, 2.1, 5.2)) * (1 - 0.45 * Math.abs(this.costado)) * (1 - 0.3 * this.bajo), this.anda) + 0.19 * agua, t = p.tobillo; t.lerpVectors(p.sale.tobillo, this.fin.tobillo, va2); t.y += alto * Math.pow(aire, 1.25);
    // Nunca raspa una loma a mitad de camino.
    const salva = this.salva(t.x, t.z, p.sale.punto, m.punto); p.salva = w < 0.02 ? 0 : p.salva + Math.max(-4.5 * dt, Math.min(4.5 * dt, salva - p.salva)); const gira = p.cabeceo, minimo = this.suelo.altura(t.x, t.z) + p.salva * suave(w, 0, 0.2) * (1 - suave(w, 0.8, 1)) + (this.m.tobillo * Math.cos(gira) + (gira > 0 ? this.m.bola : -this.m.talon) * Math.abs(Math.sin(gira))) + 0.03 * Math.sin(Math.PI * w); if (w < 1) t.y = Math.max(t.y, mezcla(p.sale.tobillo.y, minimo, suave(w, 0, 0.12)));
    const h = p.huella; h.punto.lerpVectors(p.sale.punto, m.punto, va2); h.normal.lerpVectors(p.sale.normal, m.normal, va2).normalize(); h.rumbo = p.sale.rumbo + vuelta(m.rumbo - p.sale.rumbo) * va2; acostado(h, p.giro).multiply(Q2.setFromAxisAngle(X, gira));
    // Si a último momento cambió dónde apoyar, el pie no aparece ahí de golpe: tarda un instante más en llegar.
    if (w >= 1) t.copy(this.fin.tobillo);
    // Bajando de un salto, el pie cuelga de la pierna: toca el piso recién cuando el cuerpo llegó.
    let demora = false; p.cuelga = false; if (w > 0.3) { const cuelga = this.cadera.y - (this.salta ? 0.02 : 0.06) - this.llega(t, this.cadera.x, this.cadera.z, p, mira); if (cuelga > 0) { t.y += cuelga; demora = true; } }
    const d = de.distanceTo(t), tope = Math.min(16, 2.8 + 2.5 * v) * dt; /* el que viene atrasado llega frenando, no a toda velocidad contra el piso */ const da = p.tarde && w >= 1 && d > 0.025 ? Math.min(tope, Math.max(0.025, d * (1 - Math.exp(-dt * 34)))) : tope; if (d > da) { V.subVectors(t, de); t.copy(de).addScaledVector(V, da / d); demora = p.tarde = true; } if (w >= 1 && demora) {
      p.vuelo = 0.97; p.cuelga = true;
      // Si el cuerpo ya lo dejó atrás sin que llegara a apoyar, no se queda esperando: sigue de largo y da el paso siguiente.
      const at = this.debajo(p, e, s, mira); if (v > 0.35 && (at.x - t.x) * this.dir.x + (at.y - t.z) * this.dir.y > 0.14) { copiar(p.sale, h); p.sale.punto.set(t.x, t.y - this.m.tobillo, t.z); p.sale.tobillo.copy(t); p.sale.cabeceo = p.cabeceo; p.vuelo = 0.05; p.arranca = 1; p.cuelga = false; }
      return;
    }
    // Y a un tronco no se le apoya el peso hasta que el cuerpo subió lo suficiente: si no, quedaría con la rodilla en el pecho.
    if (w >= 1 && v > 0.35 && this.encima(m) && this.cadera.y - t.y < 0.43 * this.pierna) { p.vuelo = 0.97; return; }
    if (w >= 1) { copiar(h, m); p.apoyado = true; p.tarde = false; p.hace = 0; p.cabeceo = golpe; apoyar(this.m, h, golpe, t, p.giro); }
  }
  /** Hasta qué altura puede estar la cadera para que esa pierna llegue a ese tobillo. */
  private llega(t: THREE.Vector3, x: number, z: number, p: Pie, mira: number) { const a = p.lado * this.m.ancho; return t.y + Math.sqrt(Math.max(0.05, this.pierna * this.pierna - (t.x - x - Math.cos(mira) * a) ** 2 - (t.z - z + Math.sin(mira) * a) ** 2)); }
  private parado = 0; /** De 0 a 1: cuánto se impulsa hacia arriba. Entero si va a pisar el tronco; la mitad si lo pasa de una zancada. */ private subido = 0; /** Cuánto lo levanta tener los dos pies sobre algo. */ private alza = 0; /** A qué velocidad sube o baja la cadera, y si está pasando un tronco. */ private cae = 0; private salta = false; /** La altura del suelo en el cuadro anterior. */ private piso = 0;
  /** La cadera va sobre los pies: se corre hacia el que carga el peso, y baja lo que haga falta para que las piernas lleguen. */
  private colgar(dt: number, e: number, s: number, mira: number, corre: number, agua: number) {
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)), [a, b] = this.pies;
    this.peso = va(this.peso, a.apoyado === b.apoyado ? 0 : b.apoyado ? 1 : -1, 15); const corrida = this.peso * this.anda * mezcla(0.034, 0.013, corre), x = e + this.corrido.x + Math.cos(mira) * corrida, z = s + this.corrido.y - Math.sin(mira) * corrida;
    // Al caminar la cadera sube cuando el pie está justo debajo; al correr, ahí amortigua y sube en el aire.
    const vaiven = Math.cos(4 * Math.PI * (this.fase(a) - this.apoyo / 2)) * mezcla(0.012, -0.045, suave(this.rapidez, 2.1, 4.4)) * this.anda * (1 - 0.6 * this.bajo), pisa = this.pies.some((p) => this.encima(p.apoyado ? p.huella : p.meta)), impulso = this.pies.some((p) => !p.apoyado && p.cuelga) ? 0 : pisa ? 1 : 0.5 * suave(this.rapidez, 1, 2.2), arriba = (this.subido = va(this.subido, impulso, impulso > this.subido || !impulso ? 14 : 5)), lomo = this.lomo(e, s), deApie = this.pies.filter((p) => p.apoyado).map((p) => p.huella.punto.y - this.suelo.altura(p.huella.punto.x, p.huella.punto.z)), alza = (this.alza = deApie.length ? va(this.alza, Math.min(...deApie), 10) : va(this.alza, 0, 8)), piso = this.suelo.altura(e, s) + Math.max(alza, arriba * lomo), parado = this.parado = piso + (this.pierna + this.m.tobillo) * (0.995 - 0.012 * this.anda - 0.035 * corre - 0.01 * agua) + vaiven;
    let quiere = parado, tope = 1e9;
    for (const p of this.pies) {
      if (p.apoyado) { const l = this.llega(p.tobillo, x, z, p, mira); quiere = Math.min(quiere, l); tope = Math.min(tope, l); }
      else if (p.vuelo > 0.4) { apoyar(this.m, p.meta, this.golpe(corre), this.fin.tobillo, this.fin.giro); const d = Math.min(this.pierna * 0.66, this.contacto * ADELANTE * this.anda + Math.hypot(p.desvio.x - this.corrido.x, p.desvio.y - this.corrido.y)); quiere = Math.min(quiere, mezcla(parado, this.fin.tobillo.y + Math.sqrt(this.pierna * this.pierna - d * d), suave(p.vuelo, 0.3, 0.85))); }
    }
    let y = Math.min(va(this.cadera.y, quiere, quiere < this.cadera.y ? 42 : 24), this.cadera.y + (1.5 + 0.55 * this.rapidez * arriba) * dt);
    // Si saltó un tronco, en el aire cae con su peso: no baja de golpe hasta donde alcanzan las piernas.
    this.salta = arriba * lomo > 0.03 || (this.salta && this.cadera.y > quiere + 0.03); // Cae respecto del suelo que tiene abajo: barranca abajo no planea.
    const suelo = this.suelo.altura(e, s), baja = entre(suelo - this.piso, -9 * dt, 9 * dt); this.piso = suelo; y = Math.max(y, this.cadera.y + baja + (Math.min(this.cae, 0.5) - PESO * (this.salta ? 1 : 3.5) * dt) * dt);
    y = Math.min(y, this.cadera.y + baja + (Math.max(this.cae, -0.6) + EMPUJE * dt) * dt); y = Math.max(Math.min(y, tope), suelo + 0.55); this.cae = entre((y - this.cadera.y - baja) / dt, -5, 4); this.cadera.set(x, y, z);
    // En el aire, la pierna no se estira de más ni se pliega como un papel: el pie que quedó lejos se deja llevar.
    for (const p of this.pies) if (!p.apoyado) { const a = p.lado * this.m.ancho, L = this.pierna; p.tobillo.y = Math.min(p.tobillo.y, this.cadera.y - 0.33 * L); const d = V.set(p.tobillo.x - x - Math.cos(mira) * a, p.tobillo.y - this.cadera.y, p.tobillo.z - z + Math.sin(mira) * a).length(), k = entre(d, 0.47 * L, 0.995 * L) / Math.max(d, 0.01); if (k !== 1) p.tobillo.addScaledVector(V, k - 1); }
    const avanza = (p: Pie) => ((p.tobillo.x - x) * this.dir.x + (p.tobillo.z - z) * this.dir.y) / (this.contacto * 0.5); this.tijera = va(this.tijera, entre((avanza(a) - avanza(b)) / 2, -1, 1) * this.anda, 22);
  }
}
/** Cuánto acelera al caer, en metros por segundo cada segundo. */
const PESO = 9.8;
/** Cuánto puede acelerar la cadera para arriba: la levantan las piernas, no un resorte. */ const EMPUJE = 45;
/** Qué parte del apoyo pasa antes de que el cuerpo quede justo encima del pie. */
const ADELANTE = 0.42;
