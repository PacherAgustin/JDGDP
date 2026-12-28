import * as THREE from 'three';
import datos from '../datos/estaciones-vista.json';

/** Valores que comparten todos los materiales. Cambian de a poco al pasar de una estación a otra. */
/** Tierra pisada, sin pasto, alrededor de los edificios: este, sur, medio ancho y medio alto. `uQuemado` la oscurece bajo la fogata. */
export const PISOS = 6;
export const U = {
  uPisos: { value: Array.from({ length: PISOS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uQuemado: { value: new Array<number>(PISOS).fill(0) },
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

export class Ambiente {
  readonly sol = new THREE.DirectionalLight();
  readonly cielo = new THREE.HemisphereLight();
  actual = 0;
  private falta = 0; private reloj = 0;
  constructor(escena: THREE.Scene) {
    escena.background = U.uBruma.value;
    escena.add(this.sol, this.sol.target, this.cielo);
    this.mezclar(1);
  }
  cambiar(i: number) { this.actual = i % datos.length; this.falta = 2.5; }
  actualizar(dt: number): boolean {
    // El viento y el agua avanzan de a saltos, como en una animación dibujada.
    this.reloj += dt; U.uTiempo.value = Math.floor(this.reloj * 9) / 9;
    if (this.falta <= 0) return false;
    this.falta -= dt;
    this.mezclar(this.falta <= 0 ? 1 : 1 - Math.exp(-dt * 2.6));
    return true;
  }
  private mezclar(k: number) {
    const e = datos[this.actual], c = new THREE.Color();
    const color = (d: THREE.Color, s: string) => d.lerp(c.set(s), k);
    const num = (o: { value: number }, v: number) => { o.value += (v - o.value) * k; };
    num(U.uNieve, e.nieve); num(U.uCaida, e.caida); num(U.uFlores, e.flores); num(U.uHojarasca, e.hojarasca); num(U.uSeco, e.mezclaSeco);
    color(U.uPasto.value, e.pasto); color(U.uPastoSeco.value, e.pastoSeco); color(U.uAgua.value, e.agua); color(U.uAguaBaja.value, e.aguaBaja);
    color(U.uCielo.value, e.cielo); color(U.uBruma.value, e.bruma); color(U.uSol.value, e.sol);
    color(this.sol.color, e.sol); this.sol.intensity += (e.fuerzaSol - this.sol.intensity) * k;
    color(this.cielo.color, e.cielo); color(this.cielo.groundColor, e.suelo); this.cielo.intensity += (e.fuerzaCielo - this.cielo.intensity) * k;
    for (const [n, h] of Object.entries(HOJAS)) { color(h.uHoja.value, e.hojas[n as Especie]); num(h.uOtono, e.otono[n as Especie]); }
  }
}

/** Ruido barato para los materiales. */
export const RUIDO = /* glsl */ `
float azar2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(azar2(i), azar2(i+vec2(1,0)), f.x), mix(azar2(i+vec2(0,1)), azar2(i+vec2(1,1)), f.x), f.y); }
`;
