import * as THREE from 'three';
import calendario from '../datos/calendario.json';
import datos from '../datos/estaciones-vista.json';
import luz from '../datos/luz.json';
import type { Mezcla } from '../sim/reloj';

const AZAR = new Float32Array(256 * 256);
/** Los mismos valores que da "azar2", ya calculados. */
function tablaDeRuido(): THREE.DataTexture {
  const N = 256, d = new Uint16Array(N * N), f = Math.fround, fr = (x: number) => f(x - Math.floor(x));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let x = fr(f(i * f(123.34))), y = fr(f(j * f(456.21))); const s = f(f(x * f(x + f(45.32))) + f(y * f(y + f(45.32)))); x = f(x + s); y = f(y + s); d[j * N + i] = THREE.DataUtils.toHalfFloat((AZAR[j * N + i] = fr(f(x * y))));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Lo mismo que "ruido2" en la tarjeta gráfica, para decidir cosas de antemano. */
export function ruidoEn(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), en = (a: number, b: number) => AZAR[(b & 255) * 256 + (a & 255)];
  return (en(i, j) * (1 - u) + en(i + 1, j) * u) * (1 - v) + (en(i, j + 1) * (1 - u) + en(i + 1, j + 1) * u) * v;
}
/** Valores que comparten todos los materiales. Cambian de a poco con la estación y con la hora. */
export const U = {
  /** Tabla con el azar de 256 × 256 cruces: ver RUIDO. */ uRuido: { value: tablaDeRuido() },
  /** En 1, los gráficos mejorados: texturas en las piezas y movimiento sin escalones. */ uReal: { value: 0 },
  /** En 1, el río detallado: ver `olas.ts`. */ uRio: { value: 0 },
  uTiempo: { value: 0 }, uOjo: { value: new THREE.Vector3(0, 1, 0) }, uNieve: { value: 0 }, uCaida: { value: 0 }, uFlores: { value: 0 }, uHojarasca: { value: 0 }, uSeco: { value: 0 },
  uPasto: { value: new THREE.Color() }, uPastoSeco: { value: new THREE.Color() },
  /** Lo que se borra para ver al personaje: ver `despeje.ts`. */ uPara: { value: new THREE.Vector3() }, uCorte: { value: new THREE.Vector4(0, 0, 1, 0) }, uClaroBosque: { value: new THREE.Vector2() },
  /** Lo que se aparta al pasar: ver `roce.ts`. */ uCuerpo: { value: new THREE.Vector4(1e6, 0, 0, 0) }, uRastro: { value: new THREE.Vector4(1e6, 0, 0, 0) }, uEmpuje: { value: new THREE.Vector2() },
  /** Las ondas del cuerpo en el agua: ver `estela.ts`. */ uEstela: { value: null as THREE.Texture | null }, uEstelaCaja: { value: new THREE.Vector4() },
  /** Por dónde se pasó: ver `huellas.ts`. */ uSendero: { value: null as THREE.Texture | null }, uSenderoCaja: { value: new THREE.Vector4() },
  /** La ropa mojada: altura de los pies, hasta dónde se mojó contando desde ahí, y cuánto le queda. */ uMojado: { value: new THREE.Vector3() },
  uAgua: { value: new THREE.Color() }, uAguaBaja: { value: new THREE.Color() },
  uCielo: { value: new THREE.Color() }, uBruma: { value: new THREE.Color() }, uSol: { value: new THREE.Color() },
  uDirSol: { value: new THREE.Vector3(-0.95, 1.05, 0.18).normalize() },
  uPies: { value: null as THREE.Texture | null }, uPiesCaja: { value: new THREE.Vector4() }, uCentro: { value: new THREE.Vector2() }, uZoom: { value: 40 }, /** Cuántos metros mide cada punto del dibujo. */ uPunto: { value: 0.03 },
  /** La forma del terreno: ver `cuestas.ts`. */ uCuestas: { value: null as THREE.Texture | null }, uLuzCuesta: { value: new THREE.Vector3(1, 0, 0) },
  uCampo: { value: null as THREE.Texture | null }, uCampoCaja: { value: new THREE.Vector4() },
};
type Especie = keyof (typeof datos)[0]['hojas'];
export const HOJAS = Object.fromEntries((Object.keys(datos[0].hojas) as Especie[]).map((k) => [k, { uHoja: { value: new THREE.Color() }, uOtono: { value: 0 } }])) as Record<string, { uHoja: { value: THREE.Color }; uOtono: { value: number } }>;
export const ESTACIONES = datos.map((e) => e.nombre);
const MOMENTOS = luz.momentos.map((m) => ({ ...m, tinte: new THREE.Color(m.tinte).convertLinearToSRGB(), sol: new THREE.Color(m.sol) }));

