import * as THREE from 'three';

interface Viruta { x: number; y: number; z: number; vx: number; vy: number; vz: number; giro: number; gira: number; largo: number; piso: number; edad: number }
const MAXIMO = 48, DURA = 1.6, CLARA = new THREE.Color('#dcb27a'), OSCURA = new THREE.Color('#7a5230'), VERDE = new THREE.Color('#6f823c');
/** Las astillas que saltan con cada hachazo: salen hacia afuera del corte, caen y quedan un momento en el piso. Son adorno: no pasan por la simulación, y por eso acá se puede usar el azar del navegador. */
export class Virutas {
  readonly malla = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 0.5), new THREE.MeshLambertMaterial(), MAXIMO); private vivas: (Viruta & { color: THREE.Color })[] = [];
  constructor() { this.malla.frustumCulled = false; this.malla.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); this.malla.setColorAt(0, CLARA); /* se dibuja una vez, sin verse, durante la carga */ this.malla.count = 1; }
  saltar(x: number, y: number, z: number, vx: number, vz: number, verde: boolean, piso: number) {
    const l = Math.hypot(vx, vz) || 1; for (let i = 0; i < 9 && this.vivas.length < MAXIMO; i++) { const abre = (Math.random() - 0.5) * 1.5, v = 0.9 + Math.random() * 1.7, c = Math.cos(abre), s = Math.sin(abre); this.vivas.push({ x, y, z, vx: ((vx * c - vz * s) / l) * v, vy: 0.8 + Math.random() * 1.9, vz: ((vz * c + vx * s) / l) * v, giro: Math.random() * 6, gira: (Math.random() - 0.5) * 26, largo: 0.022 + Math.random() * 0.04, piso, edad: 0, color: verde && i % 3 ? VERDE : i % 4 ? CLARA : OSCURA }); }
  }
  actualizar(dt: number) {
    if (!this.vivas.length && !this.malla.count) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); this.vivas = this.vivas.filter((n) => (n.edad += dt) < DURA);
    this.vivas.forEach((n, i) => { if (n.y > n.piso + 0.012 || n.vy > 0) { n.vy -= 9.8 * dt; n.x += n.vx * dt; n.y = Math.max(n.piso + 0.01, n.y + n.vy * dt); n.z += n.vz * dt; n.giro += n.gira * dt; } const k = n.largo * Math.min(1, (DURA - n.edad) * 4); this.malla.setMatrixAt(i, m.compose(p.set(n.x, n.y, n.z), q.setFromEuler(e.set(n.giro * 0.7, n.giro, n.giro * 0.4)), s.set(k, k, k))); this.malla.setColorAt(i, n.color); });
    this.malla.count = this.vivas.length; this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor!.needsUpdate = true;
  }
}
