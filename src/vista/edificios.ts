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
  private quietos = new THREE.Group(); private llamas: THREE.Mesh[] = [];
  readonly fuego = new THREE.Group();
  private humo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: '#a9aca6', transparent: true, opacity: 0.55, depthWrite: false }), 9);
  private resplandor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { f: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; uniform float f; void main(){ float d = 1.0 - length(p.xz)/2.6; gl_FragColor = vec4(vec3(1.0,0.42,0.10)*0.42*f*d*d, 1.0); }' }));
  constructor(private mapa: Mapa) {
    this.armarFuego(); this.grupo.add(this.quietos, this.fuego);
  }
  private poner(g: THREE.BufferGeometry, x: number, z: number, y: number, rot: THREE.Euler, escala: THREE.Vector3 | number, base?: number) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, (base ?? this.mapa.altura(x, z)) + y, z), new THREE.Quaternion().setFromEuler(rot), typeof escala === 'number' ? new THREE.Vector3(escala, escala, escala) : escala);
    const l = this.piezas.get(g); if (l) l.push(m); else this.piezas.set(g, [m]);
  }
  /** Devuelve si hubo que rehacer algo, para renovar también las sombras. */
  rehacer(a: Aldea): boolean {
    const firma = JSON.stringify([a.edificios, a.acopio]); if (firma === this.firma) return false; this.firma = firma;
    for (const o of this.quietos.children) (o as THREE.InstancedMesh).dispose();
    this.quietos.clear(); this.piezas.clear(); this.fuego.visible = false;
    for (const e of a.edificios) if (e.clave === 'acopio') this.acopio(a, e); else this.fogata(e);
    a.edificios.slice(0, PISOS).forEach((e, i) => { U.uPisos.value[i].set(e.este + e.ancho / 2, e.sur + e.alto / 2, e.ancho / 2 + 0.75, e.alto / 2 + 0.75); U.uQuemado.value[i] = e.clave === 'fogata' && e.terminado ? 1 : 0; });
    for (const [g, l] of this.piezas) { const m = new THREE.InstancedMesh(g, this.mat, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -1; soloSombra(m); this.quietos.add(m); }
    return true;
  }
  private acopio(a: Aldea, e: Edificio) {
    const cx = e.este + e.ancho / 2, az = new Azar(3), E = (x = 0, y = 0, z = 0) => new THREE.Euler(x, y, z);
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
    // Se ve una piedra por cada una que se llevó. El tamaño sale de cuántas pide la obra, para que entre todas cierren el aro,
    // y el aro empieza girado para que ninguna quede justo detrás del fuego.
    const total = t.costo.piedra, piedras = e.puesto.piedra ?? 0, palos = e.puesto.madera ?? 0, aro = 0.58, tam = (aro * 6.283) / total / 0.39;
    for (let i = 0; i < piedras; i++) { const g = ((i + 0.5) / total) * 6.283 + 3.927, r = aro + (1 - e.avance) * 0.25 * ((i * 7) % 3); this.poner(CANTO, cx + Math.cos(g) * r, cz + Math.sin(g) * r, 0.08, E(i, i * 2), tam); }
    for (let i = 0; i < palos; i++) {
      const g = (i / t.costo.madera) * 6.283, parado = e.avance * t.costo.madera > i + 0.5;
      if (parado) this.poner(PALO, cx + Math.cos(g) * 0.2, cz + Math.sin(g) * 0.2, 0.34, E(0, -g, -1.02), 0.85, y0); else this.poner(PALO, cx - 0.1, cz + 0.95 + i * 0.13, 0.07, E(0, 0.1 * i), 0.9);
    }
    if (e.terminado) this.encender(cx, y0, cz);
  }
  /** El fuego se arma una sola vez y después solo se ubica: armarlo cada vez trababa el juego. */
  private armarFuego() {
    // Las llamas claras están adentro de la roja: se adelantan un poco para que se vean.
    const color = (c: string, adelante: number) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -adelante });
    const rojo = color('#e8561c', 0), naranja = color('#ff9a26', 24000), claro = color('#ffe27a', 40000);
    const forma = [[0.6, 0], [1, 0.15], [0.84, 0.38], [0.4, 0.7], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
    const llama = (r: number, h: number, mat: THREE.Material, y: number, giro = -1) => { const m = new THREE.Mesh(new THREE.LatheGeometry(forma, 7).scale(r, h, r), mat); m.position.set(giro < 0 ? 0 : Math.cos(giro) * 0.27, y, giro < 0 ? 0 : Math.sin(giro) * 0.27); m.renderOrder = 1; this.fuego.add(m); this.llamas.push(m); };
    llama(0.36, 1, rojo, 0.1); llama(0.25, 0.7, naranja, 0.12); llama(0.14, 0.42, claro, 0.14);
    for (let i = 0; i < 3; i++) llama(0.14, 0.55, i % 2 ? naranja : rojo, 0.12, i * 2.1);
    this.resplandor.position.y = 0.12; this.resplandor.renderOrder = 3; this.humo.position.y = 1; this.humo.frustumCulled = false;
    this.fuego.add(this.resplandor, this.humo); this.fuego.visible = false;
  }
  encender(x: number, y: number, z: number) { this.fuego.position.set(x, y, z); this.fuego.visible = true; }
  /** Vuelven a verse después de haber hecho las sombras. */
  reponer() { for (const x of this.quietos.children) if (x instanceof THREE.InstancedMesh && !x.count) x.count = x.userData.eran as number; }
  animar(reloj: number) {
    if (!this.fuego.visible) return;
    const t = Math.floor(reloj * 9) / 9, o = new THREE.Object3D();
    this.llamas.forEach((m, fase) => { const k = Math.sin(t * 9 + fase * 2.3) * 0.5 + Math.sin(t * 5.3 + fase) * 0.5; m.scale.set(1 + k * 0.1, 1 + k * 0.24, 1 + k * 0.1); m.rotation.set(k * 0.1, 0, Math.sin(t * 7 + fase * 1.7) * 0.13); });
    this.resplandor.material.uniforms.f.value = 1 + 0.14 * Math.sin(t * 8);
    for (let i = 0; i < 9; i++) { const k = (t * 0.22 + i / 9) % 1; o.position.set(Math.sin(k * 5 + i) * 0.16 + k * 0.9, k * 3.4, k * 0.25); o.rotation.y = i; o.scale.setScalar((0.5 + k * 1.5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); this.humo.setMatrixAt(i, o.matrix); }
    this.humo.instanceMatrix.needsUpdate = true;
  }
}
