import * as THREE from 'three';
import datos from '../datos/juego.json';
import { U } from './ambiente';
import type { Gotita } from './descanso';

interface Gota extends Gotita { edad: number; chica: boolean }
interface Mancha { x: number; y: number; z: number; r: number; edad: number; giro: number }
const GOTAS = 110, MANCHAS = 170, SECA = datos.escurre.gota, M = new THREE.Matrix4();
/**
 * El agua que se saca de encima al sacudirse. Cada gota es redonda, se estira con la velocidad y tiene su brillo; cae con su peso, salpica al tocar el suelo y deja una marca oscura que se seca.
 * Son adorno: no pasan por la simulación, y por eso acá se puede usar el azar del navegador.
 */
export class Gotas {
  readonly grupo = new THREE.Group(); private vivas: Gota[] = []; private marcas: Mancha[] = []; private malla: THREE.InstancedMesh; private vel: THREE.InstancedBufferAttribute; private piso: THREE.InstancedMesh; private seca: THREE.InstancedBufferAttribute; private mat: THREE.ShaderMaterial;
  constructor(private altura: (e: number, s: number) => number) {
    const g = new THREE.PlaneGeometry(2, 2), p = new THREE.PlaneGeometry(2, 2); p.rotateX(-Math.PI / 2); g.setAttribute('aVel', (this.vel = new THREE.InstancedBufferAttribute(new Float32Array(GOTAS * 3), 3))); p.setAttribute('aSeca', (this.seca = new THREE.InstancedBufferAttribute(new Float32Array(MANCHAS), 1)));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uLuz: { value: 1 }, uPunto: U.uPunto },
      vertexShader: `attribute vec3 aVel; uniform float uPunto; varying vec2 vP; varying float vLargo;
        void main(){ vec4 c = viewMatrix*modelMatrix*instanceMatrix*vec4(0.0, 0.0, 0.0, 1.0); float r = max(instanceMatrix[0][0], uPunto*0.5*step(0.0001, instanceMatrix[0][0])); vec2 v = (viewMatrix*vec4(aVel, 0.0)).xy; float s = length(v); vec2 d = s > 0.05 ? v/s : vec2(0.0, 1.0); vLargo = 1.0 + min(1.8, s*0.45); vP = position.xy; c.xy += (vec2(d.y, -d.x)*position.x + d*position.y*vLargo)*r; gl_Position = projectionMatrix*c; }`,
      fragmentShader: `uniform float uLuz; varying vec2 vP; varying float vLargo;
        void main(){ float q = length(vP*vec2(1.0 + 0.35*max(vP.y*-1.0, 0.0), 1.0)); float a = smoothstep(1.0, 0.72, q); if (a < 0.02) discard; float borde = smoothstep(0.35, 0.95, q), brillo = smoothstep(0.42, 0.08, length(vP - vec2(-0.28, 0.32))); gl_FragColor = vec4(mix(vec3(0.5, 0.63, 0.69), vec3(0.27, 0.39, 0.46), borde)*uLuz + brillo*0.55*uLuz, a*(0.42 + 0.3*borde + 0.4*brillo)); }` });
    const mancha = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'attribute float aSeca; varying vec2 vP; varying float vS; void main(){ vP = position.xz; vS = aSeca; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position, 1.0); }', fragmentShader: 'varying vec2 vP; varying float vS; void main(){ float q = length(vP), a = atan(vP.y, vP.x), b = 0.8 + 0.12*sin(a*3.0) + 0.07*sin(a*7.0 + 1.0); gl_FragColor = vec4(0.05, 0.055, 0.045, 0.42*vS*smoothstep(b, b*0.55, q)); }' });
    this.malla = new THREE.InstancedMesh(g, this.mat, GOTAS); this.piso = new THREE.InstancedMesh(p, mancha, MANCHAS); this.malla.renderOrder = 3; this.piso.renderOrder = 1; for (const m of [this.malla, this.piso]) { m.frustumCulled = false; m.setMatrixAt(0, M.makeScale(0, 0, 0)); /* se dibuja una vez, sin verse, durante la carga */ m.count = 1; this.grupo.add(m); }
  }
  soltar(l: readonly Gotita[]) { for (const g of l) if (this.vivas.length < GOTAS) this.vivas.push({ ...g, edad: 0, chica: false }); }
  /** "luz": cuánta hay, para que de noche no brillen. "seca": lo rápido que se secan las manchas. */
  actualizar(dt: number, luz: number, seca = 1) {
    if (!this.vivas.length && !this.marcas.length && !this.malla.count && !this.piso.count) return; this.mat.uniforms.uLuz.value = luz; const nuevas: Gota[] = [], freno = Math.exp(-dt * 0.7);
    this.vivas = this.vivas.filter((g) => {
      g.edad += dt; g.vy -= 9.8 * dt; g.vx *= freno; g.vz *= freno; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const h = this.altura(g.x, g.z), piso = Math.max(0, h); if (g.y > piso || g.vy > 0) return g.edad < 3;
      if (g.chica || h < 0.01) return false; const cerca = this.marcas.find((m) => Math.hypot(m.x - g.x, m.z - g.z) < m.r * 0.7); if (cerca) { cerca.r = Math.min(0.075, cerca.r + g.r * 0.5); cerca.edad = Math.min(cerca.edad, 0.4); } else { if (this.marcas.length >= MANCHAS) this.marcas.shift(); this.marcas.push({ x: g.x, y: h + 0.012, z: g.z, r: g.r * (1.9 + Math.random()), edad: 0, giro: Math.random() * 6 }); }
      if (g.r > 0.009) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, v = 0.25 + Math.random() * 0.35; nuevas.push({ x: g.x, y: h + 0.01, z: g.z, vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 0.5, vz: Math.sin(a) * v, r: g.r * 0.4, edad: 0, chica: true }); } return false;
    }); for (const n of nuevas) if (this.vivas.length < GOTAS) this.vivas.push(n);
    this.vivas.forEach((g, i) => { this.malla.setMatrixAt(i, M.makeScale(g.r, g.r, g.r).setPosition(g.x, g.y, g.z)); this.vel.setXYZ(i, g.vx, g.vy, g.vz); }); this.malla.count = this.vivas.length; this.malla.instanceMatrix.needsUpdate = this.vel.needsUpdate = true;
    this.marcas = this.marcas.filter((m) => (m.edad += dt * seca) < SECA); this.marcas.forEach((m, i) => { const r = m.r * Math.min(1, 0.5 + m.edad * 6); this.piso.setMatrixAt(i, M.makeRotationY(m.giro).scale(P.set(r, 1, r)).setPosition(m.x, m.y, m.z)); this.seca.setX(i, 1 - (m.edad / SECA) ** 2); }); this.piso.count = this.marcas.length; this.piso.instanceMatrix.needsUpdate = this.seca.needsUpdate = true;
  }
}
const P = new THREE.Vector3();
