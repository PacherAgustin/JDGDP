import * as THREE from 'three';
import type { Aldea, Fuente } from '../sim/aldea';
import type { Mapa } from '../sim/mapa';
import { NIVEL } from './agua';

const POR_LUGAR = 8;
/** Los lugares de pesca: ondas en el agua y un pez dando vueltas por cada uno que queda. */
export class Peces {
  readonly grupo = new THREE.Group(); private peces: THREE.InstancedMesh; private ondas: THREE.InstancedMesh;
  private lugares: { f: Fuente; x: number; z: number }[]; private animado = -1;
  constructor(m: Mapa, a: Aldea) {
    // El medio de la ronda se corre un poco hacia lo hondo, para que no naden sobre la orilla.
    this.lugares = a.fuentes.filter((f) => f.tipo === 'pesquero').map((f) => { let [x, z] = [f.este, f.sur]; for (let i = 0; i < 6; i++) { const dx = m.orilla(x + 0.3, z) - m.orilla(x - 0.3, z), dz = m.orilla(x, z + 0.3) - m.orilla(x, z - 0.3), d = Math.hypot(dx, dz) || 1; x -= (dx / d) * 0.2; z -= (dz / d) * 0.2; } return { f, x, z }; });
    const forma = new THREE.ShapeGeometry(new THREE.Shape([[0.26, 0], [0.14, 0.075], [-0.06, 0.06], [-0.19, 0.012], [-0.31, 0.09], [-0.27, 0], [-0.31, -0.09], [-0.19, -0.012], [-0.06, -0.06], [0.14, -0.075]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2);
    const hacer = (g: THREE.BufferGeometry, color: string, opacity: number, n: number, orden: number) => { const x = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }), Math.max(1, n)); x.frustumCulled = false; x.renderOrder = orden; this.grupo.add(x); return x; };
    this.peces = hacer(forma, '#0d2530', 0.72, this.lugares.length * POR_LUGAR, 2); this.ondas = hacer(new THREE.RingGeometry(0.88, 1, 26).rotateX(-Math.PI / 2), '#d6eef2', 0.42, this.lugares.length * 2, 3);
  }
  animar(reloj: number) {
    const t = Math.floor(reloj * 12) / 12; if (t === this.animado) return; this.animado = t;
    const o = new THREE.Object3D(); let n = 0, k = 0;
    this.lugares.forEach(({ f, x, z }, i) => {
      for (let j = 0; j < Math.min(POR_LUGAR, f.queda); j++) {
        const lado = j % 2 ? 1 : -1, g = lado * (t * (0.35 + 0.05 * (j % 3)) + j * 0.9 + i), r = 0.42 + (j % 4) * 0.2; // unos en una ronda y otros en la contraria
        o.position.set(x + Math.cos(g) * r, NIVEL + 0.012, z + Math.sin(g) * r); o.rotation.set(0, -g - (lado * Math.PI) / 2 + Math.sin(t * 6 + j) * 0.12, 0); o.scale.setScalar(0.95 + (j % 3) * 0.12); o.updateMatrix(); this.peces.setMatrixAt(n++, o.matrix);
      }
      if (f.queda) for (let j = 0; j < 2; j++) { const q = (t * 0.3 + j * 0.5 + i * 0.37) % 1; o.position.set(x + Math.cos(i * 2.1 + j) * 0.35, NIVEL + 0.02, z + Math.sin(i * 2.1 + j) * 0.35); o.rotation.set(0, 0, 0); o.scale.setScalar(0.12 + q * (0.5 + 0.35 * Math.min(1, f.queda / 5))); if (q > 0.9) o.scale.setScalar(0); o.updateMatrix(); this.ondas.setMatrixAt(k++, o.matrix); }
    });
    this.peces.count = n; this.ondas.count = k; this.peces.visible = n > 0; this.ondas.visible = k > 0; this.peces.instanceMatrix.needsUpdate = this.ondas.instanceMatrix.needsUpdate = true;
  }
}
