import * as THREE from 'three';
import { Azar } from '../sim/azar';
import { type Zona, ZONA } from '../sim/mundo';
import { U } from './ambiente';
import { enVuelta, VUELTA } from './campo';

/**
 * El pie de los árboles en los gráficos altos: la base se ensancha, salen raíces que se hunden en la tierra y hay matas de pasto y hojas caídas pegadas al tronco.
 * Va en la misma malla que el tronco. "color.g" dice qué es cada parte: 0 = tronco, 0,2 = raíz, 0,5 a 0,7 = hoja caída, 0,8 a 1 = pasto. Todo lo que no es tronco se queda en el suelo cuando el árbol cae.
 */
export function conPie(g: THREE.BufferGeometry, cerca: boolean): THREE.BufferGeometry {
  const az = new Azar(g.getAttribute('position').count + 5), P = g.getAttribute('position'), N = g.getAttribute('normal'), UV = g.getAttribute('uv'), C = g.getAttribute('color');
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = Array.from(g.index!.array); let r0 = 0.08;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.2) r0 = Math.max(r0, Math.hypot(P.getX(i), P.getZ(i)));
  r0 = Math.min(r0, 0.42); const cuantas = cerca ? 7 : 5, giros = Array.from({ length: cuantas }, (_, i) => (i / cuantas) * 6.283 + az.entre(-0.3, 0.3));
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), cresta = Math.max(...giros.map((q) => Math.cos(Math.min(Math.PI, Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * 2.2)))), k = Math.hypot(x, z) < r0 * 1.6 ? 1 + Math.exp(-Math.max(0, y) / 0.45) * (0.24 + 0.2 * cresta) : 1;
    pos.push(x * k, y, z * k); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(UV.getX(i), UV.getY(i)); col.push(C.getX(i), 0, C.getZ(i));
  }
  // Raíces: arrancan como un refuerzo del tronco y se hunden, serpenteando.
  const lados = cerca ? 6 : 4;
  for (const giro of giros) {
    const largo = az.entre(0.8, 1.25), tuerce = az.entre(-0.5, 0.5), grueso = az.entre(0.82, 1.15), base = pos.length / 3, tramos = [[0.62, 0.85, 0.42], [1.12, 0.4, 0.5], [1.75, 0.16, 0.36], [2.9, 0.055, 0.23], [4.4, -0.05, 0.1]] as const;
    tramos.forEach(([d, alto, r], t) => {
      const lejos = r0 * d * (t > 1 ? largo : 1), g2 = giro + tuerce * (t / 4) ** 1.5 + (t > 1 ? 0.12 * Math.sin(t * 2.3 + giro) : 0), cx = Math.sin(g2), cz = Math.cos(g2), y = alto * (0.55 + r0), sube = [1, 0.75, 0.3, 0.1, 0.05][t];
      for (let l = 0; l <= lados; l++) { const q = (l / lados) * 6.283, c = Math.cos(q), s = Math.sin(q), rr = r0 * r * grueso, nx = cz * c + cx * s * sube, nz = -cx * c + cz * s * sube, ny = s * (1 - sube * 0.5); pos.push(cx * lejos + nx * rr, y + ny * rr, cz * lejos + nz * rr); const n = Math.hypot(nx, ny, nz); nor.push(nx / n, ny / n, nz / n); uv.push(l / lados, t * 0.28); col.push(0.94, 0.2, 0); }
      if (t) for (let l = 0; l < lados; l++) { const a = base + (t - 1) * (lados + 1) + l, b = a + lados + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    });
  }
  // Matas de pasto entre las raíces, más altas contra el tronco.
  const matas = cerca ? 11 : 5, hojas = cerca ? 7 : 4;
  for (let m = 0; m < matas; m++) {
    const a = az.entre(0, 6.283), d = r0 * az.entre(1.25, 2.6) + 0.04, mx = Math.sin(a) * d, mz = Math.cos(a) * d, alto = az.entre(0.2, 0.42) * (cerca ? 1 : 1.15), tono = az.entre(0.8, 1);
    for (let h = 0; h < hojas; h++) { const q = (h / hojas) * 6.283 + az.entre(-0.4, 0.4), inc = az.entre(0.05, 0.2), an = cerca ? 0.018 : 0.03, x = mx + Math.sin(q) * 0.05, z = mz + Math.cos(q) * 0.05, n = pos.length / 3, y = alto * az.entre(0.65, 1), e = az.entre(0, 6.283), ex = Math.cos(e) * an, ez = Math.sin(e) * an;
      for (const [px, py, pz, luz] of [[x - ex, -0.02, z - ez, 0.55], [x + ex, -0.02, z + ez, 0.55], [x + Math.sin(q) * inc, y, z + Math.cos(q) * inc, 1]]) { pos.push(px, py, pz); nor.push(0, 1, 0); uv.push(0, 0); col.push(luz, tono, 0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 1); }
  }
  // Hojas caídas, apenas levantadas del suelo.
  if (cerca) for (let i = 0; i < 26; i++) { const a = az.entre(0, 6.283), d = r0 * 1.3 + 0.05 + az.sig() ** 1.4 * 1.1, x = Math.sin(a) * d, z = Math.cos(a) * d, q = az.entre(0, 6.283), l = az.entre(0.045, 0.08), n = pos.length / 3, y = 0.068, tono = az.entre(0.5, 0.7), lx = Math.sin(q) * l, lz = Math.cos(q) * l; for (const [px, py, pz] of [[x - lx, y, z - lz], [x + lz * 0.5, y + 0.018, z - lx * 0.5], [x + lx, y + 0.006, z + lz], [x - lz * 0.5, y + 0.014, z + lx * 0.5]]) { pos.push(px, py, pz); nor.push(0, 1, 0); uv.push(0, 0); col.push(1, tono, 0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2); }
  const b = new THREE.BufferGeometry(); b.setIndex(idx); for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]] as const) b.setAttribute(n, new THREE.Float32BufferAttribute(l, k)); return b;
}

