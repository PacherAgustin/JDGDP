import * as THREE from 'three';
import type { Sexo } from '../sim/juego';
import { ZONAS } from '../sim/piel';
import { deHeridas, HERIDAS } from './heridas';
import { RUIDO, U } from './ambiente';
import { MEDIDAS } from './cuerpo';
import type { Recursos } from './recursos';

/**
 * De qué está hecho el cuerpo: la piel, la ropa que lleva puesta y lo que se les pega (agua, sudor, barro, polvo y sol).
 * Las mallas de `muneco.ts` traen el color y, en "dato", cuánto cielo ve cada punto, qué tan fina es ahí la carne (o si es cuero) y cuánto se ensucia. Todo lo demás se pinta acá.
 * El barro y el agua se miden sobre el cuerpo parado y no sobre el mundo: al agacharse, el barro de las piernas no salta a los brazos.
 */
export const ESTADO = {
  /** Hasta dónde se mojó, contando desde los pies, y cuánto le queda, de 0 a 1. */ uMoja: { value: new THREE.Vector2() },
  /** Cuánto suda y cuánto polvo tiene. */ uSucio: { value: new THREE.Vector2() },
  /** El barro de cada pie: cuánto tiene y hasta qué altura, primero el de x negativa. */ uBarro: { value: new THREE.Vector4(0, 0, 0, 0) },
};
const DECLARA = /* glsl */ `
  attribute vec4 dato; varying vec4 vDato; varying vec3 vReposo;`;
/** El sol que juntó cada parte, en el orden de `ZONAS` de `src/sim/piel.ts`: lo rojo, lo bronceado y lo que se pela. */
export const SOL = { value: ZONAS.map(() => new THREE.Vector3()) };
/** Reparte las diez partes sobre el cuerpo según dónde está cada punto y hacia dónde mira, sin bordes marcados. "uAltos": cuello, cadera y hombro. */
const ASOLEA = /* glsl */ `
  uniform vec3 uSol[${ZONAS.length}]; uniform vec3 uAltos; varying vec3 vSol;
  vec3 asolear(vec3 p, vec3 n){
    float x = abs(p.x), cabeza = smoothstep(-0.045, 0.02, p.y - uAltos.x)*step(x, 0.15), brazo = smoothstep(-0.035, 0.05, x - uAltos.z)*(1.0 - cabeza)*step(uAltos.y - 0.12, p.y), pierna = smoothstep(0.05, -0.06, p.y - uAltos.y)*(1.0 - brazo), torso = max(0.0, 1.0 - cabeza - brazo - pierna);
    float f = smoothstep(-0.30, 0.35, n.z), arriba = smoothstep(0.30, 0.78, n.y), pie = smoothstep(0.13, 0.07, p.y)*smoothstep(-0.1, 0.4, n.y);
    vec3 s = cabeza*mix(uSol[1], uSol[0], f) + torso*mix(mix(uSol[4], uSol[3], f), uSol[2], arriba) + brazo*mix(p.x < 0.0 ? uSol[5] : uSol[6], uSol[2], arriba*0.6*smoothstep(0.30, 0.18, x)) + pierna*mix(mix(uSol[8], uSol[7], f), uSol[9], pie);
    // Lo que ve poco cielo (axilas, entre los dedos, bajo el mentón) casi no toma sol.
    return s*smoothstep(0.12, 0.60, dato.r);
  }`;
