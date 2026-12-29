import * as THREE from 'three';
import type { Pierna } from './cuerpo';

/**
 * Los pasos: dónde se apoya cada pie y cuándo se levanta. No mueve al personaje: mira por dónde va y le pone los pies debajo.
 * Un pie apoyado queda clavado en un punto del mundo y el cuerpo le pasa por encima: apoya el talón, después toda la planta, y se va por la punta.
 * El que está en el aire apunta a donde va a estar el cuerpo cuando le toque apoyar. Así el paso mide lo que de verdad se avanza y nada patina.
 */
const ARRIBA = new THREE.Vector3(0, 1, 0);
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), suave = THREE.MathUtils.smoothstep, mezcla = THREE.MathUtils.lerp, vuelta = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Un lugar para apoyar: el punto del suelo bajo el tobillo, cómo está inclinado y hacia dónde mira el pie. */
interface Huella { punto: THREE.Vector3; normal: THREE.Vector3; rumbo: number; /** Si hay un tronco caído al lado: arriba (0) o de qué costado (-1 o 1). */ lado: number | null }
export interface Pie {
  readonly lado: -1 | 1; apoyado: boolean; huella: Huella; /** Dónde va a pisar. */ meta: Huella; /** Positivo: talón arriba. Negativo: punta arriba. */ cabeceo: number;
  /** Adónde apunta, antes de esquivar nada. */ busca: THREE.Vector2;
  /** De dónde salió, cuánto del vuelo hizo (de 0 a 1) y hace cuánto que apoyó. */ sale: Huella & { tobillo: THREE.Vector3; cabeceo: number }; vuelo: number; hace: number;
  /** Lo que se dibuja: el tobillo en el mundo y cómo está girado el pie. */ tobillo: THREE.Vector3; giro: THREE.Quaternion;
}
export interface Terreno { altura: (e: number, s: number) => number; /** Lo que no se puede pisar, como círculos. */ duros?: (e: number, s: number, radio: number, hacer: (este: number, sur: number, r: number, /** Si se puede pisar arriba, cuánto levanta. */ alto?: number) => void) => void; /** Cuánta planta hay que apartar ahí, de 0 a 1. */ maleza?: (e: number, s: number) => number; /** Los troncos caídos: ver `Mundo.troncos`. */ troncos?: (e: number, s: number, margen: number, hacer: (cruza: number, ne: number, ns: number, ancho: number, arriba: number, queda: number) => void) => void }

