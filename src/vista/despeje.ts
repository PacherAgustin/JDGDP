import * as THREE from 'three';
import { U } from './ambiente';

/**
 * Para no perder de vista al personaje: lo que queda entre él y la cámara se borra de a poco, con un tramado de puntos.
 * No hay transparencia de verdad, así que no se pinta nada dos veces. Las sombras se hacen con otros materiales y no cambian.
 * Sirve para cualquier cosa que tape: `recortar` se le aplica al material. El suelo, los arbustos y lo bajo no lo llevan: ahí están los recursos.
 */
const DECLARA = /* glsl */ `uniform vec3 uPara; uniform vec4 uCorte; uniform vec2 uClaroBosque;`;
/**
 * Se mira qué punto del suelo tapa cada pedazo, siguiendo la línea de la cámara.
 * uCorte: cuánto se abre alrededor del cuerpo, cuánto se abre el bosque, y el radio del claro del bosque en metros.
 */
const CUENTA = (base: string) => /* glsl */ `
  if (uCorte.x + uCorte.y > 0.001) {
    float hc = pc.y - uPara.y; vec2 baja = uOjo.xz/uOjo.y, tapa = pc.xz - baja*hc - uPara.xz;
    // Alrededor del cuerpo, de los pies a la cabeza, y solo lo que está adelante.
    float q = clamp(-dot(tapa, baja)/dot(baja, baja), 0.0, 2.2), cerca = length(tapa + baja*q);
    corte = uCorte.x*(1.0 - smoothstep(1.1, 2.7, cerca))*smoothstep(0.35, 0.9, hc - q);
    // El claro del bosque: se van las hojas y las ramas altas, y quedan los troncos.
    corte = max(corte, uCorte.y*(1.0 - smoothstep(uCorte.z*0.86, uCorte.z, length(pc.xz - baja*hc - uClaroBosque)))*${base});
  }`;
/**
 * A los árboles más cercanos se les va la copa completa: si no, quedarían hojas flotando.
 * Lo que ya está borrado del todo se junta en un punto y no llega a pintarse. En las ramitas del borde puede juntarse solo una parte de las puntas:
 * a esas se les pone un corte enorme, que alcanza a toda la ramita y la borra entera. Si no, quedaría estirada como una cinta.
 */
const COPA_ENTERA = /* glsl */ `
  if (uCorte.y > 0.001) {
    vec3 pie = instanceMatrix[3].xyz; corte = max(corte, uCorte.y*(1.0 - smoothstep(6.5, 9.0, length(pie.xz - uPara.xz))));
    if (uCorte.y > 0.999 && (length(pie.xz - uPara.xz) < 6.5 || length(pc.xz - uOjo.xz/uOjo.y*(pc.y - uPara.y) - uClaroBosque) < uCorte.z*0.86 - 1.3)) { gl_Position = projectionMatrix*viewMatrix*vec4(pie, 1.0); junta = 1.0; }
  }`;
/** Cada ramita empieza a borrarse en su momento. Así el borde es follaje que ralea, y casi no hay puntos que se pinten varias veces. */
const POR_RAMITA = 'float turno = 0.65*fract(color.g*7.13 + instanceMatrix[3].x*3.7); corte = smoothstep(turno, turno + 0.35, corte);';
const BORRA = /* glsl */ `
  if (corte > 0.004) {
    // Con píxeles, una trama ordenada de 4 × 4, como en los dibujos de pocos colores; sin píxeles, una más fina que no forma cuadraditos.
    ivec2 g = ivec2(gl_FragCoord.xy); int a = (g.x ^ g.y) & 1, b = g.y & 1, c = ((g.x >> 1) ^ (g.y >> 1)) & 1, d = (g.y >> 1) & 1;
    float trama = uReal > 0.5 ? fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) : (float(a*8 + b*4 + c*2 + d) + 0.5)/16.0;
    if (corte > trama*0.985) { discard; return; }
  }`;