const SUCIEDAD = /* glsl */ `
  varying vec4 vDato; varying vec3 vReposo; uniform vec2 uMoja; uniform vec2 uSucio; uniform vec4 uBarro; ${RUIDO} ${HERIDAS}
  /** Manchas en las tres caras, sin costuras. */
  float manchas(vec3 p){ return (ruido2(p.xy + p.z*0.7) + ruido2(p.zy + p.x*0.9 + 11.0) + ruido2(p.xz + p.y*0.8 + 23.0))/3.0; }
  /** Bultitos redondos y sueltos: 0 afuera y 1 en el medio. "cuantos", de 0 a 1. */
  float ampollas(vec3 p, float cuantos){
    vec3 i = floor(p); float r = 0.0; for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, k >> 2) - step(0.5, 1.0 - fract(p)); float a = azar2(c.xy + c.z*7.31), b = azar2(c.yz + c.x*3.17), d = azar2(c.zx + c.y*5.73); if (azar2(vec2(a, b)*91.7) > 0.12 + 0.38*cuantos) continue; r = max(r, 1.0 - length(p - c - 0.25 - 0.5*vec3(a, b, d))/(0.20 + 0.16*d)); } return r;
  }
  /** Lo que tiene encima ese punto: agua, barro y polvo, de 0 a 1. */
  vec3 encima(){
    float n = manchas(vReposo*9.0), f = manchas(vReposo*41.0), y = vReposo.y;
    float agua = uMoja.y*smoothstep(0.05, -0.05, y - uMoja.x - (n - 0.5)*0.14);
    // El barro se pega en lo que pisa: la planta y el borde del pie, y más arriba solo si se hundió. Con poco, quedan manchones sueltos.
    float b = 0.0; if (y < 0.2) {
      vec2 pie = vReposo.x < 0.0 ? uBarro.xy : uBarro.zw; float g = manchas(vReposo*vec3(23.0, 31.0, 23.0) + 5.0), h = pie.y*(1.0 + (n - 0.5)*1.5 + (g - 0.5)*1.3), corta = mix(0.64, 0.28, pie.x) - 0.10*smoothstep(0.012, 0.002, y);
      b = smoothstep(0.0, 0.08, pie.x)*smoothstep(0.004, -0.004, y - h)*smoothstep(corta, corta + 0.07, g*0.6 + f*0.4);
    }
    // El polvo se junta donde se apoya: manos, rodillas, codos y pies. La planta, siempre más.
    float p = uSucio.y*clamp(0.10 + 0.55*smoothstep(0.42, 0.66, n) + 1.25*vDato.b*(0.55 + 0.6*f), 0.0, 1.0) + min(uSucio.y*9.0, 0.7)*smoothstep(0.016, 0.003, y)*(0.5 + f);
    return vec3(agua, clamp(b, 0.0, 1.0), clamp(p, 0.0, 1.0)*(1.0 - agua*0.75));
  }`;
/** La luz que entra en la piel y vuelve a salir: pasa de luz a sombra sin un corte, más con el rojo, y las orejas y los dedos se encienden a contraluz. */
const PENETRA = /* glsl */ `
  void RE_Direct_Piel(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 nc, const in PhysicalMaterial m, inout ReflectedLight r) {
    RE_Direct_Physical(l, p, n, v, nc, m, r); float nl = dot(n, l.direction); vec3 w = vec3(0.34, 0.13, 0.07)*(0.55 + 0.7*vDato.g), da = l.color*BRDF_Lambert(m.diffuseColor);
    r.directDiffuse += da*max(max(vec3(nl) + w, 0.0)/((1.0 + w)*(1.0 + w)) - saturate(nl), vec3(-0.12)*saturate(nl));
    r.directDiffuse += l.color*vec3(0.62, 0.16, 0.07)*vDato.g*vDato.g*0.30*pow(saturate(dot(v, -normalize(l.direction + n*0.35))), 2.5)*0.318;
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Piel`;
/** Anota en la transparencia que ese punto es del personaje y de qué es (0 piel, 1 tela, 2 pelo, 3 piel quemada, 4 piel embarrada, 5 una herida), para que `pixeles.ts` le ponga sus colores y su contorno. No se ve: las mallas son opacas. */
export const esSuyo = (s: THREE.WebGLProgramParametersWithUniforms, que: 0 | 1 | 2 | string) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `gl_FragColor = vec4(outgoingLight, ${typeof que === 'string' ? que : (que / 16).toFixed(4)});`); };
const poner = (s: THREE.WebGLProgramParametersWithUniforms) => {
  esSuyo(s, 'deQue/16.0');
  Object.assign(s.uniforms, { uRuido: U.uRuido, uReal: U.uReal, ...ESTADO, ...deHeridas() });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${DECLARA}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n vDato = dato; vReposo = position;');
};
/** Las esquinas que ven poco cielo reciben menos luz pareja, y un poco menos de la directa. El personaje recibe algo más de luz de cielo que el mundo: a la sombra de un bosque se lo tiene que seguir viendo. */
const HUECOS = /* glsl */ `
  { float o = vDato.r; reflectedLight.indirectDiffuse *= o*1.45; reflectedLight.indirectSpecular *= o*o; reflectedLight.directDiffuse *= mix(0.72, 1.0, smoothstep(0.1, 0.55, o)); reflectedLight.directSpecular *= smoothstep(0.05, 0.5, o); }`;