const huella = (): Huella => ({ punto: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), rumbo: 0, lado: null });
const copiar = (a: Huella, b: Huella) => { a.punto.copy(b.punto); a.normal.copy(b.normal); a.rumbo = b.rumbo; a.lado = b.lado; };
const pie = (lado: -1 | 1): Pie => ({ lado, apoyado: true, huella: huella(), meta: huella(), busca: new THREE.Vector2(), cabeceo: 0, sale: { ...huella(), tobillo: new THREE.Vector3(), cabeceo: 0 }, vuelo: 0, hace: 9, tobillo: new THREE.Vector3(), giro: new THREE.Quaternion() });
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
    // Con pocos cuadros por segundo, cada uno se hace en partes: si no, los pasos rápidos saldrían a los saltos.
    const n = entre(Math.ceil(dt / 0.018), 1, 6), e0 = this.antes.x, s0 = this.antes.y, m0 = this.mira, dm = vuelta(mira - m0), h = Math.min(dt, 0.12) / n;
    for (let i = 1; i <= n; i++) { const k = i / n; this.parte(h, mezcla(e0, e, k), mezcla(s0, s, k), ve, vs, m0 + dm * k, agua); }
    this.antes.set(e, s); this.mira = mira;
  }
  /** Dónde quedaría un pie plantado para trabajar: corrido hacia la izquierda y hacia adelante de donde está parado, abierto y con el talón levantado. Mover el talón no mueve la punta. */
  plantar(p: Pie, x: number, z: number, mira: number, abre: number, talon: number, tobillo: THREE.Vector3, giro: THREE.Quaternion) { const h = p.huella.punto, c = Math.cos(mira), s = Math.sin(mira); this.pisar(this.prueba, h.x + c * x + s * z, h.z - s * x + c * z, p.huella.rumbo + abre); apoyar(this.m, this.prueba, talon, tobillo, giro); }
  /** Aparece quieto, con los dos pies debajo. */
  private parar(e: number, s: number, mira: number) {
    this.antes.set(e, s); this.mira = mira; this.vel.set(0, 0); this.rapidez = this.peso = this.tijera = 0; this.dir.set(Math.sin(mira), Math.cos(mira)); this.frente = 1; this.costado = 0;
    for (const p of this.pies) { this.pisar(p.huella, e + Math.cos(mira) * p.lado * 0.12, s - Math.sin(mira) * p.lado * 0.12, mira + p.lado * 0.1); p.apoyado = true; p.cabeceo = 0; p.hace = 9; }
    this.cadera.set(e, this.suelo.altura(e, s) + (this.pierna + this.m.tobillo) * 0.995, s); this.listo = true;
  }
  /** Busca dónde poner el pie: afuera de troncos y piedras, a la altura del suelo y acostado sobre la pendiente. "lado": de qué costado de un tronco caído ya decidió apoyar. */
  private pisar(h: Huella, e: number, s: number, rumbo: number, lado: number | null = null): Huella {
    // A una piedra baja se le pisa arriba si cae sobre ella; si apenas la toca, al lado. Correr los dos pies afuera lo dejaría con las piernas abiertas de par en par.
    let arriba = -1e9; this.suelo.duros?.(e, s, 0.09, (x, y, r, alto) => { const dx = e - x, dy = s - y, d = Math.hypot(dx, dy) || 1; if (alto && d < r * 0.8) arriba = Math.max(arriba, this.suelo.altura(e, s) + loma(alto, d, r)); else if (d < r + 0.09) { e = x + (dx / d) * (r + 0.09); s = y + (dy / d) * (r + 0.09); } });
    // Un tronco caído se pisa bien arriba o se deja atrás: nunca se apoya en el costado, que resbala.
    h.lado = null; this.suelo.troncos?.(e, s, lado === null ? 0.17 : 0.4, (cruza, ne, ns, ancho, alto) => { const l = lado ?? (Math.abs(cruza) < ancho + 0.04 ? 0 : Math.sign(cruza)), corre = l ? Math.max(0, ancho + 0.17 - cruza * l) * l : -cruza; e += ne * corre; s += ns * corre; h.lado = l; if (!l) arriba = alto; });
    const a = this.suelo.altura, d = 0.13; h.normal.set(a(e - d, s) - a(e + d, s), 2 * d, a(e, s - d) - a(e, s + d)).normalize(); const plano = Math.hypot(h.normal.x, h.normal.z); if (plano > 0.57) h.normal.set((h.normal.x / plano) * 0.57, 0.82, (h.normal.z / plano) * 0.57).normalize();
    h.punto.set(e, Math.max(arriba, a(e, s)), s); h.rumbo = rumbo; return h;
  }
  /** Cuánto tiene que subir un pie en el aire para no patear un tronco. */
  private salva(e: number, s: number): number { let k = 0; this.suelo.troncos?.(e, s, 0.36, (cruza, _ne, _ns, ancho, arriba, queda) => { k = Math.max(k, (arriba + 0.03 - this.suelo.altura(e, s)) * (1 - suave(Math.abs(cruza), ancho + 0.14, ancho + 0.36)) * suave(queda, 0, 0.12)); }); this.suelo.duros?.(e, s, 0.12, (x, y, r, alto) => { if (alto) k = Math.max(k, 0.03 + loma(alto, Math.hypot(e - x, s - y), r + 0.1)); }); return k; }
  /** Cuánto sube el cuerpo al pasar por arriba de un tronco: de a poco, desde antes de llegar. */
  private lomo(e: number, s: number): number { let k = 0; this.suelo.troncos?.(e, s, 0.75, (cruza, _ne, _ns, ancho, arriba, queda) => { k = Math.max(k, (arriba - this.suelo.altura(e, s)) * 0.9 * (1 - suave(Math.abs(cruza), 0.04, ancho + 0.75)) * suave(queda, 0, 0.3)); }); return k; }
  private prueba = huella();
  /** Por dónde va el paso de un pie, de 0 a 1: apoya en 0 y el otro apoya en 0,5. */
  private fase(p: Pie): number { return p.apoyado ? entre(this.avance(p), 0, 1) * this.apoyo : this.apoyo + p.vuelo * (1 - this.apoyo); }
  private lugar = new THREE.Vector2();
  /** El lugar que le toca a un pie si el cuerpo está quieto ahí. */
  private debajo(p: Pie, e: number, s: number, mira: number) { const ancho = p.lado * (mezcla(0.105, 0.075, this.anda) + 0.055 * Math.abs(this.costado) * this.anda); return this.lugar.set(e + Math.cos(mira) * ancho, s - Math.sin(mira) * ancho); }
  private aqui = { e: 0, s: 0, mira: 0 };
  /** Cuánto del apoyo ya hizo: sale de cuánto le pasó el cuerpo por encima, no del reloj. */
  private avance(p: Pie): number { const l = this.debajo(p, this.aqui.e, this.aqui.s, this.aqui.mira); return ((l.x - p.huella.punto.x) * this.dir.x + (l.y - p.huella.punto.z) * this.dir.y + this.contacto * ADELANTE) / this.contacto; }

  private parte(dt: number, e: number, s: number, ve: number, vs: number, mira: number, agua: number) {
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)); Object.assign(this.aqui, { e, s, mira });
    this.vel.set(va(this.vel.x, ve, 20), va(this.vel.y, vs, 20)); const v = (this.rapidez = this.vel.length()); if (v > 0.15) this.dir.copy(this.vel).divideScalar(v);
    const anda = (this.anda = Math.min(1, v / 1.5)), corre = (this.corre = suave(v, 3, 6.4)), giro = v > 0.15 ? Math.atan2(this.dir.x, this.dir.y) - mira : 0;
    this.frente = va(this.frente, Math.cos(giro), 16); this.costado = va(this.costado, Math.sin(giro), 16); const lateral = Math.abs(this.costado), atras = Math.max(0, -this.frente);
    // Cuesta arriba o cuesta abajo, pasos más cortos.
    const { altura } = this.suelo, dx = this.dir.x * 0.4, dy = this.dir.y * 0.4, cuesta = Math.min(0.5, Math.abs(altura(e + dx, s + dy) - altura(e - dx, s - dy)) / 0.8) * anda;
    // Más rápido: pasos más largos y más seguidos. El cuerpo pasa sobre el pie siempre más o menos lo mismo; lo que crece es el tramo en el aire.
    this.contacto = this.tranco * mezcla(0.36, 0.86, anda) * (1 - 0.5 * lateral) * (1 - 0.25 * atras) * (1 - 0.7 * cuesta); const zancada = this.tranco * (0.74 + 0.47 * v - 0.011 * v * v) * (1 - 0.35 * lateral) * (1 - 0.15 * atras) * (1 - 0.35 * cuesta);
    this.apoyo = entre(this.contacto / zancada, 0.24, 0.64); this.largo = this.contacto / this.apoyo;
    const [a, b] = this.pies, quieto = v < 0.35;
    // --- ¿Levanta alguno? ---
    // Quieto se compara con el lugar que de verdad puede pisar: si no, al lado de una piedra o un tronco no pararía de moverse.
    const falta = (p: Pie) => { const l = this.debajo(p, e, s, mira); if (quieto) { const q = this.pisar(this.prueba, l.x, l.y, mira).punto; return Math.hypot(q.x - p.huella.punto.x, q.z - p.huella.punto.z); } return Math.hypot(l.x - p.huella.punto.x, l.y - p.huella.punto.z); }, torcido = (p: Pie) => Math.abs(vuelta(mira + p.lado * 0.1 - p.huella.rumbo));
    const orden = falta(a) >= falta(b) ? [a, b] : [b, a];
    for (const p of orden) {
      if (!p.apoyado) continue; const otro = p === a ? b : a, lejos = falta(p); let sube = lejos > 0.68 * this.tranco;
      if (quieto) sube ||= otro.apoyado && otro.hace > 0.05 && (lejos > 0.12 || torcido(p) > 0.5);
      // Si la pierna ya no llega sin agacharse, por un giro o un arranque, ese pie sale antes.
      else sube ||= this.avance(p) >= 1 || (this.avance(p) > 0.4 && p.hace > 0.05 && this.llega(p.tobillo, this.cadera.x, this.cadera.z, p, mira) < this.parado - 0.075) || (otro.apoyado && p.hace > 0.06 && (lejos > this.contacto * 0.72 || torcido(p) > 1.15 || (otro.hace > 1 && p.hace > 1)));
      if (!sube) continue;
      p.apoyado = false; p.vuelo = 0; copiar(p.sale, p.huella); p.sale.tobillo.copy(p.tobillo); p.sale.cabeceo = p.cabeceo; const l = this.debajo(p, e, s, mira); p.busca.copy(l); this.pisar(p.meta, l.x, l.y, mira);
    }
    for (const p of this.pies) if (p.apoyado) this.apoyado(p, dt, mira, corre, quieto); else this.volando(p, p === a ? b : a, dt, e, s, mira, v, corre, agua);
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
  private fin = { tobillo: new THREE.Vector3(), giro: new THREE.Quaternion() };
  private volando(p: Pie, otro: Pie, dt: number, e: number, s: number, mira: number, v: number, corre: number, agua: number) {
    // Tiene que apoyar justo cuando el otro va por la mitad de su vuelta.
    const de = DE.copy(p.tobillo), f = this.fase(otro), espera = f < 0.5 ? 0.5 - f : p.vuelo < 0.35 && !otro.apoyado ? 1.5 - f : 0, queda = 1 - p.vuelo;
    const tarda = Math.max(Math.min((espera * this.largo) / Math.max(v, 0.2), queda * (v < 0.35 ? 0.25 : 0.42)), queda * 0.17, 0.001); p.vuelo = Math.min(1, p.vuelo + (dt / tarda) * queda);
    const resto = Math.max(0, tarda - dt), l = this.debajo(p, e + this.vel.x * resto, s + this.vel.y * resto, mira), va = this.contacto * ADELANTE * suave(v, 0.2, 1.3), m = p.meta, k = 1 - Math.exp(-dt * 26);
    // La meta se corrige en el aire, sin saltos, por si dobla o frena a mitad del paso. De la mitad en adelante ya no cambia de idea sobre qué costado del tronco pisar.
    p.busca.set(mezcla(p.busca.x, l.x + this.dir.x * va, k), mezcla(p.busca.y, l.y + this.dir.y * va, k)); const q = this.pisar(this.prueba, p.busca.x, p.busca.y, m.rumbo + vuelta(mira + p.lado * mezcla(0.1, 0.05, this.anda) - m.rumbo) * k, p.vuelo > 0.5 ? m.lado : null), corrige = Math.max(k, suave(p.vuelo, 0.5, 0.95));
    m.punto.lerp(q.punto, corrige); m.normal.lerp(q.normal, corrige).normalize(); m.rumbo = q.rumbo; m.lado = q.lado;
    const w = p.vuelo, golpe = this.golpe(corre), va2 = w * w * (3 - 2 * w), aire = Math.sin(Math.PI * Math.pow(w, 0.8)); apoyar(this.m, m, golpe, this.fin.tobillo, this.fin.giro);
    p.cabeceo = mezcla(p.sale.cabeceo, golpe, suave(w, 0.12, 0.88)) + (0.18 * this.anda + 0.55 * corre) * Math.max(0, this.frente) * Math.sin(Math.PI * Math.min(1, w * 1.35)) ** 2;
    const alto = mezcla(0.045, mezcla(0.1, 0.36, suave(v, 2, 6.6)) * (1 - 0.45 * Math.abs(this.costado)), this.anda) + 0.19 * agua, t = p.tobillo; t.lerpVectors(p.sale.tobillo, this.fin.tobillo, va2); t.y += alto * Math.pow(aire, 1.25);
    // Nunca raspa una loma ni una piedra a mitad de camino.
    const gira = p.cabeceo, minimo = this.suelo.altura(t.x, t.z) + this.salva(t.x, t.z) * suave(w, 0, 0.2) * (1 - suave(w, 0.8, 1)) + (this.m.tobillo * Math.cos(gira) + (gira > 0 ? this.m.bola : -this.m.talon) * Math.abs(Math.sin(gira))) + 0.03 * Math.sin(Math.PI * w); if (w < 1) t.y = Math.max(t.y, mezcla(p.sale.tobillo.y, minimo, suave(w, 0, 0.12)));
    const h = p.huella; h.punto.lerpVectors(p.sale.punto, m.punto, va2); h.normal.lerpVectors(p.sale.normal, m.normal, va2).normalize(); h.rumbo = p.sale.rumbo + vuelta(m.rumbo - p.sale.rumbo) * va2; acostado(h, p.giro).multiply(Q2.setFromAxisAngle(X, gira));
    // Si a último momento cambió dónde apoyar, el pie no aparece ahí de golpe: tarda un instante más en llegar.
    const falta = w >= 1 ? this.fin.tobillo : t, d = de.distanceTo(falta), tope = 20 * dt; if (d > tope) { t.copy(de).addScaledVector(V.subVectors(falta, de), tope / d); if (w >= 1) { p.vuelo = 0.97; return; } }
    if (w >= 1) { copiar(h, m); p.apoyado = true; p.hace = 0; p.cabeceo = golpe; apoyar(this.m, h, golpe, t, p.giro); }
  }
  /** Hasta qué altura puede estar la cadera para que esa pierna llegue a ese tobillo. */
  private llega(t: THREE.Vector3, x: number, z: number, p: Pie, mira: number) { const a = p.lado * this.m.ancho; return t.y + Math.sqrt(Math.max(0.05, this.pierna * this.pierna - (t.x - x - Math.cos(mira) * a) ** 2 - (t.z - z + Math.sin(mira) * a) ** 2)); }
  private parado = 0; /** De 0 a 1: si tiene un pie arriba de un tronco. Si solo lo pasa por encima, el cuerpo no sube. */ private subido = 0; /** Cuánto lo levanta tener los dos pies sobre algo. */ private alza = 0;
  /** La cadera va sobre los pies: se corre hacia el que carga el peso, y baja lo que haga falta para que las piernas lleguen. */
  private colgar(dt: number, e: number, s: number, mira: number, corre: number, agua: number) {
    const va = (de: number, a: number, cuanto: number) => de + (a - de) * (1 - Math.exp(-dt * cuanto)), [a, b] = this.pies;
    this.peso = va(this.peso, a.apoyado === b.apoyado ? 0 : b.apoyado ? 1 : -1, 15); const corrida = this.peso * this.anda * mezcla(0.034, 0.013, corre), x = e + Math.cos(mira) * corrida, z = s - Math.sin(mira) * corrida;
    // Al caminar la cadera sube cuando el pie está justo debajo; al correr, ahí amortigua y sube en el aire.
    const vaiven = Math.cos(4 * Math.PI * (this.fase(a) - this.apoyo / 2)) * mezcla(0.012, -0.045, suave(this.rapidez, 2, 5)) * this.anda, pisa = this.pies.some((p) => p.apoyado && p.huella.punto.y > this.suelo.altura(p.huella.punto.x, p.huella.punto.z) + 0.05), arriba = (this.subido = va(this.subido, pisa ? 1 : 0, 12)), deApie = this.pies.filter((p) => p.apoyado).map((p) => p.huella.punto.y - this.suelo.altura(p.huella.punto.x, p.huella.punto.z)), alza = (this.alza = va(this.alza, deApie.length ? Math.min(...deApie) : this.alza, 10)), piso = this.suelo.altura(e, s) + Math.max(alza, arriba > 0.01 ? arriba * this.lomo(e, s) : 0), parado = this.parado = piso + (this.pierna + this.m.tobillo) * (0.995 - 0.012 * this.anda - 0.035 * corre - 0.01 * agua) + vaiven;
    let quiere = parado, tope = 1e9;
    for (const p of this.pies) {
      if (p.apoyado) { const l = this.llega(p.tobillo, x, z, p, mira); quiere = Math.min(quiere, l); tope = Math.min(tope, l); }
      else if (p.vuelo > 0.4) { apoyar(this.m, p.meta, this.golpe(corre), this.fin.tobillo, this.fin.giro); const d = Math.min(this.pierna * 0.85, this.contacto * ADELANTE * this.anda + Math.hypot(p.meta.punto.x - p.busca.x, p.meta.punto.z - p.busca.y)); quiere = Math.min(quiere, mezcla(parado, this.fin.tobillo.y + Math.sqrt(this.pierna * this.pierna - d * d), suave(p.vuelo, 0.3, 0.85))); }
    }
    const y = Math.min(va(this.cadera.y, quiere, quiere < this.cadera.y ? 42 : 24), this.cadera.y + 1.5 * dt, tope); this.cadera.set(x, Math.max(y, this.suelo.altura(e, s) + 0.55), z);
    const avanza = (p: Pie) => ((p.tobillo.x - x) * this.dir.x + (p.tobillo.z - z) * this.dir.y) / (this.contacto * 0.5); this.tijera = va(this.tijera, entre((avanza(a) - avanza(b)) / 2, -1, 1) * this.anda, 22);
  }
}
/** El lomo de una piedra a esa distancia de su centro. */
const loma = (alto: number, d: number, r: number) => alto * Math.sqrt(Math.max(0, 1 - (d / r) ** 2));
/** Qué parte del apoyo pasa antes de que el cuerpo quede justo encima del pie. */
const ADELANTE = 0.42;
