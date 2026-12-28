import * as THREE from 'three';
import { RUIDO, U } from './ambiente';
import { recortar } from './despeje';
import type { Recursos } from './recursos';

/** De qué parece hecho cada color de las piezas. Con píxeles no se nota: solo se usa en los gráficos mejorados. */
const DE: Record<string, number> = {
  '#8d5f38': 1, '#6b4527': 1, '#a7a59c': 2, '#5a3a22': 3, '#6e4a2c': 3, '#9a6a3d': 4, '#7a5230': 4, '#dcb27a': 4, '#d0a468': 4, '#a5753c': 6,
  '#5a7733': 6, '#6f823c': 6, '#4b662c': 6, '#82793f': 6, '#ac8b50': 6, '#9a7a44': 6, '#bb9a5e': 6, '#86693c': 6, '#857a3a': 6, '#9a8c48': 6, '#c9ab74': 5, '#d9c79a': 6,
  '#b5502f': 5, '#c9653c': 5, '#d8c493': 5, '#5d6472': 5, '#dcc08a': 5, '#a98a55': 5, '#7c3420': 5, '#e0b45a': 5,
};
export const telaDe = (color: string): number => DE[color] ?? 0;

const hechos: (THREE.MeshLambertMaterial | undefined)[] = [];
/** El material de todo lo que está armado con piezas: el personaje y, con "cosas", lo construido y lo suelto, que no se moja con él y se abre si lo tapa. */
export function materialPiezas(r: Recursos, cosas = false): THREE.MeshLambertMaterial {
  const ya = hechos[Number(cosas)]; if (ya) return ya;
  const mat = (hechos[Number(cosas)] = new THREE.MeshLambertMaterial({ vertexColors: true }));
  mat.customProgramCacheKey = () => `piezas${cosas}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRuido: U.uRuido, uReal: U.uReal, uMojado: cosas ? { value: new THREE.Vector3() } : U.uMojado, tCorteza: { value: r.tex.corteza }, tRoca: { value: r.tex.roca }, tTierra: { value: r.tex.bosque }, tMadera: { value: r.tex.caido } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tela; varying float vTela, vAltura; varying vec3 vLocal, vCara;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      // En metros y pegado a la pieza, aunque esté estirada: así el dibujo no se deforma ni se corre.
      vec3 estira = vec3(1.0), corre = vec3(0.0);
      #ifdef USE_INSTANCING
        estira = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); corre = fract(vec3(float(gl_InstanceID)*0.37, float(gl_InstanceID)*0.61, float(gl_InstanceID)*0.83));
      #endif
      vAltura = position.y;
      #ifdef USE_INSTANCING
        vAltura = (instanceMatrix*vec4(position, 1.0)).y;
      #endif
      vTela = tela; vLocal = position*estira + corre; vCara = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vTela, vAltura; varying vec3 vLocal, vCara; uniform float uReal; uniform vec3 uMojado; uniform sampler2D tCorteza, tRoca, tTierra, tMadera; ${RUIDO}
      /** Cuánto más clara u oscura que su promedio es la foto en ese punto. */
      float relieve(sampler2D t, vec2 p){ vec3 k = vec3(0.3,0.55,0.15); return dot(texture2D(t, p).rgb, k)/max(0.02, dot(texture2D(t, p, 9.0).rgb, k)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uReal > 0.5 && vTela > 0.5) {
        vec3 c = abs(vCara), l = vLocal; bool largo = c.x < 0.6; // las piezas largas corren sobre x
        vec2 p = c.y > max(c.x, c.z) ? l.zx : (c.x > c.z ? l.zy : l.yx); float k = 1.0;
        if (vTela < 1.5) k = relieve(tCorteza, c.y > 0.9 && c.x < 0.05 ? l.xz*0.9 : p*vec2(1.6, 0.7));
        else if (vTela < 2.5) k = relieve(tRoca, p*1.3);
        else if (vTela < 3.5) k = relieve(tTierra, l.xz*0.8);
        else if (vTela < 4.5) k = relieve(tMadera, p*vec2(1.9, 0.5))*(0.92 + 0.16*ruido2(p*vec2(34.0, 2.0)));
        else if (vTela < 5.5) { vec2 h = p*150.0; k = 0.86 + 0.14*sin(h.x)*sin(h.y) + 0.22*(ruido2(p*9.0) - 0.4); }
        else {
          // Paja y hojas: hebras finas y desparejas, sin que se note cada tira.
          vec2 q = l.xz + vec2((ruido2(l.xz*vec2(3.0, 2.0)) - 0.5)*0.10, 0.0); k = 0.30 + 0.75*ruido2(q*vec2(85.0, 6.0)) + 0.45*ruido2(q*vec2(190.0, 11.0) + 7.0) + 0.25*ruido2(l.xz*2.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33)))*vec3(1.22, 1.02, 0.62), 0.45);
        }
        diffuseColor.rgb *= clamp(k, 0.25, 1.75);
      }
      // Mojado se ve más oscuro y de color más vivo, con un borde desparejo.
      float moja = uMojado.z*smoothstep(0.05, -0.05, vAltura - uMojado.x - uMojado.y - (ruido2(vLocal.xz*14.0 + vLocal.y*9.0) - 0.5)*0.12); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*diffuseColor.rgb*0.4 + diffuseColor.rgb*0.4, moja*(vTela < 0.5 ? 0.45 : 1.0)); // la piel y el cuero cambian menos que la tela`);
  };
  if (cosas) recortar(mat, 'tronco'); return mat;
}
