import * as THREE from 'three';
import { U } from './ambiente';

/**
 * Lo que se dobla al pasar. Un arbusto está hecho de varas que nacen juntas de la raíz: cada una se inclina entera desde ahí, con todas sus hojas y bayas, y ninguna hoja se estira.
 * Las que quedan a un costado del cuerpo se abren para ese lado, las de adelante van para adelante hasta que se zafan, y vuelven con un par de vaivenes.
 * Lo hace la tarjeta gráfica con dos puntos: dónde está el cuerpo y otro que lo sigue con atraso, que es el que las suelta de a poco.
 */
export const DECLARA_ROCE = 'uniform vec4 uCuerpo, uRastro; uniform vec2 uEmpuje;';
/** Cuánto se corre una mata de pasto que está en ese lugar. "alto" es la altura del punto: el pie no se mueve. */
export const ROCE = /* glsl */ `
  vec3 roce(vec2 lugar, float alto){
    vec2 d = lugar - uCuerpo.xy, e = lugar - uRastro.xy; float a = length(d), b = length(e), k = uCuerpo.z*smoothstep(0.7, 0.1, a)*alto;
    vec2 va = (d/(a + 0.12)*0.8 + uEmpuje*0.6)*k*0.34 + e/max(b, 0.2)*uRastro.z*smoothstep(1.2, 0.2, b)*alto*0.12*sin(uRastro.w + b*3.0);
    return vec3(va.x, -k*0.16, va.y);
  }`;
const VARAS = /* glsl */ `
  /** Hacia dónde empuja el cuerpo, parado en "c", a una vara que va de la raíz a la punta. Pasa por cero cuando el cuerpo la cruza: por eso no salta de un lado al otro. */
  vec2 empuja(vec2 c, vec2 raiz, vec2 punta){
    vec2 v = c - raiz, d = punta*clamp(dot(v, punta)/max(dot(punta, punta), 0.04), 0.25, 1.0) - v; float a = length(d);
    return smoothstep(0.52, 0.10, a)*(d/(a + 0.16) + uEmpuje*0.7);
  }
  /** Inclina un punto, contado desde la raíz, junto con su vara. "t": a qué altura de la vara cuelga, de 0 a 1. */
  vec3 inclinar(vec3 p, vec2 raiz, vec2 punta, float t, float azar, float tam){
    vec2 l = empuja(uCuerpo.xy, raiz, punta)*uCuerpo.z + empuja(uRastro.xy, raiz, punta)*0.45; float g = length(l); l *= (0.34 + 0.46*fract(azar*7.3))/max(1.0, g); // unas ceden más que otras
    l += vec2(cos(azar*41.0), sin(azar*41.0))*uRastro.z*smoothstep(1.4, 0.3, distance(raiz, uRastro.xy))*0.09*sin(uTiempo*(8.0 + 5.0*azar) + azar*31.0);
    g = length(l); if (g < 0.002) return p; vec2 u = l/g;
    g = min(g, max(0.0, 1.3 - atan(dot(punta, u), tam)))*mix(0.4, 1.0, t); // no se acuesta más que hasta el suelo
    float h = dot(p.xz, u), c = cos(g), s = sin(g); return vec3(p.x + u.x*(h*c + p.y*s - h), max(p.y*c - h*s, min(p.y, 0.05)), p.z + u.y*(h*c + p.y*s - h));
  }`;