const FRIO = new THREE.Color(0.94, 0.98, 1.07);

const LATITUD = THREE.MathUtils.degToRad(luz.latitud);
/**
 * Hacia dónde está el sol. "t" va de 0 (sale) a 1 (se pone); la declinación, en grados, es la de la estación.
 * Sale por el este, pasa por el sur al mediodía y se pone por el oeste: en verano alto y por el noreste y el noroeste, en invierno bajo y corto. El reloj del juego decide a qué hora sale y se pone; la geometría, por dónde.
 */
export function solEn(t: number, declinacion: number, v: THREE.Vector3): THREE.Vector3 {
  const d = THREE.MathUtils.degToRad(declinacion), medio = Math.acos(THREE.MathUtils.clamp(-Math.tan(LATITUD) * Math.tan(d), -1, 1)), H = (2 * t - 1) * medio;
  return v.set(-Math.cos(d) * Math.sin(H), Math.max(0, Math.sin(LATITUD) * Math.sin(d) + Math.cos(LATITUD) * Math.cos(d) * Math.cos(H)), Math.sin(LATITUD) * Math.cos(d) * Math.cos(H) - Math.cos(LATITUD) * Math.sin(d));
}
/** Altura del sol en grados; bajo el horizonte es negativa. */
const alturaDelSol = (h: number, sale: number, seVa: number, declinacion: number): number => h >= sale && h <= seVa ? THREE.MathUtils.radToDeg(Math.asin(solEn((h - sale) / (seVa - sale), declinacion, new THREE.Vector3()).y)) : -10 * Math.min(2, Math.min(Math.abs(h - sale), Math.abs(h - seVa), 24 - Math.abs(h - sale), 24 - Math.abs(h - seVa)));