/** La piel. El color de cada parte viene en la malla. */
export function materialPiel(sexo: Sexo): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 }), q = MEDIDAS[sexo].puntos; m.customProgramCacheKey = () => 'piel';
  m.onBeforeCompile = (s) => {
    poner(s); Object.assign(s.uniforms, { uSol: SOL, uAltos: { value: new THREE.Vector3(q.cuello[1] + 0.02, q.cadera[1], q.hombro[0]) }, uCara: { value: new THREE.Vector3(...(q.ojo as [number, number, number])) } });
    s.vertexShader = s.vertexShader.replace('void main() {', `${ASOLEA}\nvoid main() {`).replace('vReposo = position;', 'vReposo = position; vSol = asolear(position, normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SUCIEDAD}\n vec3 tiene; varying vec3 vSol; float deQue = 0.0; uniform vec3 uCara;`).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${PENETRA}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        tiene = encima();
        {
          // El bronceado oscurece y entibia. La quemadura enrojece a manchas, más en la nariz y los pómulos, y al curarse se descama.
          float mancha = manchas(vReposo*17.0), cara = smoothstep(uCara.z - 0.05, uCara.z, vReposo.z)*smoothstep(0.085, 0.02, abs(vReposo.y - uCara.y + 0.03)), junto = mix(vSol.x, sqrt(max(vSol.x, 0.0)), uExamen), rojo = clamp(junto*(0.72 + 0.62*mancha)*(1.0 + 0.45*cara), 0.0, 1.0), bronce = clamp(vSol.y*(1.0 + 0.25*cara), 0.0, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.42, 0.32), bronce);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*mix(vec3(1.02, 0.42, 0.36), vec3(0.98, 0.27, 0.24), uExamen) + vec3(0.035, 0.0, 0.0), rojo*mix(0.88, 0.96, uExamen));
          // La fuerte, además, saca ampollas: redondas, con el borde irritado y un brillo.
          if (rojo > 0.4) { float amp = ampollas(vReposo*30.0, smoothstep(0.4, 0.9, rojo)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.03, 0.025), smoothstep(0.02, 0.25, amp)*0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.24, 0.17), smoothstep(0.30, 0.48, amp)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.60, 0.50), smoothstep(0.72, 0.9, amp)*0.8); }
          float pela = vSol.z*smoothstep(0.60, 0.66, manchas(vReposo*62.0))*smoothstep(0.40, 0.55, mancha); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.46, 0.36), pela*0.6);
          deQue = rojo > 0.16 ? 3.0 : 0.0; if (max(tiene.y, tiene.z*0.8) > 0.34) deQue = 4.0;
          vec4 her = heridas(vReposo); diffuseColor.rgb = diffuseColor.rgb*(1.0 - her.a) + her.rgb; if (her.a > 0.25) deQue = 5.0;
          diffuseColor.rgb *= mix(1.0, 0.86, tiene.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.34, 0.26)*(0.75 + 0.35*diffuseColor.g), tiene.z*0.72);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.066, 0.034, 0.015)*mix(1.25, 0.85, tiene.x)*(0.75 + 0.5*manchas(vReposo*60.0)), tiene.y*0.96);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // Mojada o transpirada, la piel brilla; con polvo o barro seco, nada.
        float brilla = max(tiene.x, uSucio.x*(0.45 + 0.5*manchas(vReposo*70.0))); roughnessFactor = mix(mix(roughnessFactor, 0.24, brilla*0.85), mix(0.95, mix(0.42, 0.80, tiene.y), tiene.x), clamp(tiene.y + tiene.z*0.7, 0.0, 1.0));`)
      .replace('#include <aomap_fragment>', HUECOS);
  };
  return m;
}
/** La ropa y el cuero de las botas y el cinto (los que traen "dato.g" alto). El tejido se pone en metros, sobre la prenda. */
export function materialTela(r: Recursos): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }); m.customProgramCacheKey = () => 'tela';
  m.onBeforeCompile = (s) => {
    poner(s); s.uniforms.tLino = { value: r.tex.lino };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vCaraR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCaraR = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SUCIEDAD}\n varying vec3 vCaraR; uniform sampler2D tLino; vec3 tiene; float deQue = 1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        tiene = encima(); bool cuero = vDato.g > 0.3;
        if (uReal > 0.5 && !cuero) { vec3 a = abs(vCaraR); vec2 q = a.z > a.x ? vReposo.xy : vReposo.zy; float t = texture2D(tLino, q*5.5).g/0.31; diffuseColor.rgb *= mix(1.0, clamp(t, 0.35, 1.6), 0.55); }
        // Donde la herida atravesó la prenda, la tela queda abierta: el borde deshilachado y manchado, y la herida en el fondo.
        { vec4 her = heridas(vReposo); float roto = smoothstep(0.66, 0.86, her.a), hilo = smoothstep(0.30, 0.62, her.a)*(1.0 - roto)*step(0.45, manchas(vReposo*160.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.80, 0.42, 0.38), her.a*0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.45), hilo*0.7); diffuseColor.rgb = mix(diffuseColor.rgb, her.rgb*0.8 + vec3(0.05, 0.012, 0.01), roto); if (roto > 0.5) deQue = 5.0; }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.28, 0.19), tiene.z*0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.42, 0.40, 0.38), tiene.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.100, 0.066, 0.042)*mix(1.25, 0.8, tiene.x), tiene.y*0.9);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(cuero ? 0.62 : roughnessFactor, 0.45, tiene.x*0.7);')
      .replace('#include <aomap_fragment>', HUECOS);
  };
  return m;
}
