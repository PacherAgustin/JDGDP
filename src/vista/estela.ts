import * as THREE from 'three';
import { U } from './ambiente';

/**
 * Las ondas que deja el cuerpo en el agua. Es una hoja de agua chica y de pocos puntos que se mueve con la cuenta de las olas de verdad:
 * los círculos, la estela en V y los cruces salen solos. Está pegada al mundo y da la vuelta, así que se puede nadar sin fin.
 * Solo trabaja cuando hay alguien en el agua, y unos segundos más hasta que se calma.
 */
export const LADO_ESTELA = 14; const PUNTOS = 192, PASO = 1 / 60, FUENTES = 6;
export const ESTELA = /* glsl */ `
  uniform sampler2D uEstela; uniform vec4 uEstelaCaja;
  /** Inclinación de la superficie (x, y) y altura (z) de las ondas del cuerpo. */
  vec3 estela(vec2 p){
    vec2 lejos = abs(p - uEstelaCaja.xy); float dentro = uEstelaCaja.z*smoothstep(${(LADO_ESTELA * 0.49).toFixed(2)}, ${(LADO_ESTELA * 0.4).toFixed(2)}, max(lejos.x, lejos.y)); if (dentro <= 0.0) return vec3(0.0);
    vec2 u = p/${LADO_ESTELA.toFixed(1)}; float e = ${(1.25 / PUNTOS).toFixed(6)}, h = texture2D(uEstela, u).x;
    return vec3(texture2D(uEstela, u + vec2(e, 0.0)).x - texture2D(uEstela, u - vec2(e, 0.0)).x, texture2D(uEstela, u + vec2(0.0, e)).x - texture2D(uEstela, u - vec2(0.0, e)).x, h)*dentro;
  }`;
interface Gota { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; piso: number }
/** Lo que hace falta saber del cuerpo para mover el agua. */
export interface EnAgua { lugar: THREE.Vector3; /** Metros de agua donde está parado. */ hondo: number; nado: number; ve: number; vs: number; /** Pies y manos: dónde están y si acaban de tocar el agua. */ golpes: { x: number; z: number; fuerza: number }[]; /** Cuánto chorrea, de 0 a 1. */ moja: number; /** Cuánto transpira, de 0 a 1. */ suda: number }