/** La estación y la hora hechas luz. La hora no se escribe en ningún lado: se tiene que notar acá. */
export class Ambiente {
  /** Una sola luz con sombra: de día es el sol y de noche la luna. "dir" es hacia dónde está, y cambia cuando se vuelve a dibujar la sombra. */
  readonly sol = new THREE.DirectionalLight(); readonly dir = new THREE.Vector3(0, 1, 0);
  /** Cuánta luz directa hay. */ directa = 1;
  readonly cielo = new THREE.HemisphereLight();
  /** Color que tiñe la imagen terminada, y cuánto es de noche. */
  readonly tinte = new THREE.Color(1, 1, 1); noche = 0; /** Cuánta bruma hay en el aire con el sol bajo, de 0 a 1. */ bruma = 0;
  /** Estación que se muestra a la fuerza, para probar. */
  forzada: number | null = null;
  private mezcla: Mezcla = { de: 0, a: 0, k: 1 }; private reloj = 0; private hora = 12; private luna = false;
  /** Luz de la estación, antes de aplicarle la hora. */
  private base = { cielo: new THREE.Color(), sol: new THREE.Color(), fuerzaSol: 0, fuerzaCielo: 0 };
  constructor(escena: THREE.Scene) {
    escena.background = U.uBruma.value;
    escena.add(this.sol, this.sol.target, this.cielo); this.mezclar(); this.iluminar(1);
  }
  /**
   * Devuelve si cambió la estación, y si el sol se movió lo suficiente para dibujar de nuevo la sombra. "ritmo" es la velocidad del juego: el viento y el agua la siguen.
   * La estación avanza de a pasos tan chicos que no se notan.
   */
  actualizar(dt: number, hora: number, ritmo: number, mezcla: Mezcla): { estacion: boolean; sol: boolean } {
    // El viento y el agua avanzan de a saltos, como en una animación dibujada, salvo en los gráficos mejorados.
    const paso = Math.floor(this.reloj * 9); this.reloj += dt * ritmo; U.uTiempo.value = U.uReal.value ? this.reloj : Math.floor(this.reloj * 9) / 9; this.hora = hora;
    const m = this.forzada === null ? mezcla : { de: this.forzada, a: this.forzada, k: 1 }, v = this.mezcla, estacion = m.de !== v.de || m.a !== v.a || Math.abs(m.k - v.k) > 0.004;
    if (estacion) { this.mezcla = m; this.mezclar(); }
    this.desde += dt; const sol = this.iluminar(ritmo, U.uReal.value ? this.desde >= luz.sombra.cada : paso !== Math.floor(this.reloj * 9)); if (sol) this.desde = 0;
    return { estacion, sol };
  }
  /** Segundos de verdad desde que se movió la sombra: en los gráficos altos, dibujarla cuesta casi tanto como toda la imagen. */ private desde = 0;
  /** Con píxeles, la sombra se corre en el mismo cuadro en que se mueven las hojas: si no, se la ve titilar. */
  private iluminar(ritmo: number, puede = true): boolean {
    // El largo del día también cambia de a poco.
    const { de, a: llega, k: va } = this.mezcla, e0 = calendario.estaciones[de], e1 = calendario.estaciones[llega], amanece = e0.amanece + (e1.amanece - e0.amanece) * va, anochece = e0.anochece + (e1.anochece - e0.anochece) * va;
    const ref: Record<string, number> = { amanece, anochece, mediodia: (amanece + anochece) / 2 }, h = this.hora;
    const horas = MOMENTOS.map((m) => ref[m.desde] + m.mas), n = MOMENTOS.length; let i = horas.findIndex((x) => x > h); if (i < 0) i = n;
    const a = MOMENTOS[(i + n - 1) % n], b = MOMENTOS[i % n], ha = horas[(i + n - 1) % n], hb = horas[i % n];
    let k = i === 0 || i === n ? 0 : (h - ha) / (hb - ha); k = k * k * (3 - 2 * k);
    const num = (x: number, y: number) => x + (y - x) * k, sube = THREE.MathUtils.smoothstep;
    this.tinte.lerpColors(a.tinte, b.tinte, k); this.noche = num(a.noche, b.noche);
    // El sol va del este al oeste. Se apaga del todo antes de que tome su lugar la luna, que queda quieta, y al revés a la mañana.
    const sale = amanece - luz.relevo.antes, seVa = anochece + luz.relevo.antes, dia = h > sale && h < seVa, dura = luz.relevo.dura, objetivo = new THREE.Vector3();
    if (!dia) objetivo.set(luz.luna[0], luz.luna[1], luz.luna[2]).normalize();
    else { solEn((h - sale) / (seVa - sale), THREE.MathUtils.lerp(luz.declinacion[de], luz.declinacion[llega], va), objetivo);
      // Al ras del horizonte las sombras serían interminables: la altura nunca baja del mínimo, y se acerca a él de a poco.
      const alto = Math.hypot(THREE.MathUtils.radToDeg(Math.asin(objetivo.y)), luz.alturaMinima), g = THREE.MathUtils.degToRad(alto), plano = Math.hypot(objetivo.x, objetivo.z) || 1; objetivo.set((objetivo.x / plano) * Math.cos(g), Math.sin(g), (objetivo.z / plano) * Math.cos(g)); }
    // Si quedó muy atrás, por ejemplo al abrir una partida en pausa, se corrige ya.
    const atraso = THREE.MathUtils.radToDeg(this.dir.angleTo(objetivo)), nueva = this.luna === dia || atraso > 1 || (puede && atraso > luz.sombra.grados + luz.sombra.porVelocidad * ritmo);
    if (nueva) { this.dir.copy(objetivo); this.luna = !dia; }
    const delSol = sube(h, sale, sale + dura) * (1 - sube(h, seVa - dura, seVa)), deLaLuna = h < 12 ? 1 - sube(h, sale - dura, sale) : sube(h, seVa, seVa + dura), fuerza = num(a.fuerza, b.fuerza);
    const color = new THREE.Color().lerpColors(a.sol, b.sol, k).multiply(this.base.sol); this.directa = dia ? delSol : deLaLuna;
    // En los gráficos altos el color sale de la altura real del sol, y se reparte: la luz directa va del ámbar al blanco y la sombra se pone azul. Por eso la imagen entera se tiñe menos.
    let bajo = 0; this.bruma = 0;
    if (U.uReal.value) {
      const altura = alturaDelSol(h, amanece, anochece, THREE.MathUtils.lerp(luz.declinacion[de], luz.declinacion[llega], va)), l = luz.colores; let j = l.findIndex((x) => x.altura > altura); if (j < 0) j = l.length; const p = l[Math.max(0, j - 1)], q = l[Math.min(l.length - 1, j)], f = p === q ? 0 : (altura - p.altura) / (q.altura - p.altura);
      if (dia) color.copy(new THREE.Color(p.sol).lerp(new THREE.Color(q.sol), f)).multiply(this.base.sol);
      bajo = sube(altura, -9, -1) * (1 - sube(altura, 5, 20)); const gris = (this.tinte.r + this.tinte.g + this.tinte.b) / 3; this.tinte.lerp(new THREE.Color(gris * 1.05, gris * 1.03, gris * 1.02), 0.8 * (1 - this.noche * 0.7)); this.bruma = bajo * luz.bruma * (h < 12 ? 1 : 0.55);
    }
    this.sol.color.copy(color); this.sol.intensity = this.base.fuerzaSol * fuerza * this.directa;
    // En los gráficos altos lo que queda en sombra recibe luz de cielo, apenas más fría.
    this.cielo.color.copy(this.base.cielo); if (U.uReal.value) this.cielo.color.multiply(FRIO).lerp(new THREE.Color(this.base.cielo.r * 0.66, this.base.cielo.g * 0.84, this.base.cielo.b * 1.22), bajo * 0.8);
    // Lo que se apaga de luz directa vuelve como luz pareja: sin sombras, pero no más oscuro.
    this.cielo.intensity = this.base.fuerzaCielo * num(a.cielo, b.cielo) + this.base.fuerzaSol * fuerza * (1 - this.directa) * luz.relevo.pareja; if (U.uReal.value) this.cielo.intensity *= 1.1 + 0.4 * bajo;
    U.uLuzCuesta.value.x = Math.min(1, fuerza) * this.directa; U.uSol.value.copy(color).multiplyScalar(Math.min(1, fuerza) * this.directa); U.uDirSol.value.copy(this.dir);
    return nueva;
  }
  /** Deja cada valor entre la estación que se va y la que llega. */
  private mezclar() {
    const { de, a, k } = this.mezcla, e0 = datos[de], e1 = datos[a], c = new THREE.Color();
    const color = (d: THREE.Color, x: string, y: string) => d.set(x).lerp(c.set(y), k), num = (x: number, y: number) => x + (y - x) * k;
    // La nieve recién empieza cuando el invierno ya pesa más que el otoño, y se derrite antes de que termine.
    U.uNieve.value = THREE.MathUtils.smoothstep(num(e0.nieve, e1.nieve), 0.5, 1); U.uCaida.value = num(e0.caida, e1.caida); U.uFlores.value = num(e0.flores, e1.flores); U.uHojarasca.value = num(e0.hojarasca, e1.hojarasca); U.uSeco.value = num(e0.mezclaSeco, e1.mezclaSeco);
    color(U.uPasto.value, e0.pasto, e1.pasto); color(U.uPastoSeco.value, e0.pastoSeco, e1.pastoSeco); color(U.uAgua.value, e0.agua, e1.agua); color(U.uAguaBaja.value, e0.aguaBaja, e1.aguaBaja);
    color(U.uCielo.value, e0.cielo, e1.cielo); color(U.uBruma.value, e0.bruma, e1.bruma);
    const b = this.base; color(b.sol, e0.sol, e1.sol); b.fuerzaSol = num(e0.fuerzaSol, e1.fuerzaSol); b.fuerzaCielo = num(e0.fuerzaCielo, e1.fuerzaCielo);
    color(b.cielo, e0.cielo, e1.cielo); color(this.cielo.groundColor, e0.suelo, e1.suelo);
    for (const [n, h] of Object.entries(HOJAS)) { const q = n as Especie; color(h.uHoja.value, e0.hojas[q], e1.hojas[q]); h.uOtono.value = num(e0.otono[q], e1.otono[q]); }
  }
}

/** Ruido barato para los materiales. */
export const RUIDO = /* glsl */ `
uniform sampler2D uRuido;
float azar2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** Manchas suaves. Los valores de cada cruce vienen de una tabla y la mezcla la hace la tarjeta gráfica: una lectura en vez de cuatro cuentas largas. */
float ruido2(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(uRuido, (i + f*f*(3.0-2.0*f) + 0.5)*0.00390625, 0.0).r; }
`;
