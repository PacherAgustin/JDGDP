import * as THREE from 'three';
import type { Ambiente } from './ambiente';
import type { Herida } from '../sim/cuerpo';
import type { Piel } from '../sim/piel';
import { MEDIDAS } from './cuerpo';
import { type Cara, EXAMEN, FINO, lugarDe, PARTES, ponerHeridas } from './heridas';
import type { Personaje } from './personaje';
import { SOL } from './piel';
/** Lo que se marca en la hoja de heridas: la piel y las heridas que tiene, y, si se eligió algo, las zonas o la herida que quedan fuertes mientras el resto se apaga. */
export interface Examen { cara: Cara; piel: Piel; heridas: readonly Herida[]; zona?: number; herida?: number }
/** Dónde quedó cada parte en la foto, en centésimos desde la izquierda y desde arriba. */ export type Lugares = Record<string, [number, number]>;

const ARRIBA = new THREE.Vector3(0, 1, 0);
/** La luz del retrato: siempre la misma y desde el lado de quien mira, así se ve bien aunque afuera sea de noche. */
const LUZ = { sol: '#fff1dc', fuerza: 2.6, cielo: '#cfe0f2', suelo: '#8a7458', ambiente: 1.5, desde: [-0.45, 0.75, 0.9] };
/**
 * El personaje para las hojas: una foto suya, parado y de frente, con el fondo transparente. Es el mismo cuerpo del juego, así que muestra lo que lleva puesto, el sol y el barro.
 * Se saca solo al abrir la hoja o cuando cambia lo que lleva puesto. No toca la partida: usa la escena un momento y la deja como estaba.
 */