/** Hojas: se borran enteras. Troncos: quedan en pie, y se borran las ramas y lo que está más alto que una persona. */
export function recortar(mat: THREE.Material, que: 'hojas' | 'tronco'): void {
  const antes = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (s, r) => {
    antes(s, r); Object.assign(s.uniforms, { uPara: U.uPara, uCorte: U.uCorte, uClaroBosque: U.uClaroBosque, uOjo: U.uOjo, uReal: U.uReal });
    const una = (texto: string, u: string) => (new RegExp(`uniform[^;]*\\b${u}\\b`).test(texto) ? '' : u === 'uOjo' ? 'uniform vec3 uOjo;' : 'uniform float uReal;');
    // En las hojas, que son chicas, alcanza con hacer la cuenta en las puntas. Una rama es una sola pieza larga: ahí va punto por punto.
    const hojas = que === 'hojas', pasa = hojas ? 'varying float vCorte;' : 'varying vec3 vCorte; varying vec3 vPie;', lugar = 'vec3 pc = (modelMatrix*instanceMatrix*vec4(transformed, 1.0)).xyz;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${pasa} ${hojas ? `${DECLARA} ${una(s.vertexShader, 'uOjo')}` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${lugar} ${hojas ? `float corte = 0.0, junta = 0.0; if (length(instanceMatrix[3].xz - uPara.xz) < uCorte.z + 28.0) { ${CUENTA('1.0')} ${COPA_ENTERA} ${POR_RAMITA} } vCorte = junta > 0.5 ? 1000.0 : corte;` : 'vCorte = pc; vPie = instanceMatrix[3].xyz;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pasa} ${una(s.fragmentShader, 'uReal')} ${hojas ? '' : `${DECLARA} ${una(s.fragmentShader, 'uOjo')}`}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${hojas ? 'float corte = vCorte;' : `vec3 pc = vCorte; float corte = 0.0; ${CUENTA('max(smoothstep(2.3, 3.6, pc.y - vPie.y), smoothstep(0.35, 0.6, length(pc.xz - vPie.xz) - 0.1*(pc.y - vPie.y))*smoothstep(0.5, 0.9, pc.y - vPie.y))')}`} ${BORRA}`);
  };
}

/** Qué hay entre el personaje y la cámara: ver `Plantas.tapan`. */
export interface Tapado { /** Copas que cortan la línea hasta la cámara. */ delante: number; /** Copas que tiene encima. */ encima: number; /** Copas que tapan el suelo de alrededor. */ cerca: number; /** Está en una ladera: ahí hace falta ver el terreno. */ ladera?: boolean }
/** Decide cuánto se despeja. Entra rápido y sale despacio, y no parpadea al pasar por el borde de una copa. */
export class Despeje {
  /** Cuánto se abre alrededor del cuerpo y en el bosque, de 0 a 1, y el radio del claro. */ cuerpo = 0; bosque = 0; radio = 5;
  private sigue = 0; private techo = 0; private quiere = 5;
  actualizar(dt: number, t: Tapado, distancia: number) {
    this.sigue = t.delante ? 0.35 : Math.max(0, this.sigue - dt); const bajo = t.encima > 0 || t.delante > 1 || (!!t.ladera && t.cerca > 1);
    // Cuantos más árboles, más grande el claro, sin pasarse de lo que entra en la pantalla.
    if (bajo) { this.techo = 0.7; this.quiere = Math.min(4.5 + t.cerca * 0.75, Math.max(7, distancia * 0.46)); } else this.techo = Math.max(0, this.techo - dt);
    const va = (de: number, a: number, sube: number, baja: number) => { const x = de + (a - de) * (1 - Math.exp(-dt * (a > de ? sube : baja))); return Math.abs(x - a) < 0.003 ? a : x; };
    this.cuerpo = va(this.cuerpo, this.sigue ? 1 : 0, 9, 4.5); this.bosque = va(this.bosque, this.techo ? 1 : 0, 4, 2.6); this.radio = va(this.radio, this.bosque || this.techo ? this.quiere : 4.5, 2.6, 1.6);
  }
  /** "este" y "sur" es el centro de lo que se mira: con la vista asomada, el claro acompaña un poco. */
  poner(persona: THREE.Vector3, este: number, sur: number) { U.uPara.value.copy(persona); U.uCorte.value.set(this.cuerpo, this.bosque, this.radio, 0); U.uClaroBosque.value.set((persona.x + este) / 2, (persona.z + sur) / 2); }
  /** El reflejo del río se mira desde otro lado: ahí los árboles van enteros. */
  static entero(dibujar: () => void) { const v = U.uCorte.value.clone(); U.uCorte.value.set(0, 0, 1, 0); dibujar(); U.uCorte.value.copy(v); }
}
