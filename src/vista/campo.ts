import * as THREE from 'three';
import { ZONA } from '../sim/mundo';
import { U } from './ambiente';

/** Metros entre dos puntos de la grilla del suelo, y cuántos entran en una zona. */
export const PASO = 0.8, POR_ZONA = Math.round(ZONA / PASO);
/** Lado de la grilla de una zona, con el borde que comparte con la siguiente. */
export const PUNTOS = POR_ZONA + 1;
/**
 * El suelo cercano se guarda en texturas que dan la vuelta: cada zona pisa el lugar de la que está a esta cantidad de zonas, que ya quedó lejos.
 * Así el mundo no tiene fin y la memoria es siempre la misma.
 */
export const VUELTA = 8;
export const enVuelta = (z: number): number => ((z % VUELTA) + VUELTA) % VUELTA;
const N = POR_ZONA * VUELTA, LARGO = ZONA * VUELTA;

/** Altura, distancia a la orilla, bosque (o, si es negativo, barro) y sombra de las copas alrededor de la vista. Lo leen el pasto y la tarjeta gráfica. */
export class Campo {
  private d = new Float32Array(N * N * 4); private mitad = new Uint16Array(N * N * 4); private textura: THREE.DataTexture;
  constructor() {
    const t = (this.textura = new THREE.DataTexture(this.mitad, N, N, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    U.uCampo.value = t; U.uCampoCaja.value.set(-PASO / 2, -PASO / 2, LARGO, LARGO);
  }
  /** Copia la grilla de una zona: 4 números por punto, PUNTOS por lado. */
  poner(zx: number, zy: number, g: Float32Array) {
    const x0 = enVuelta(zx) * POR_ZONA, y0 = enVuelta(zy) * POR_ZONA;
    for (let j = 0; j < POR_ZONA; j++) {
      const a = ((y0 + j) * N + x0) * 4, b = j * PUNTOS * 4; for (let i = 0; i < POR_ZONA * 4; i++) this.mitad[a + i] = THREE.DataUtils.toHalfFloat((this.d[a + i] = g[b + i]));
      this.textura.addUpdateRange(a, POR_ZONA * 4);
    }
    this.textura.needsUpdate = true;
  }
  /** Un dato entre los cuatro puntos vecinos, igual que lo lee la tarjeta gráfica. */
  en(e: number, s: number, k: number): number {
    const x = e / PASO, y = s / PASO, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, i0 = ((i % N) + N) % N, j0 = ((j % N) + N) % N, i1 = (i0 + 1) % N, j1 = (j0 + 1) % N, d = this.d;
    return (d[(j0 * N + i0) * 4 + k] * (1 - u) + d[(j0 * N + i1) * 4 + k] * u) * (1 - v) + (d[(j1 * N + i0) * 4 + k] * (1 - u) + d[(j1 * N + i1) * 4 + k] * u) * v;
  }
}
