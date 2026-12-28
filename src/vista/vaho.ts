import * as THREE from 'three';

interface Nube { x: number; y: number; z: number; vx: number; vz: number; edad: number; giro: number }
const DURA = 1.7, MAXIMO = 14;
/** Una mancha redonda que se deshace hacia el borde. */
function difusa(): THREE.DataTexture {
  const N = 32, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = Math.max(0, 1 - Math.hypot(x - 15.5, y - 15.5) / 15.5); d.set([255, 255, 255, 255 * q * q * (3 - 2 * q)], (y * N + x) * 4); }
  const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** El vapor de la respiración cuando hace frío: una nubecita por cada vez que larga el aire, que sube, crece y se deshace. */
export class Vaho {
  readonly malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: '#f2f6f8', map: difusa(), transparent: true, opacity: 0.13, depthWrite: false }), MAXIMO); private vivas: Nube[] = []; private fase = 0; private resto = 0;
  constructor() { this.malla.frustumCulled = false; this.malla.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); /* se dibuja una vez, sin verse, durante la carga */ this.malla.count = 1; this.malla.renderOrder = 3; }
  actualizar(dt: number, vista: THREE.Quaternion, boca: THREE.Vector3, mira: number, pulmon: number, cuanto: number, ve: number, vs: number) {
    const f = Math.sin(pulmon), larga = f < this.fase && f > -0.4; this.fase = f; this.resto = larga && cuanto > 0.05 ? this.resto + dt * (4 + 4 * cuanto) : 0;
    if (this.resto > 1 && this.vivas.length < MAXIMO) { this.resto -= 1; this.vivas.push({ x: boca.x, y: boca.y, z: boca.z, vx: Math.sin(mira) * (0.45 + Math.random() * 0.3) + ve * 0.75, vz: Math.cos(mira) * (0.45 + Math.random() * 0.3) + vs * 0.75, edad: 0, giro: Math.random() * 6 }); }
    if (!this.vivas.length && !this.malla.count) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), s = new THREE.Vector3(), frena = Math.exp(-dt * 2.6);
    this.vivas = this.vivas.filter((n) => (n.edad += dt) < DURA);
    this.vivas.forEach((n, i) => { n.x += n.vx * dt; n.z += n.vz * dt; n.y += dt * 0.16; n.vx *= frena; n.vz *= frena; const k = n.edad / DURA, r = (0.06 + 0.2 * Math.sqrt(k)) * Math.min(1, (1 - k) * 1.6) * (0.6 + 0.4 * cuanto); this.malla.setMatrixAt(i, m.compose(p.set(n.x, n.y, n.z), q.setFromAxisAngle(e, n.giro).premultiply(vista), s.set(r, r * 0.8, 1))); });
    this.malla.count = this.vivas.length; this.malla.instanceMatrix.needsUpdate = true;
  }
}
