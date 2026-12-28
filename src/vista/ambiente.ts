import * as THREE from 'three';
import calendario from '../datos/calendario.json';
import datos from '../datos/estaciones-vista.json';
import luz from '../datos/luz.json';

/** Valores que comparten todos los materiales. Cambian de a poco con la estación y con la hora. */
export const U = {
  /** Tierra pisada (rojo) y quemada (verde) por los edificios: lo pinta `pisadas.ts`. La caja es este, sur, ancho y alto. */
  uPisadas: { value: null as THREE.Texture | null }, uPisadasCaja: { value: new THREE.Vector4(0, 0, 1, 1) },
  uTiempo: { value: 0 }, uOjo: { value: new THREE.Vector3(0, 1, 0) }, uNieve: { value: 0 }, uCaida: { value: 0 }, uFlores: { value: 0 }, uHojarasca: { value: 0 }, uSeco: { value: 0 },
  uPasto: { value: new THREE.Color() }, uPastoSeco: { value: new THREE.Color() },
  uAgua: { value: new THREE.Color() }, uAguaBaja: { value: new THREE.Color() },
  uCielo: { value: new THREE.Color() }, uBruma: { value: new THREE.Color() }, uSol: { value: new THREE.Color() },
  uDirSol: { value: new THREE.Vector3(-0.95, 1.05, 0.18).normalize() },
  uCentro: { value: new THREE.Vector2() }, uZoom: { value: 40 },
  uCampo: { value: null as THREE.Texture | null }, uCampoCaja: { value: new THREE.Vector4() },
};
type Especie = keyof (typeof datos)[0]['hojas'];
export const HOJAS = Object.fromEntries((Object.keys(datos[0].hojas) as Especie[]).map((k) => [k, { uHoja: { value: new THREE.Color() }, uOtono: { value: 0 } }])) as Record<string, { uHoja: { value: THREE.Color }; uOtono: { value: number } }>;
export const ESTACIONES = datos.map((e) => e.nombre);
const MOMENTOS = luz.momentos.map((m) => ({ ...m, tinte: new THREE.Color(m.tinte).convertLinearToSRGB(), sol: new THREE.Color(m.sol) }));

/** La estación y la hora hechas luz. La hora no se escribe en ningún lado: se tiene que notar acá. */
export class Ambiente {
  readonly sol = new THREE.DirectionalLight();
  readonly cielo = new THREE.HemisphereLight();
  /** Color que tiñe la imagen terminada, y cuánto es de noche. */
  readonly tinte = new THREE.Color(1, 1, 1); noche = 0;
  actual = 0;
  private falta = 0; private reloj = 0; private hora = 12; private paso = -1;
  /** Luz de la estación, antes de aplicarle la hora. */
  private base = { sol: new THREE.Color(), fuerzaSol: 0, fuerzaCielo: 0 };
  constructor(escena: THREE.Scene) {
    escena.background = U.uBruma.value;
    escena.add(this.sol, this.sol.target, this.cielo);
    this.mezclar(1); this.iluminar();
  }
  cambiar(i: number, deGolpe = false) { this.actual = i % datos.length; this.falta = 2.5; if (deGolpe) { this.mezclar(1); this.falta = 0; this.paso = -1; } }
  /** Devuelve si está cambiando la estación, y si el sol se movió lo bastante como para rehacer las sombras. */
  actualizar(dt: number, hora: number): { estacion: boolean; sol: boolean } {
    // El viento y el agua avanzan de a saltos, como en una animación dibujada.
    this.reloj += dt; U.uTiempo.value = Math.floor(this.reloj * 9) / 9; this.hora = hora;
    const estacion = this.falta > 0;
    if (estacion) { this.falta -= dt; this.mezclar(this.falta <= 0 ? 1 : 1 - Math.exp(-dt * 2.6)); }
    return { estacion, sol: this.iluminar() };
  }
  private iluminar(): boolean {
    const c = calendario.estaciones[this.actual], ref: Record<string, number> = { amanece: c.amanece, anochece: c.anochece, mediodia: (c.amanece + c.anochece) / 2 }, h = this.hora;
    const horas = MOMENTOS.map((m) => ref[m.desde] + m.mas), n = MOMENTOS.length; let i = horas.findIndex((x) => x > h); if (i < 0) i = n;
    const a = MOMENTOS[(i + n - 1) % n], b = MOMENTOS[i % n], ha = horas[(i + n - 1) % n], hb = horas[i % n];
    let k = i === 0 || i === n ? 0 : (h - ha) / (hb - ha); k = k * k * (3 - 2 * k);
    const num = (x: number, y: number) => x + (y - x) * k;
    this.tinte.lerpColors(a.tinte, b.tinte, k); this.noche = num(a.noche, b.noche);
    const fuerza = num(a.fuerza, b.fuerza); this.sol.color.lerpColors(a.sol, b.sol, k).multiply(this.base.sol); this.sol.intensity = this.base.fuerzaSol * fuerza; this.cielo.intensity = this.base.fuerzaCielo * num(a.cielo, b.cielo);
    U.uSol.value.copy(this.sol.color).multiplyScalar(Math.min(1, fuerza));
    // El sol va del este al oeste de a pasos, para no rehacer las sombras en cada cuadro. De noche queda la luna, quieta.
    const sale = c.amanece - 0.3, seVa = c.anochece + 0.3, dia = h > sale && h < seVa, paso = dia ? 1 + Math.floor(h / luz.paso) : 0;
    if (paso === this.paso) return false;
    this.paso = paso;
    if (!dia) U.uDirSol.value.set(luz.luna[0], luz.luna[1], luz.luna[2]).normalize();
    else { const t = Math.min(1, Math.max(0, ((paso - 0.5) * luz.paso - sale) / (seVa - sale))), g = THREE.MathUtils.degToRad(luz.alturaMinima + (180 - 2 * luz.alturaMinima) * t); U.uDirSol.value.set(Math.cos(g), Math.sin(g), 0.17).normalize(); }
    return true;
  }
  private mezclar(k: number) {
    const e = datos[this.actual], c = new THREE.Color();
    const color = (d: THREE.Color, s: string) => d.lerp(c.set(s), k);
    const num = (o: { value: number }, v: number) => { o.value += (v - o.value) * k; };
    num(U.uNieve, e.nieve); num(U.uCaida, e.caida); num(U.uFlores, e.flores); num(U.uHojarasca, e.hojarasca); num(U.uSeco, e.mezclaSeco);
    color(U.uPasto.value, e.pasto); color(U.uPastoSeco.value, e.pastoSeco); color(U.uAgua.value, e.agua); color(U.uAguaBaja.value, e.aguaBaja);
    color(U.uCielo.value, e.cielo); color(U.uBruma.value, e.bruma);
    const b = this.base; color(b.sol, e.sol); b.fuerzaSol += (e.fuerzaSol - b.fuerzaSol) * k; b.fuerzaCielo += (e.fuerzaCielo - b.fuerzaCielo) * k;
    color(this.cielo.color, e.cielo); color(this.cielo.groundColor, e.suelo);
    for (const [n, h] of Object.entries(HOJAS)) { color(h.uHoja.value, e.hojas[n as Especie]); num(h.uOtono, e.otono[n as Especie]); }
  }
}

/** Ruido barato para los materiales. */
export const RUIDO = /* glsl */ `
float azar2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(azar2(i), azar2(i+vec2(1,0)), f.x), mix(azar2(i+vec2(0,1)), azar2(i+vec2(1,1)), f.x), f.y); }
`;