export class Retrato {
  private crudo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); private listo = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20); private plana = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private paso = new THREE.Scene(); private u = { tFoto: { value: this.crudo.texture } };
  constructor(private gl: THREE.WebGLRenderer, private escena: THREE.Scene, private amb: Ambiente, private personaje: Personaje) {
    this.paso.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // El cuerpo deja la transparencia casi en cero y lo que cuelga, en uno (ver `pixeles.ts`): el fondo se marca con un cuatro, que nadie usa.
      fragmentShader: `varying vec2 vUv; uniform sampler2D tFoto;
        void main(){ vec4 p = texture2D(tFoto, vUv); float suyo = clamp((4.0 - p.a)/3.0, 0.0, 1.0); vec3 c = p.rgb/max(suyo, 0.05);
          c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0); c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); gl_FragColor = vec4(c, suyo); }` })));
  }
  /** Lo dibuja en "lienzo", con la medida que ya tiene. "gira": cuánto se corre de estar de frente. */
  sacar(lienzo: HTMLCanvasElement, puesto: string[], gira = 0.75) { this.foto(lienzo, puesto, gira); }
  /** De frente o de espalda, con las heridas a la vista. Devuelve dónde quedó cada parte del cuerpo. */
  examinar(lienzo: HTMLCanvasElement, puesto: string[], e: Examen): Lugares {
    const antes = SOL.value.map((v) => v.clone()), algo = e.zona !== undefined || e.herida !== undefined, sexo = this.personaje.figura.sexo, gira = e.cara === 'frente' ? 0 : Math.PI;
    try {
      EXAMEN.value = 1; SOL.value.forEach((v, i) => { const k = algo && i !== e.zona ? 0.12 : 1; v.set(e.piel.rojo[i] * k, e.piel.bronce[i], e.piel.pela[i] * k); }); ponerHeridas(e.heridas.map((h, i) => (algo && i !== e.herida ? { ...h, fuerza: h.fuerza * 0.3 } : h)), sexo);
      const f = this.foto(lienzo, puesto, gira), pelo = f.peinados[0];
      // El pelo largo tapa la nuca y la espalda: del cuello para abajo se lo ve a través.
      if (e.cara === 'espalda' && sexo === 'mujer') { const abajo = document.createElement('canvas'); abajo.width = lienzo.width; abajo.height = lienzo.height; pelo.visible = false; try { this.foto(abajo, puesto, gira); } finally { pelo.visible = true; }
        const x = lienzo.getContext('2d')!, h = lienzo.height, g = x.createLinearGradient(0, h * 0.15, 0, h * 0.21); g.addColorStop(0, '#000f'); g.addColorStop(1, '#0004'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, lienzo.width, h); x.globalCompositeOperation = 'destination-over'; x.drawImage(abajo, 0, 0); x.globalCompositeOperation = 'source-over'; }
      const r: Lugares = {}; for (const p of PARTES) { const { c, afuera } = lugarDe(p, sexo, e.cara), v = f.en.afuera(f.K.en(p.hueso, c.addScaledVector(afuera, 0.04))).project(this.cam); r[p.id] = [50 + v.x * 50, 50 - v.y * 50]; } return r;
    } finally { EXAMEN.value = 0; SOL.value.forEach((v, i) => v.copy(antes[i])); ponerHeridas(e.heridas, sexo); }
  }
  private foto(lienzo: HTMLCanvasElement, puesto: string[], gira: number) {
    const w = lienzo.width, h = lienzo.height, { gl, escena, amb, personaje, cam } = this, f = personaje.posar(puesto, 0), o = f.grupo.position, alto = MEDIDAS[f.sexo].estatura * 1.07, medio = o.y + alto * 0.485;
    cam.top = alto / 2; cam.bottom = -alto / 2; cam.right = (alto / 2) * (w / h); cam.left = -cam.right; cam.updateProjectionMatrix(); cam.position.set(o.x + Math.sin(gira) * 6, medio + 0.9, o.z + Math.cos(gira) * 6); cam.lookAt(o.x, medio, o.z); cam.updateMatrixWorld();
    // Se guarda cómo estaba todo, se deja solo el cuerpo con la luz del retrato y después se devuelve.
    const { sol, cielo } = amb, vistos = escena.children.map((x) => x.visible), fondo = escena.background, partes = personaje.grupo.children, sombra = partes.map((x) => x.receiveShadow), antes = { ps: sol.position.clone(), cs: sol.color.clone(), fs: sol.intensity, cc: cielo.color.clone(), cg: cielo.groundColor.clone(), fc: cielo.intensity, visible: personaje.grupo.visible }, destino = gl.getRenderTarget(), limpio = gl.getClearColor(new THREE.Color()), claro = gl.getClearAlpha();
    for (const x of escena.children) x.visible = x === sol || x === sol.target || x === cielo || x === personaje.grupo; for (const x of partes) x.receiveShadow = false; escena.background = null;
    sol.position.set(...(LUZ.desde as [number, number, number])).applyAxisAngle(ARRIBA, gira - 0.75).multiplyScalar(50).add(sol.target.position); sol.updateMatrixWorld(); sol.color.set(LUZ.sol); sol.intensity = LUZ.fuerza; cielo.color.set(LUZ.cielo); cielo.groundColor.set(LUZ.suelo); cielo.intensity = LUZ.ambiente;
    this.crudo.setSize(w, h); this.listo.setSize(w, h); const px = new Uint8Array(w * h * 4);
    try {
      FINO.value = 1; gl.setRenderTarget(this.crudo); gl.setClearColor(0, 4); gl.clear(); gl.render(escena, cam); gl.setRenderTarget(this.listo); gl.setClearColor(0, 0); gl.clear(); gl.render(this.paso, this.plana); gl.readRenderTargetPixels(this.listo, 0, 0, w, h, px);
    } finally {
      FINO.value = 0; gl.setRenderTarget(destino); gl.setClearColor(limpio, claro); escena.children.forEach((x, i) => (x.visible = vistos[i])); partes.forEach((x, i) => (x.receiveShadow = sombra[i])); escena.background = fondo;
      sol.position.copy(antes.ps); sol.updateMatrixWorld(); sol.color.copy(antes.cs); sol.intensity = antes.fs; cielo.color.copy(antes.cc); cielo.groundColor.copy(antes.cg); cielo.intensity = antes.fc;
    }
    const foto = new ImageData(w, h); for (let y = 0; y < h; y++) foto.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); lienzo.getContext('2d')!.putImageData(foto, 0, 0); return f;
  }
}