/** De qué vara cuelga cada punto: la punta de la vara vista desde arriba (x, z), a qué altura de la vara va (0 a 1) y un número al azar. */
export type Vara = [number, number, number, number];
/** Para una planta que no viene separada en varas: las hojas de cada sector se mueven juntas, como si colgaran de la misma. */
export function varaEn(x: number, y: number, z: number, radio: number, alto: number): Vara {
  const g = Math.round((Math.atan2(z, x) / (2 * Math.PI)) * 11), afuera = Math.hypot(x, z) > radio * 0.45 ? 0.85 : 0.35, a = ((g + (afuera < 0.5 ? 0.5 : 0)) / 11) * 2 * Math.PI; return [Math.cos(a) * radio * afuera, Math.sin(a) * radio * afuera, Math.min(1, Math.max(0, y / alto)), ((((g + 11) % 11) + 1) * (afuera < 0.5 ? 0.618 : 0.414)) % 1];
}
/** Le pone sus varas a una planta. "hojas": cada par de triángulos es una hoja y no se puede partir; si no, va punto por punto. */
export function conVaras(g: THREE.BufferGeometry, hojas: boolean): THREE.BufferGeometry {
  if (g.getAttribute('vara')) return g; g.computeBoundingBox(); const p = g.getAttribute('position'), b = g.boundingBox!, radio = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), alto = b.max.y, d = new Float32Array(p.count * 4);
  if (hojas) for (let t = 0; t + 5 < g.index!.count; t += 6) { const v = [0, 1, 2, 3, 4, 5].map((k) => g.index!.getX(t + k)), c = [0, 0, 0]; for (const i of v) for (let k = 0; k < 3; k++) c[k] += p.getComponent(i, k) / 6; const vara = varaEn(c[0], c[1], c[2], radio, alto); for (const i of v) d.set(vara, i * 4); }
  else for (let i = 0; i < p.count; i++) d.set([p.getX(i), p.getZ(i), Math.min(1, Math.max(0, p.getY(i) / alto)), 0.5], i * 4);
  g.setAttribute('vara', new THREE.BufferAttribute(d, 4)); return g;
}
const COMO = {
  /** Una planta entera, con el atributo "vara" en cada punto. */
  mata: ['attribute vec4 vara;', 'transformed = transpose(im)*inclinar(im*transformed, raiz, (im*vec3(vara.x, 0.0, vara.y)).xz, vara.z, vara.w, tam)/(tam*tam);', 'instanceMatrix[3].xz'],
  /** Un racimo suelto: cada uno dice dónde está la raíz de su planta, contada desde él, y de qué vara cuelga. */
  racimo: ['attribute vec4 raizDe, varaDe;', 'transformed = transpose(im)*(inclinar(im*transformed - raizDe.xyz, raiz, varaDe.xy, varaDe.z, varaDe.w, raizDe.w) + raizDe.xyz)/(tam*tam);', 'instanceMatrix[3].xz + raizDe.xz'],
  /** Un junco: tallos finos que se doblan todos para el mismo lado. */
  junco: ['', 'transformed = transpose(im)*inclinar(im*transformed, raiz, vec2(0.0), clamp(transformed.y*0.8, 0.0, 1.0), fract(raiz.x*3.7), tam)/(tam*tam);', 'instanceMatrix[3].xz'],
} as const;
/** Hace que un material de plantas repetidas se aparte al pasar. */
export function apartar(mat: THREE.Material, como: keyof typeof COMO): void {
  const antes = mat.onBeforeCompile.bind(mat), [declara, mueve, raiz] = COMO[como];
  mat.onBeforeCompile = (s, r) => {
    antes(s, r); Object.assign(s.uniforms, { uCuerpo: U.uCuerpo, uRastro: U.uRastro, uEmpuje: U.uEmpuje, uTiempo: U.uTiempo });
    const tiempo = /uniform float[^;]*\buTiempo\b/.test(s.vertexShader) ? '' : 'uniform float uTiempo;';
    s.vertexShader = s.vertexShader.replace('void main() {', `${tiempo} ${DECLARA_ROCE} ${declara} ${VARAS}\nvoid main() {`).replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
      { vec2 raiz = ${raiz}; if (transformed.y > -20.0 && distance(raiz, uCuerpo.xy) < 2.8) { mat3 im = mat3(instanceMatrix); float tam = length(im[0]); ${mueve} } }
      #endif
      #include <project_vertex>`);
  };
}
export class Roce {
  private atras = new THREE.Vector2(1e6, 0); private fuerza = 0; private tiembla = 0; private fase = 0;
  /** "ve" y "vs", la velocidad con que se mueve el cuerpo. */
  actualizar(dt: number, lugar: THREE.Vector3, ve: number, vs: number) {
    const v = Math.hypot(ve, vs), m = Math.min(1, v / 2) / Math.max(v, 0.01), q = 1 - Math.exp(-dt * 7), e = U.uEmpuje.value; e.x += (ve * m - e.x) * q; e.y += (vs * m - e.y) * q;
    if (Math.hypot(lugar.x - this.atras.x, lugar.z - this.atras.y) > 4) this.atras.set(lugar.x, lugar.z); const k = 1 - Math.exp(-dt * 4.5); this.atras.x += (lugar.x - this.atras.x) * k; this.atras.y += (lugar.z - this.atras.y) * k;
    this.fuerza += ((v > 0.3 ? 1 : 0.85) - this.fuerza) * (1 - Math.exp(-dt * 6)); this.tiembla += (Math.min(1, v / 3) - this.tiembla) * (1 - Math.exp(-dt * (v > 0.3 ? 8 : 1.6))); this.fase = (this.fase + dt * 13) % (Math.PI * 2);
    U.uCuerpo.value.set(lugar.x, lugar.z, this.fuerza, lugar.y); U.uRastro.value.set(this.atras.x, this.atras.y, this.tiembla, this.fase);
  }
}
