import * as THREE from 'three';
import propia from '../datos/paleta-cuerpo.json';
import paleta from '../datos/paleta.json';
import { U } from './ambiente';
import { Oclusion } from './sombras';

/** De un color sRGB (0 a 1) a un espacio donde la distancia se parece a la que ve el ojo (OKLab). */
function aOklab(r: number, g: number, b: number): [number, number, number] {
  const f = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  r = f(r); g = f(g); b = f(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Tabla que lleva cualquier color al más parecido de una paleta. Con varias paletas, una tabla atrás de la otra. */
function tabla(...paletas: string[][]): THREE.Data3DTexture {
  const N = 40, d = new Uint8Array(N * N * N * 4 * paletas.length); paletas.forEach((colores, m) => {
  const pal = colores.map((h) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return { c, o: aOklab(c[0] / 255, c[1] / 255, c[2] / 255) }; });
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const o = aOklab(r / (N - 1), g / (N - 1), b / (N - 1)); let mejor = 1e9, c = pal[0].c;
    for (const p of pal) { const q = (o[0] - p.o[0]) ** 2 + 1.6 * ((o[1] - p.o[1]) ** 2 + (o[2] - p.o[2]) ** 2); if (q < mejor) { mejor = q; c = p.c; } }
    d.set([c[0], c[1], c[2], 255], ((m * N + b) * N * N + g * N + r) * 4);
  } });
  const t = new THREE.Data3DTexture(d, N, N, N * paletas.length); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

/** Cuántos fuegos alumbran a la vez: los más cercanos a la vista. */
export const FUEGOS = 4;
/** Dibuja la escena en chico, la pasa a la paleta, marca contornos y la agranda con píxeles nítidos. */
export class Pixeles {
  readonly destino = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  private oclusion = new Oclusion(); private fina = false;
  private u = { tOclusion: { value: this.oclusion.destino.texture }, uOclusion: { value: 0 }, tColor: { value: this.destino.texture }, tFondo: { value: this.destino.depthTexture }, tTabla: { value: tabla(Object.values(paleta).flat()) }, tCuerpo: { value: tabla([...propia.piel, ...propia.ojos], [...propia.tela, ...propia.barro], [...propia.pelo, ...propia.barro], [...propia.piel, ...propia.quemada], [...propia.piel, ...propia.barro, ...propia.polvo], [...propia.piel, ...propia.herida]) }, uCaja: { value: new THREE.Vector4(0, 0, 0, 0) }, uLinea: { value: 1 }, uCuantoPixel: { value: 0.6 }, uTam: { value: new THREE.Vector2() }, uCorre: { value: new THREE.Vector2() }, uRango: { value: 1 }, uContorno: { value: 0.4 }, uPaleta: { value: 1 }, uSat: { value: 1.12 }, uTinte: { value: new THREE.Color(1.05, 1.08, 1.12) }, uSombra: { value: new THREE.Color(0.004, 0.006, 0.01) },
    uAire: { value: new THREE.Vector4() }, /** La bruma de lo bajo: desde qué altura, hasta cuál y cuánta. */ uBajo: { value: new THREE.Vector3() }, uBruma: U.uBruma, uHora: { value: new THREE.Color(1, 1, 1) }, uNoche: { value: 0 }, uMal: { value: new THREE.Vector3() }, uReal: U.uReal, uInversa: { value: new THREE.Matrix4() }, uFuegos: { value: Array.from({ length: FUEGOS }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  /** En 0 muestra los colores sin pasar por la paleta; sirve para armarla (herramientas/preparar-paleta.py). */
  set conPaleta(v: boolean) { this.u.uPaleta.value = v ? 1 : 0; }
  private escena = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor() {
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `varying vec2 vUv; precision highp sampler3D;
        uniform sampler2D tColor, tFondo, tOclusion; uniform float uOclusion; uniform sampler3D tTabla, tCuerpo; uniform vec4 uCaja; uniform float uLinea, uCuantoPixel; uniform vec2 uTam, uCorre; uniform float uRango, uContorno, uPaleta, uSat; uniform vec3 uTinte, uSombra, uHora; uniform float uNoche, uReal; uniform vec3 uMal; uniform vec4 uAire; uniform vec3 uBajo, uBruma; uniform mat4 uInversa; uniform vec4 uFuegos[4];
        float fondo(ivec2 p){ return texelFetch(tFondo, clamp(p, ivec2(0), ivec2(uTam)-1), 0).r*uRango; }
        float es(float a){ return clamp((1.0 - a)/0.8, 0.0, 1.0); }
        vec3 suColor(vec3 c, float a){ ivec3 k = ivec3(c*39.0 + 0.5); k.z += 40*int(clamp(a*16.0 + 0.5, 0.0, 5.9)); return texelFetch(tCuerpo, k, 0).rgb; }
        void main(){
          ivec2 p = clamp(ivec2(floor(vUv*uTam + uCorre)), ivec2(0), ivec2(uTam)-1);
          // Donde está el personaje, la escena deja la transparencia casi en cero: 0 la piel, 1/16 la tela, 2/16 el pelo, 3/16 la piel quemada, 4/16 la embarrada y 5/16 una herida. Así se sabe qué puntos son suyos y con qué colores van.
          vec4 punto = uReal > 0.5 ? texture2D(tColor, vUv + uCorre/uTam) : texelFetch(tColor, p, 0); vec3 c = punto.rgb; float suyo = es(punto.a);
          // Vista nublada: la imagen se junta con la de al lado, que se corre despacio, y se cierran los bordes. Solo trabaja si se siente mal.
          if (uMal.x > 0.01) {
            vec2 d = vec2(uMal.y, uMal.z)*uMal.x*0.006, r = vec2(uTam.y/uTam.x, 1.0)*0.0028*uMal.x, v = vUv + uCorre/uTam;
            vec3 o = texture2D(tColor, v + d).rgb + texture2D(tColor, v - d).rgb + texture2D(tColor, v + r).rgb + texture2D(tColor, v - r).rgb + texture2D(tColor, v + vec2(r.x, -r.y)).rgb + texture2D(tColor, v + vec2(-r.x, r.y)).rgb;
            c = mix(c, o/6.0, min(0.9, uMal.x*1.3)); c *= 1.0 - uMal.x*0.55*smoothstep(0.35, 0.85, length(vUv - 0.5)*1.25);
          }
          if (uReal < 0.5 && suyo < 0.5) { float salto = max(max(fondo(p+ivec2(1,0)), fondo(p-ivec2(1,0))), max(fondo(p+ivec2(0,1)), fondo(p-ivec2(0,1)))) - fondo(p); float bajo = min(punto.a, min(min(texelFetch(tColor, clamp(p+ivec2(1,0), ivec2(0), ivec2(uTam)-1), 0).a, texelFetch(tColor, clamp(p-ivec2(1,0), ivec2(0), ivec2(uTam)-1), 0).a), min(texelFetch(tColor, clamp(p+ivec2(0,1), ivec2(0), ivec2(uTam)-1), 0).a, texelFetch(tColor, clamp(p-ivec2(0,1), ivec2(0), ivec2(uTam)-1), 0).a))); if (salto > 0.9) c *= mix(1.0, uContorno, smoothstep(0.9, 1.5, salto)*(bajo > 0.35 && bajo < 0.97 ? 0.35*(1.0 - bajo) : 1.0)); } // contorno: lo que tapa a algo que está más atrás. Lo del personaje que está bajo el agua queda a medio transparentar, y casi no lo lleva
          // El personaje lleva una línea alrededor, del color de lo que bordea pero oscuro, y otra más suave donde un brazo o una pierna pasa por delante del resto.
          if (vUv.x > uCaja.x && vUv.y > uCaja.y && vUv.x < uCaja.z && vUv.y < uCaja.w) {
            float yo = fondo(p), linea = 0.0, dentro = 0.0, n = 0.0; vec3 suya = vec3(0.0);
            for (int i = 0; i < 8; i++) {
              if (i > 3 && uReal < 0.5) break; // con píxeles, solo los cuatro vecinos: las esquinas quedan limpias
              vec2 d = i < 4 ? vec2(i < 2 ? float(i*2 - 1) : 0.0, i < 2 ? 0.0 : float(i*2 - 5)) : vec2(float((i & 1)*2 - 1), float((i & 2) - 1))*0.71; ivec2 q = clamp(p + ivec2(floor(d*uLinea + 0.5)), ivec2(0), ivec2(uTam)-1); vec4 v = texelFetch(tColor, q, 0); float e = es(v.a), z = fondo(q);
              if (e > 0.5) { dentro = max(dentro, smoothstep(0.08, 0.16, yo - z)); if (z < yo + 0.04) { linea = max(linea, e); suya += v.rgb; n += 1.0; } }
            }
            if (n > 0.0) c = mix(c, suya/n*vec3(0.16, 0.12, 0.11) + c*0.10, linea*(1.0 - suyo)*(uReal > 0.5 ? 0.62 : 1.0));
            c *= 1.0 - dentro*suyo*(uReal > 0.5 ? 0.30 : 0.42);
          }
          if (uOclusion > 0.0) {
            // Se promedian los vecinos que están a la misma profundidad. Oscurece menos donde ya da el sol, y deja la sombra un poco fría.
            vec2 q = (vec2(p) + 0.5)*0.5 - 0.5; ivec2 b = ivec2(floor(q + 0.5)), tope = textureSize(tOclusion, 0) - 1; float z = texelFetch(tFondo, p, 0).r, suma = 0.0, peso = 0.0;
            for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { vec3 t = texelFetch(tOclusion, clamp(b + ivec2(i, j) - ivec2(q.x < float(b.x), q.y < float(b.y)), ivec2(0), tope), 0).rgb; float w = 1.0/(0.06 + abs(t.g + t.b/255.0 - z)*uRango); suma += t.r*w; peso += w; }
            float tapa = pow(max(1.0 - suma/peso, 0.0), 1.15) /* sin el tope, donde nada tapa el redondeo puede dar un pelo menos que cero: esa potencia no existe, y en el iPhone sale una mancha negra */*uOclusion*mix(1.0, 0.55, smoothstep(0.10, 0.55, dot(c, vec3(0.3,0.59,0.11)))); c *= 1.0 - tapa*vec3(0.98,0.93,0.80);
          }
          if (uAire.a > 0.0) c = mix(c, uAire.rgb, uAire.a*(0.35 + 0.65*vUv.y)); // bruma: más espesa a lo lejos
          if (uBajo.z > 0.005 && suyo < 0.5) { // en lo bajo se junta bruma; al personaje no lo toca
            vec3 w = vec3((vec2(p) + 0.5)/uTam*2.0 - 1.0, texelFetch(tFondo, p, 0).r*2.0 - 1.0); float alto = uInversa[0].y*w.x + uInversa[1].y*w.y + uInversa[2].y*w.z + uInversa[3].y;
            c = mix(c, mix(uBruma, vec3(dot(uBruma, vec3(0.33))), 0.3)*0.62, uBajo.z*(uReal > 0.5 ? 1.0 : 0.3)*(1.0 - smoothstep(uBajo.x, uBajo.y, alto)));
          }
          c = c*(uReal > 0.5 ? vec3(1.06, 1.0, 0.97) : uTinte) + uSombra;
          c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0);
          c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c));
          float l = dot(c, vec3(0.3,0.59,0.11)); c = clamp(mix(vec3(l), c, uReal > 0.5 ? 0.9 : uSat), 0.0, 1.0);
          // Lo que está bajo el agua ya no es de un solo material: va con los colores del mundo.
          bool seco = punto.a < 0.32; vec3 enPaleta = seco ? suColor(c, punto.a) : texelFetch(tTabla, ivec3(c*39.0+0.5), 0).rgb;
          if (uReal > 0.5 && seco) c = mix(c, suColor(c, punto.a), suyo*uCuantoPixel);
          float v = max(c.r, max(c.g, c.b)), q = (floor(v*7.0)+0.5)/7.0; vec3 liso = c*mix(1.0, q/max(v, 0.01), 0.75);
          // La hora tiñe la imagen ya terminada: así la noche no gasta colores de la paleta. Cerca de un fuego vuelve la luz, en escalones.
          vec3 hora = uHora;
          if (uNoche > 0.01) {
            vec4 w = uInversa*vec4((vec2(p)+0.5)/uTam*2.0-1.0, texelFetch(tFondo, p, 0).r*2.0-1.0, 1.0); float luz = 0.0;
            for (int i = 0; i < 4; i++) { float q = 1.0 - length((w.xyz/w.w - uFuegos[i].xyz)*vec3(1.0,1.2,1.0))/9.5; luz = max(luz, uFuegos[i].w*clamp(q, 0.0, 1.0)); }
            float trama = mod(float(p.x + p.y), 2.0)*0.5 + 0.25; if (uReal < 0.5) luz = floor(luz*7.0 + trama)/7.0;
            hora = mix(hora, vec3(1.2,0.92,0.60), clamp(luz*1.7, 0.0, 1.0)*uNoche);
          }
          gl_FragColor = vec4(min((uReal > 0.5 ? c : mix(liso, enPaleta, uPaleta))*hora, vec3(1.0)), 1.0);
        }` });
    this.escena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  }
  /** Bordes suavizados, y si al agrandar se mezclan los puntos vecinos. */
  calidad(real: boolean, suavizado: number, fina: boolean) {
    this.fina = fina; this.u.uOclusion.value = fina ? 1 : 0;
    const t = this.destino, n = real ? suavizado : 0, f = real ? THREE.LinearFilter : THREE.NearestFilter; if (t.samples === n && t.texture.magFilter === f) return;
    t.samples = n; t.texture.magFilter = t.texture.minFilter = f; t.dispose();
  }
  tamano(w: number, h: number) { this.destino.setSize(w, h); this.u.uTam.value.set(w, h); this.oclusion.tamano(w, h); }
  /** Color de la hora, cuánto es de noche y dónde hay fuego encendido. */
  iluminar(tinte: THREE.Color, noche: number, aire: THREE.Color, bruma: number, fuegos: THREE.Vector3[], cerca: THREE.Vector3, vaiven: number) {
    this.u.uAire.value.set(aire.r, aire.g, aire.b, bruma); this.u.uHora.value.copy(tinte); this.u.uNoche.value = noche;
    const l = fuegos.length > FUEGOS ? [...fuegos].sort((a, b) => a.distanceToSquared(cerca) - b.distanceToSquared(cerca)) : fuegos;
    this.u.uFuegos.value.forEach((v, i) => { const f = l[i]; if (f) v.set(f.x, f.y + 0.6, f.z, vaiven); else v.w = 0; });
  }
  /** Dónde está el personaje en la pantalla, de 0 a 1 (izquierda, abajo, derecha, arriba): solo ahí se busca su contorno. "linea": cuántos puntos del dibujo mide. */
  enfocar(caja: THREE.Vector4, linea: number) { this.u.uCaja.value.copy(caja); this.u.uLinea.value = linea; }
  /** Cuánto se le nubla la vista, de 0 a 1. */ nublar(cuanto: number, reloj: number) { this.u.uMal.value.set(cuanto, Math.sin(reloj * 0.9), 0.4 * Math.sin(reloj * 0.63)); }
  /** La bruma de lo bajo: ver `Desnivel` en `cuestas.ts`. */ get bajo(): THREE.Vector3 { return this.u.uBajo.value; }
  /** Se apaga un momento al medir. */ set contacto(si: boolean) { this.apagada = !si; this.u.uOclusion.value = this.fina && si ? 1 : 0; }
  private apagada = false;
  dibujar(gl: THREE.WebGLRenderer, escena: THREE.Scene, cam: THREE.OrthographicCamera, corre: THREE.Vector2) {
    this.u.uCorre.value.copy(corre); this.u.uInversa.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.u.uRango.value = cam.far - cam.near;
    gl.setRenderTarget(this.destino); gl.clear(); gl.render(escena, cam);
    if (this.fina && !this.apagada) this.oclusion.dibujar(gl, this.destino.depthTexture!, cam);
    gl.setRenderTarget(null); gl.render(this.escena, this.cam);
  }
}
