import * as THREE from 'three';
import { U } from './ambiente';

/**
 * Lo que se dobla al pasar: arbustos, bayas, juncos y pasto se apartan del cuerpo y vuelven solos, con un par de vaivenes.
 * Lo hace la tarjeta gráfica con dos puntos: dónde está el cuerpo y otro que lo sigue con atraso, que es el que deja las ramas moviéndose.
 */
export const DECLARA_ROCE = 'uniform vec4 uCuerpo, uRastro;';
/** Cuánto se corre un punto del mundo. "alto" es la altura de la planta en ese punto: el pie no se mueve. */
export const ROCE = /* glsl */ `
  vec3 roce(vec3 p, float alto){
    vec2 d = p.xz - uCuerpo.xy, e = p.xz - uRastro.xy; float a = length(d), b = length(e), k = uCuerpo.z*smoothstep(0.95, 0.10, a)*alto;
    vec2 va = d/max(a, 0.08)*k*0.42 + e/max(b, 0.2)*uRastro.z*smoothstep(1.2, 0.2, b)*alto*0.16*sin(uRastro.w + b*3.0);
    return vec3(va.x, -k*0.20, va.y);
  }`;
/** Le suma el roce a un material de plantas repetidas. "entera": la pieza se corre sin deformarse, como un racimo de bayas. */
export function apartar(mat: THREE.Material, entera = false): void {
  const antes = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (s, r) => {
    antes(s, r); Object.assign(s.uniforms, { uCuerpo: U.uCuerpo, uRastro: U.uRastro });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${DECLARA_ROCE} ${ROCE}`).replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
      if (distance(instanceMatrix[3].xz, uCuerpo.xy) < 2.6) { vec3 w = (instanceMatrix*vec4(transformed, 1.0)).xyz; mat3 im = mat3(instanceMatrix); transformed += (transpose(im)*roce(${entera ? 'instanceMatrix[3].xyz' : 'w'}, clamp((w.y - uCuerpo.w)*1.1, 0.0, 1.0)))/dot(im[0], im[0]); }
      #endif
      #include <project_vertex>`);
  };
}
export class Roce {
  private atras = new THREE.Vector2(1e6, 0); private fuerza = 0; private tiembla = 0; private fase = 0;
  /** "v" es la velocidad; "planta", cuánta hay que apartar. */
  actualizar(dt: number, lugar: THREE.Vector3, v: number) {
    if (Math.hypot(lugar.x - this.atras.x, lugar.z - this.atras.y) > 4) this.atras.set(lugar.x, lugar.z); const k = 1 - Math.exp(-dt * 5); this.atras.x += (lugar.x - this.atras.x) * k; this.atras.y += (lugar.z - this.atras.y) * k;
    this.fuerza += ((v > 0.3 ? 1 : 0.8) - this.fuerza) * (1 - Math.exp(-dt * 6)); this.tiembla += (Math.min(1, v / 3) - this.tiembla) * (1 - Math.exp(-dt * (v > 0.3 ? 8 : 1.6))); this.fase = (this.fase + dt * 13) % (Math.PI * 2);
    U.uCuerpo.value.set(lugar.x, lugar.z, this.fuerza, lugar.y); U.uRastro.value.set(this.atras.x, this.atras.y, this.tiembla, this.fase);
  }
}