/** Puntos por zona. */
const LADO = 128, TODO = LADO * VUELTA, METRO = LADO / ZONA;
/** El suelo al pie de cada planta: rojo = hojas caídas, verde = tierra removida, azul = sombra de contacto. Los bordes salen irregulares, como manchas. Da la vuelta como el campo. */
export class Pies {
  private d = new Uint8Array(TODO * TODO * 4); private textura: THREE.DataTexture;
  constructor() { const t = (this.textura = new THREE.DataTexture(this.d, TODO, TODO)); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.uPies.value = t; U.uPiesCaja.value.set(0, 0, ZONA * VUELTA, ZONA * VUELTA); }
  /** Pinta una zona de a partes. "vecinas" trae también las de alrededor: sus árboles del borde llegan hasta acá. */
  *poner(zx: number, zy: number, vecinas: Zona[]): Generator<void> {
    const { d } = this, x0 = enVuelta(zx) * LADO, y0 = enVuelta(zy) * LADO; for (let j = 0; j < LADO; j++) d.fill(0, ((y0 + j) * TODO + x0) * 4, ((y0 + j) * TODO + x0 + LADO) * 4);
    const mancha = (este: number, sur: number, hojas: number, tierra: number, junto: number) => {
      const fase = este * 3.1 + sur * 1.7, ci = (este - zx * ZONA) * METRO, cj = (sur - zy * ZONA) * METRO, r = hojas * 1.3 * METRO; if (ci + r < 0 || cj + r < 0 || ci - r > LADO || cj - r > LADO) return false;
      for (let j = Math.max(0, Math.floor(cj - r)); j <= Math.min(LADO - 1, cj + r); j++) for (let i = Math.max(0, Math.floor(ci - r)); i <= Math.min(LADO - 1, ci + r); i++) {
        const x = (i + 0.5 - ci) / METRO, z = (j + 0.5 - cj) / METRO, l = Math.hypot(x, z); if (l > hojas * 1.3) continue; const a = Math.atan2(x, z), q = l / (1 + 0.16 * Math.sin(a * 3 + fase) + 0.12 * Math.sin(a * 5 - fase * 2)), k = ((y0 + j) * TODO + x0 + i) * 4;
        d[k] = Math.max(d[k], Math.min(255, (1 - q / hojas) * 306)); d[k + 1] = Math.max(d[k + 1], Math.min(255, (1 - q / tierra) * 382)); d[k + 2] = Math.max(d[k + 2], Math.min(255, (1 - q / junto) * 382));
      }
      return true;
    };
    let n = 0; for (const z of vecinas) { for (const a of z.arboles) if (mancha(a.este, a.sur, 2.3 * a.escala, 1.05 * a.escala, 0.8 * a.escala) && ++n % 12 === 0) yield; for (const a of z.arbustos) mancha(a.este, a.sur, 0.95 * a.escala, 0.55 * a.escala, 0.6 * a.escala); }
    for (let j = 0; j < LADO; j++) this.textura.addUpdateRange(((y0 + j) * TODO + x0) * 4, LADO * 4); this.textura.needsUpdate = true;
  }
}