export class Estela {
  readonly gotas: THREE.InstancedMesh; private vivas: Gota[] = [];
  private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; private escena = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private mat: THREE.ShaderMaterial;
  private fuentes = Array.from({ length: FUENTES }, () => new THREE.Vector4()); private pendientes: THREE.Vector4[] = []; private resto = 0; private calma = 99; private sirve: boolean; private centro = new THREE.Vector2(); private estaba = 0; private limpia = false;
  constructor(gl: THREE.WebGLRenderer) {
    this.sirve = !!(gl.extensions.get('EXT_color_buffer_half_float') || gl.extensions.get('EXT_color_buffer_float'));
    const hacer = () => new THREE.WebGLRenderTarget(PUNTOS, PUNTOS, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false }); this.a = hacer(); this.b = hacer();
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tAntes: { value: null }, uCentroE: { value: this.centro }, uFuentes: { value: this.fuentes } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `varying vec2 vU; uniform sampler2D tAntes; uniform vec2 uCentroE; uniform vec4 uFuentes[${FUENTES}];
        void main(){
          const float L = ${LADO_ESTELA.toFixed(1)}, e = ${(1 / PUNTOS).toFixed(7)};
          vec2 rel = vU*L - uCentroE; rel -= L*floor(rel/L + 0.5); // dónde cae este punto, contado desde el centro
          vec2 h = texture2D(tAntes, vU).xy;
          float lados = texture2D(tAntes, vU + vec2(e, 0.0)).x + texture2D(tAntes, vU - vec2(e, 0.0)).x + texture2D(tAntes, vU + vec2(0.0, e)).x + texture2D(tAntes, vU - vec2(0.0, e)).x;
          float nueva = (2.0*h.x - h.y + (lados - 4.0*h.x)*0.16)*0.988;
          for (int i = 0; i < ${FUENTES}; i++) { vec2 d = rel - uFuentes[i].xy; float r = uFuentes[i].z; nueva += uFuentes[i].w*exp(-dot(d, d)/(r*r)); }
          float borde = smoothstep(0.5, 0.42, max(abs(rel.x), abs(rel.y))/L); // en el borde se apagan: ahí entra agua nueva
          gl_FragColor = vec4(clamp(nueva, -1.0, 1.0)*borde, h.x*borde, 0.0, 1.0);
        }` });
    this.escena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.escena.children[0].frustumCulled = false;
    this.gotas = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.75, depthWrite: false }), 72); this.gotas.frustumCulled = false; this.gotas.count = 0; this.gotas.renderOrder = 3;
  }
  /** Tira gotas hacia arriba y afuera. Son adorno: no pasan por la simulación, y por eso acá se puede usar el azar del navegador. */
  private salpicar(x: number, y: number, z: number, cuantas: number, fuerza: number, piso: number, ve = 0, vs = 0) {
    for (let i = 0; i < cuantas && this.vivas.length < 72; i++) { const g = Math.random() * 6.283, v = fuerza * (0.35 + Math.random() * 0.65); this.vivas.push({ x: x + Math.cos(g) * 0.09, y, z: z + Math.sin(g) * 0.09, vx: Math.cos(g) * v * 0.6 + ve * 0.35, vy: v * (0.9 + Math.random() * 0.7), vz: Math.sin(g) * v * 0.6 + vs * 0.35, r: 0.012 + Math.random() * 0.02, piso }); }
  }
  private onda(x: number, z: number, radio: number, cuanto: number) { if (this.pendientes.length < 18) this.pendientes.push(new THREE.Vector4(x, z, radio, cuanto)); }
  /** Junta lo que hizo el cuerpo en este cuadro, y mueve el agua a pasos iguales. "lejos": con la cámara alejada no se ve, así que no se hace. */
  actualizar(gl: THREE.WebGLRenderer, dt: number, c: EnAgua, lejos: boolean) {
    const v = Math.hypot(c.ve, c.vs), { lugar: l } = c, dentro = c.hondo > 0.03;
    if (dentro && !lejos) {
      this.calma = 0;
      if (this.estaba <= 0.03 && v > 1) this.salpicar(l.x, 0.02, l.z, Math.round(3 + v * 1.5), 0.8 + v * 0.35, -9, c.ve, c.vs);
      // El cuerpo empuja el agua de adelante y deja un hueco atrás: con eso, la estela en V sale sola.
      if (v > 0.25) { const k = Math.min(1, c.hondo * 1.4 + 0.12) * Math.min(1, v / 2.6) * (1 + c.nado * 0.3) * dt * 60, r = 0.16 + 0.16 * Math.min(1, c.hondo), ex = c.ve / v, ez = c.vs / v, a = 0.2 + 0.45 * c.nado; this.onda(l.x + ex * a, l.z + ez * a, r, 0.012 * k); this.onda(l.x - ex * a * 0.6, l.z - ez * a * 0.6, r, -0.012 * k); }
    } else this.calma += dt;
    for (const g of c.golpes) { if (!lejos) { this.calma = 0; this.onda(g.x, g.z, 0.16, -0.45 * g.fuerza); if (g.fuerza > 0.25) this.salpicar(g.x, 0.02, g.z, Math.round(g.fuerza * 6), 0.7 + g.fuerza * 1.2, -9, c.ve, c.vs); } }
    // Recién salido del agua, chorrea.
    if (!dentro && c.moja > 0.35 && !lejos && Math.random() < dt * 26 * (c.moja - 0.3)) { const g = Math.random() * 6.283, alto = 0.25 + Math.random() * 0.8; this.vivas.length < 72 && this.vivas.push({ x: l.x + Math.cos(g) * 0.2, y: l.y + alto, z: l.z + Math.sin(g) * 0.2, vx: c.ve * 0.5, vy: 0, vz: c.vs * 0.5, r: 0.013, piso: l.y }); }
    // Transpirando, le caen gotas de la frente.
    if (!dentro && c.suda > 0.15 && !lejos && Math.random() < dt * 5 * c.suda && this.vivas.length < 72) { const g = Math.random() * 6.283; this.vivas.push({ x: l.x + Math.cos(g) * 0.13, y: l.y + 1.35 + Math.random() * 0.2, z: l.z + Math.sin(g) * 0.13, vx: c.ve * 0.6 + Math.cos(g) * 0.2, vy: 0.1, vz: c.vs * 0.6 + Math.sin(g) * 0.2, r: 0.011, piso: l.y }); }
    this.estaba = c.hondo; this.caer(dt);
    if (!this.sirve || this.calma > 5) { U.uEstelaCaja.value.z = 0; this.pendientes.length = 0; if (!this.limpia && this.sirve) { this.limpia = true; for (const t of [this.a, this.b]) { gl.setRenderTarget(t); gl.setClearColor(0, 0); gl.clear(); } gl.setRenderTarget(null); } return; }
    this.limpia = false; this.centro.set(l.x, l.z); this.resto = Math.min(this.resto + dt, PASO * 3); const fondo = gl.autoClear; gl.autoClear = false;
    while (this.resto >= PASO) {
      this.resto -= PASO; for (const f of this.fuentes) { const p = this.pendientes.shift(); if (p) f.set(p.x - l.x, p.y - l.z, p.z, p.w); else f.set(0, 0, 1, 0); }
      this.mat.uniforms.tAntes.value = this.a.texture; gl.setRenderTarget(this.b); gl.render(this.escena, this.cam); [this.a, this.b] = [this.b, this.a];
    }
    gl.setRenderTarget(null); gl.autoClear = fondo; U.uEstela.value = this.a.texture; U.uEstelaCaja.value.set(l.x, l.z, Math.min(1, Math.max(0, (5 - this.calma) / 1.5)), 0);
  }
  /** La primera vez siempre tarda más: se hace un paso detrás de la pantalla de carga. */
  calentar(gl: THREE.WebGLRenderer) { if (!this.sirve) return; this.mat.uniforms.tAntes.value = this.b.texture; gl.setRenderTarget(this.a); gl.render(this.escena, this.cam); gl.setRenderTarget(null); U.uEstela.value = this.a.texture; this.limpia = false; }
  private caer(dt: number) {
    if (!this.vivas.length && !this.gotas.count) return; const m = new THREE.Matrix4(); this.vivas = this.vivas.filter((g) => { g.vy -= 9.8 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const cae = g.vy < 0 && g.y < Math.max(0, g.piso); if (cae && g.piso < -1) this.onda(g.x, g.z, 0.09, -0.03); return !cae; });
    this.vivas.forEach((g, i) => { const largo = 1 + Math.min(1.2, Math.abs(g.vy) * 0.25); m.makeScale(g.r, g.r * largo, g.r).setPosition(g.x, g.y, g.z); this.gotas.setMatrixAt(i, m); }); this.gotas.count = this.vivas.length; this.gotas.instanceMatrix.needsUpdate = true;
  }
}
