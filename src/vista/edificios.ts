import * as THREE from 'three';
import { Aldea, Edificio, tipoEdificio } from '../sim/aldea';
import { Azar } from '../sim/azar';
import type { Mapa } from '../sim/mapa';
import { PISOS, U } from './ambiente';
import { CANTO, PALO, armar } from './gente';
import { soloSombra } from './plantas';

const POSTE = armar([[new THREE.CylinderGeometry(0.06, 0.075, 1.1, 6), '#6b4527', 0, 0.5, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.05, 6), '#d0a468', 0, 1.06, 0]]);

/** Dibuja los edificios y lo que se va guardando en el acopio. Se rehace solo cuando algo cambia. */
export class Edificios {
  readonly grupo = new THREE.Group();
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private piezas = new Map<THREE.BufferGeometry, THREE.Matrix4[]>(); private firma = '';
  private quietos = new THREE.Group(); private fuegos = new THREE.Group(); private llamas: { malla: THREE.Mesh; fase: number }[] = []; private humo: THREE.InstancedMesh; private resplandor: THREE.Mesh | null = null;
  constructor(private mapa: Mapa) {
    this.humo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: '#a9aca6', transparent: true, opacity: 0.55, depthWrite: false }), 9); this.humo.frustumCulled = false; this.humo.visible = false;
    this.grupo.add(this.quietos, this.fuegos, this.humo);
  }
  private poner(g: THREE.BufferGeometry, x: number, z: number, y: number, rot: THREE.Euler, escala: THREE.Vector3 | number, base?: number) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, (base ?? this.mapa.altura(x, z)) + y, z), new THREE.Quaternion().setFromEuler(rot), typeof escala === 'number' ? new THREE.Vector3(escala, escala, escala) : escala);
    const l = this.piezas.get(g); if (l) l.push(m); else this.piezas.set(g, [m]);
  }
  /** Un manchón de tierra pisada que sigue la forma del suelo. */
  private piso(cx: number, cz: number, ancho: number, fondo: number, color: string) {
    const g = new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2), az = new Azar(9), p = g.getAttribute('position'), c = new THREE.Color(color), col: number[] = [];
    for (let i = 0; i < p.count; i++) { const k = i ? az.entre(0.86, 1.08) : 1, x = cx + (p.getX(i) * k * ancho) / 2, z = cz + (p.getZ(i) * k * fondo) / 2; p.setXYZ(i, x, this.mapa.altura(x, z) + 0.05, z); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.renderOrder = -1; this.quietos.add(m);
  }
  /** Devuelve si hubo que rehacer algo, para renovar también las sombras. */
  rehacer(a: Aldea): boolean {
    const firma = JSON.stringify([a.edificios, a.acopio]); if (firma === this.firma) return false; this.firma = firma;
    for (const g of [this.quietos, this.fuegos]) { for (const o of g.children) { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) o.geometry.dispose(); } g.clear(); }
    this.piezas.clear();
    this.llamas = []; this.resplandor = null; this.humo.visible = false;
    for (const e of a.edificios) if (e.clave === 'acopio') this.acopio(a, e); else this.fogata(e);
    a.edificios.slice(0, PISOS).forEach((e, i) => U.uPisos.value[i].set(e.este + e.ancho / 2, e.sur + e.alto / 2, Math.max(e.ancho, e.alto) * (e.ancho > 1 ? 0.62 : 1.15)));
    for (const [g, l] of this.piezas) { const m = new THREE.InstancedMesh(g, this.mat, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -1; soloSombra(m); this.quietos.add(m); }
    return true;
  }
  private acopio(a: Aldea, e: Edificio) {
    const cx = e.este + e.ancho / 2, cz = e.sur + e.alto / 2, az = new Azar(3), E = (x = 0, y = 0, z = 0) => new THREE.Euler(x, y, z);
    this.piso(cx, cz, e.ancho * 1.5, e.alto * 1.7, '#8a6440');
    // La cara trasera (norte) tiene una baranda; el frente queda abierto.
    for (const x of [0.1, e.ancho / 2, e.ancho - 0.1]) this.poner(POSTE, e.este + x, e.sur + 0.08, 0, E(0, x), 1);
    for (const x of [0.1, e.ancho - 0.1]) this.poner(POSTE, e.este + x, e.sur + e.alto - 0.15, 0, E(0, x), new THREE.Vector3(1, 0.55, 1));
    for (const y of [0.42, 0.82]) this.poner(PALO, cx, e.sur + 0.08, y, E(0, 0, 0.01), new THREE.Vector3(e.ancho * 0.96, 0.9, 0.9));
    // Pila de madera a la izquierda y de piedra a la derecha: cada unidad se ve, hasta 45.
    for (let i = 0, fila = 0, col = 0; i < Math.min(45, a.acopio.madera ?? 0); i++) {
      this.poner(PALO, e.este + 0.75 + az.entre(-0.04, 0.04), e.sur + 0.42 + fila * 0.08 + col * 0.155, 0.1 + fila * 0.13, E(0, az.entre(-0.06, 0.06)), new THREE.Vector3(1.15, 1.25, 1.25)); if (++col >= 9 - fila) { col = 0; fila++; }
    }
    for (let i = 0, fila = 0, col = 0; i < Math.min(45, a.acopio.piedra ?? 0); i++) {
      const lado = Math.max(1, 5 - fila);
      this.poner(CANTO, e.este + 1.62 + fila * 0.12 + (col % lado) * 0.25, e.sur + 0.5 + fila * 0.12 + Math.floor(col / lado) * 0.26, 0.12 + fila * 0.2, E(az.entre(0, 6), az.entre(0, 6)), az.entre(0.85, 1.15)); if (++col >= lado * Math.max(1, 5 - fila)) { col = 0; fila++; }
    }
  }
  private fogata(e: Edificio) {
    const t = tipoEdificio(e.clave), cx = e.este + 0.5, cz = e.sur + 0.5, y0 = this.mapa.altura(cx, cz), E = (x = 0, y = 0, z = 0) => new THREE.Euler(x, y, z);
    this.piso(cx, cz, 2.5, 2.5, e.terminado ? '#4d3a2c' : '#8a6440');
    const piedras = Math.round((10 * (e.puesto.piedra ?? 0)) / t.costo.piedra), palos = e.puesto.madera ?? 0;
    for (let i = 0; i < piedras; i++) { const g = (i / 10) * 6.283, r = 0.66 + (1 - e.avance) * 0.25 * ((i * 7) % 3); this.poner(CANTO, cx + Math.cos(g) * r, cz + Math.sin(g) * r, 0.08, E(i, i * 2), 1.15); }
    for (let i = 0; i < palos; i++) {
      const g = (i / t.costo.madera) * 6.283, parado = e.avance * t.costo.madera > i + 0.5;
      if (parado) this.poner(PALO, cx + Math.cos(g) * 0.2, cz + Math.sin(g) * 0.2, 0.34, E(0, -g, -1.02), 0.85, y0); else this.poner(PALO, cx - 0.1, cz + 0.95 + i * 0.13, 0.07, E(0, 0.1 * i), 0.9);
    }
    if (!e.terminado) return;
    const cono = (r: number, h: number, color: string, y: number) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color })); m.position.set(cx, y0 + y, cz); m.renderOrder = 1; this.fuegos.add(m); this.llamas.push({ malla: m, fase: this.llamas.length }); };
    cono(0.4, 0.95, '#e8561c', 0.12); cono(0.29, 0.72, '#ff9a26', 0.16); cono(0.16, 0.45, '#ffe27a', 0.2);
    for (let i = 0; i < 3; i++) { cono(0.13, 0.5, i % 2 ? '#ff9a26' : '#e8561c', 0.14); const m = this.llamas[this.llamas.length - 1].malla; m.position.x += Math.cos(i * 2.1) * 0.27; m.position.z += Math.sin(i * 2.1) * 0.27; }
    const luz = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; uniform float f; void main(){ float d = 1.0 - length(p.xz)/2.6; gl_FragColor = vec4(vec3(1.0,0.42,0.10)*0.42*f*d*d, 1.0); }' }));
    luz.position.set(cx, y0 + 0.12, cz); luz.renderOrder = 3; this.fuegos.add(luz); this.resplandor = luz;
    this.humo.visible = true; this.humo.userData = { x: cx, y: y0 + 1, z: cz };
  }
  /** Vuelven a verse después de haber hecho las sombras. */
  reponer() { for (const x of this.quietos.children) if (x instanceof THREE.InstancedMesh && !x.count) x.count = x.userData.eran as number; }
  animar(reloj: number) {
    const t = Math.floor(reloj * 9) / 9;
    for (const { malla, fase } of this.llamas) { const k = Math.sin(t * 9 + fase * 2.3) * 0.5 + Math.sin(t * 5.3 + fase) * 0.5; malla.scale.set(1 + k * 0.1, 1 + k * 0.24, 1 + k * 0.1); malla.rotation.y = t * 2 + fase; }
    if (this.resplandor) (this.resplandor.material as THREE.ShaderMaterial).uniforms.f.value = 1 + 0.14 * Math.sin(t * 8);
    if (!this.humo.visible) return;
    const { x, y, z } = this.humo.userData as { x: number; y: number; z: number }, o = new THREE.Object3D();
    for (let i = 0; i < 9; i++) { const k = (t * 0.22 + i / 9) % 1; o.position.set(x + Math.sin(k * 5 + i) * 0.16 + k * 0.9, y + k * 3.4, z + k * 0.25); o.rotation.y = i; o.scale.setScalar((0.5 + k * 1.5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); this.humo.setMatrixAt(i, o.matrix); }
    this.humo.instanceMatrix.needsUpdate = true;
  }
}
