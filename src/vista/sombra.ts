import * as THREE from 'three';
import type { Ambiente } from './ambiente';
import { U } from './ambiente';

/**
 * La sombra del personaje. La de los árboles se dibuja cada tanto porque cuesta mucho, y él se mueve en todos los cuadros: por eso va aparte.
 * Además, cada pie oscurece apenas el suelo que toca, también a la sombra: sin eso, en el bosque parece que flota.
 * Se dibuja su silueta vista desde el sol en una imagen chica, y se la apoya sobre un paño que copia el suelo hacia donde cae la sombra. Donde ya hay sombra de otra cosa, no oscurece más.
 */
const LADO = 256, LARGO = 30, ANCHO = 12;
export class SombraPropia {
  readonly parche: THREE.Mesh; private mapa = new THREE.WebGLRenderTarget(LADO, LADO, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 60);
  private u = { tSilueta: { value: this.mapa.texture }, uDesde: { value: new THREE.Matrix4() }, uFuerza: { value: 0 }, uPie: { value: new THREE.Vector3() }, uMetro: { value: 1 }, uReal: U.uReal, uPisa: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 9)) }, uToca: { value: 0 } }; private antes = new THREE.Color();
  constructor(private altura: (e: number, s: number) => number) {
    const g = new THREE.PlaneGeometry(1, 1, LARGO, ANCHO), n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const m = new THREE.ShadowMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('void main() {', 'uniform mat4 uDesde; varying vec3 vSil; varying vec3 vPiso;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPiso = position; vSil = (uDesde*vec4(position, 1.0)).xyz*0.5 + 0.5;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D tSilueta; uniform float uFuerza, uMetro, uReal; uniform vec3 uPie; uniform vec4 uPisa[4]; uniform float uToca; varying vec3 vSil; varying vec3 vPiso;
        float hay(vec2 q){ return texture2D(tSilueta, q).a; }
        void main() {`).replace(/gl_FragColor = [^;]+;/, `
        // Junto a los pies es nítida, y más suave cuanto más lejos está la parte del cuerpo que la hace.
        float r = uReal > 0.5 ? uMetro*clamp(0.012 + 0.022*distance(vPiso.xz, uPie.xz), 0.0, 0.07) : uMetro*0.012, s = 0.0; float g = fract(52.98*fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584))))*6.283;
        for (int i = 0; i < 6; i++) { float a = g + float(i)*2.4; s += hay(vSil.xy + vec2(cos(a), sin(a))*r*sqrt((float(i) + 0.5)/6.0)); } s /= 6.0;
        if (uReal < 0.5) s = step(0.5, s);
        s *= step(max(abs(vSil.x - 0.5), abs(vSil.y - 0.5)), 0.495); float junto = 0.0; for (int i = 0; i < 4; i++) { float d = distance(vPiso.xz, uPisa[i].xz)/0.15, alza = max(0.0, uPisa[i].w); junto = max(junto, (1.0 - smoothstep(0.35, 1.0 + alza*3.0, d))*exp(-alza*9.0)); }
        if (uReal < 0.5) junto = floor(junto*2.0 + 0.35)*0.5; float a = max(uFuerza*s*getShadowMask(), junto*uToca); if (a < 0.01) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);`).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
    };
    this.parche = new THREE.Mesh(g, m); this.parche.frustumCulled = false; this.parche.receiveShadow = true; this.parche.renderOrder = -1;
  }
  /** "pies": dónde está cada pie en el mundo. "medio": cuántos metros entran a cada lado del centro. "cuanto": de 0 a 1, para apagarla en el agua o de lejos. */
  actualizar(gl: THREE.WebGLRenderer, bultos: THREE.Scene, lugar: THREE.Vector3, amb: Ambiente, medio: number, cuanto: number, pies: { x: number; y: number; z: number }[]) {
    const luz = (c: THREE.Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11, { dir } = amb, directa = amb.sol.intensity * luz(amb.sol.color) * dir.y, pareja = amb.cielo.intensity * luz(amb.cielo.color), f = (this.u.uFuerza.value = cuanto * Math.min(0.78, directa / (directa + pareja + 1e-6))); this.parche.visible = cuanto > 0.03; if (!this.parche.visible) return;
    this.u.uToca.value = 0.42 * cuanto; this.u.uPisa.value.forEach((v, i) => { const q = pies[i]; if (q) v.set(q.x, q.y, q.z, q.y - this.altura(q.x, q.z) - 0.02); else v.w = 9; });
    const plano = Math.hypot(dir.x, dir.z) || 1e-6, ex = -dir.x / plano, ez = -dir.z / plano, llega = Math.min(9, (1.95 * plano) / dir.y), c = this.cam, h = medio + 0.95; // desde el sol, el cuerpo entero mide a lo sumo esto
    c.left = c.bottom = -h; c.right = c.top = h; c.position.set(lugar.x, lugar.y + 0.85, lugar.z).addScaledVector(dir, 30); c.lookAt(lugar.x, lugar.y + 0.85, lugar.z); c.updateMatrixWorld(); c.updateProjectionMatrix(); this.u.uDesde.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.u.uPie.value.copy(lugar); this.u.uMetro.value = 1 / (2 * h);
    // El paño arranca un poco antes de los pies y llega hasta donde cae la cabeza.
    const p = this.parche.geometry.getAttribute('position') as THREE.BufferAttribute, atras = medio * 0.9, largo = llega + atras + 0.8; let i = 0;
    for (let b = 0; b <= ANCHO; b++) for (let a = 0; a <= LARGO; a++, i++) { const l = (a / LARGO) * largo - atras, w = (b / ANCHO - 0.5) * 2 * (medio + 0.15), x = lugar.x + ex * l - ez * w, z = lugar.z + ez * l + ex * w; p.setXYZ(i, x, this.altura(x, z) + 0.012, z); }
    p.needsUpdate = true; if (f < 0.03) return; const antes = gl.getRenderTarget(), alfa = gl.getClearAlpha(); gl.getClearColor(this.antes); gl.setRenderTarget(this.mapa); gl.setClearColor(0, 0); gl.clear(); gl.render(bultos, c); gl.setRenderTarget(antes); gl.setClearColor(this.antes, alfa);
  }
}
