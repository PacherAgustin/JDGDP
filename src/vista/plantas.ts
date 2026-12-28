import * as THREE from 'three';
import type { Aldea } from '../sim/aldea';
import { Azar } from '../sim/azar';
import type { Mapa, Piedra, Planta } from '../sim/mapa';
import fondo from '../recursos/hojas-fondo.json';
import type { Recursos } from './recursos';
import { HOJAS, RUIDO, U } from './ambiente';
import { ABSORBE } from './olas';
import { bayaDe, materialesDeMata, materialFrutos, mataDe, racimosDe } from './bayas';
import { conPie } from './pies';
import { BAYAS, JUNCO } from './piezas';

const VIENTO = /* glsl */ `
  float vv = uTiempo*1.25 + instanceMatrix[3].x*0.21 + instanceMatrix[3].z*0.17;
  transformed.xz += vec2(sin(vv), cos(vv*0.83))*0.055*color.b*color.b;`;

function materialHojas(especie: string, r: Recursos, soloSombra: boolean): THREE.Material {
  const base = { alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true };
  const mat = soloSombra ? new THREE.MeshDepthMaterial({ ...base, depthPacking: THREE.RGBADepthPacking, map: r.tex.hojas }) : new THREE.MeshLambertMaterial({ ...base, map: r.tex.hojas });
  mat.vertexColors = true;
  const otono = especie !== 'pino';
  mat.customProgramCacheKey = () => `hojas${soloSombra}${otono}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, HOJAS[especie]);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTiempo, uCaida; varying vec3 vPlanta;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlanta = vec3(color.r, color.g, fract(instanceMatrix[3].x*3.7 + instanceMatrix[3].z*5.3));
      ${VIENTO}
      ${otono ? 'if (color.g < uCaida*1.02) transformed = vec3(0.0, -50.0, 0.0);' : ''}`);
    if (soloSombra) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPlanta; uniform vec3 uHoja; uniform float uOtono, uNieve, uZoom;`)
      .replace('#include <map_fragment>', `
      vec4 t = texture2D(map, vMapUv);
      vec2 tx = vMapUv*1024.0; float lod = max(0.0, 0.5*log2(max(dot(dFdx(tx),dFdx(tx)), dot(dFdy(tx),dFdy(tx)))));
      t.a *= 1.0 + lod*0.28; // de lejos las hojas no se afinan
      float l = dot(t.rgb, vec3(0.3,0.55,0.15));
      // Cada ramita tiene un solo tono: de lejos la copa se lee como manchones y no como ruido.
      float tono = 0.62 + 0.30*floor(fract(vPlanta.y*17.0)*3.0) + (l-0.18)*0.7;
      vec3 verde = uHoja*vec3(0.42,0.50,0.27), seco = uHoja*mix(vec3(0.66,0.5,0.4), vec3(0.52,0.6,0.55), fract(vPlanta.z*7.0 + vPlanta.y*0.35));
      vec3 co = mix(verde, seco, uOtono)*tono*(0.88+0.24*vPlanta.z);
      diffuseColor = vec4(co * vPlanta.x, t.a);`)
      .replace('#include <color_fragment>', '')
      // La luz sigue el volumen de la copa y no cada tarjeta suelta.
      .replace('#include <normal_fragment_begin>', `vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;
      float arriba = inverseTransformDirection(normal, viewMatrix).y;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92)*(0.55+0.45*vPlanta.x), uNieve*smoothstep(0.42, 0.86, arriba*vPlanta.x + (l-0.10)*1.8 + (vPlanta.y-0.5)*0.35)*0.72);`)
      // Un poco de luz atraviesa las hojas.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * 0.09 * (1.0 + vPlanta.x);
      #endif`);
  };
  return mat;
}
const TRONCOS: Record<string, string> = { roble: '#b8a88e', fresno: '#b5ab98', alamo: '#efebe0', pino: '#b08a68', arbusto: '#a08a70' };
function materialTronco(especie: string, r: Recursos): THREE.Material {
  const mat = new THREE.MeshStandardMaterial({ map: r.tex.corteza, normalMap: r.tex.corteza_n, roughness: 0.95, vertexColors: true });
  const u = { uTronco: { value: new THREE.Color(TRONCOS[especie]) }, uClaro: { value: especie === 'alamo' ? 0.75 : 0.25 } };
  mat.customProgramCacheKey = () => 'tronco';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${VIENTO}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTronco; uniform float uClaro, uNieve, uZoom;')
      .replace('#include <map_fragment>', `vec3 t = texture2D(map, vMapUv).rgb; float l = dot(t, vec3(0.3,0.55,0.15));
      diffuseColor.rgb = mix(t*1.5, vec3(0.16 + l*1.6), uClaro)*uTronco;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.r;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92), uNieve*smoothstep(0.3, 0.7, inverseTransformDirection(normal, viewMatrix).y)*0.85);`);
  };
  return mat;
}
function materialPiedra(nombre: string, r: Recursos, musgo: number): THREE.Material {
  const mat = new THREE.MeshStandardMaterial({ map: r.tex[nombre], normalMap: r.tex[`${nombre}_n`], roughness: 0.9 });
  mat.customProgramCacheKey = () => 'piedra';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uMusgo: { value: musgo } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLugar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLugar = (instanceMatrix*vec4(position,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLugar; uniform float uMusgo, uNieve, uRio; ${RUIDO} ${ABSORBE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float ar = inverseTransformDirection(normal, viewMatrix).y, rr = ruido2(vLugar.xz*3.1 + vLugar.y*2.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.25)*1.9 + 0.012;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13,0.16,0.045)*(0.6+rr), uMusgo*smoothstep(0.45, 0.8, ar*0.7 + (rr-0.5)*0.8)*step(0.2, vLugar.y));
      diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.05, 0.22, vLugar.y)); // mojada al ras del agua
      diffuseColor.rgb *= mix(vec3(1.0), exp(-ABSORBE*max(-vLugar.y, 0.0)*2.6)*0.62, uRio*smoothstep(0.02, -0.06, vLugar.y)); // hundida, se tiñe igual que el lecho
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92), uNieve*smoothstep(0.35, 0.65, ar + (rr-0.5)*0.3)*0.95);`);
  };
  return mat;
}

/**
 * three.js dibuja la escena entera después de hacer las sombras. Acá esa segunda vuelta no sirve para nada:
 * apenas una malla dejó su sombra se la vacía, y así el trabajo se hace una sola vez.
 */
export const soloSombra = (x: THREE.InstancedMesh) => { x.onAfterShadow = () => { x.userData.eran = x.count; x.count = 0; }; };

// --- Árboles de los gráficos altos ---

/** Cuánto se desparrama la copa, en metros, y cada cuánto cambia. Con la misma forma de base, cada árbol sale distinto. */
const COPA: Record<string, [number, number]> = { roble: [0.62, 1.15], fresno: [0.52, 1.1], alamo: [0.38, 1.4], pino: [0.24, 1.7], arbusto: [0.08, 7] };
const VIENTO_FINO = /* glsl */ `
  // Una ráfaga cruza el mapa: mece la copa, después las ramas de arriba y al final las hojas, cada cosa más rápida y más corta.
  float rafaga = 0.55 + 0.45*sin(uTiempo*0.42 - instanceMatrix[3].x*0.09 - instanceMatrix[3].z*0.06), fase = uTiempo*1.05 + instanceMatrix[3].x*0.21 + instanceMatrix[3].z*0.17;
  transformed.xz += vec2(sin(fase), cos(fase*0.83))*0.075*rafaga*color.b*color.b;`;
const HOJA_FINA = /* glsl */ `
  { vec3 w = position*uCopa.y + instanceMatrix[3].xzx*vec3(1.7, 0.0, 2.3); transformed += normal*uCopa.x*(sin(w.x + 1.3*sin(w.z))*sin(w.y*1.2 + w.x*0.4) + 0.5*sin(w.z*2.1 + w.y*1.7)); }
  ${VIENTO_FINO}
  float rama = uTiempo*2.1 + position.x*1.1 + position.y*0.7 + instanceMatrix[3].x; transformed += vec3(sin(rama), 0.6*cos(rama*1.21), cos(rama*0.87))*0.045*rafaga*color.b;
  float hoja = uTiempo*6.3 + color.g*43.0; transformed += vec3(sin(hoja), cos(hoja*1.13), sin(hoja*0.79))*0.011*rafaga*color.b;`;
function hojasFinas(especie: string, r: Recursos, soloSombra: boolean): THREE.Material {
  const base = { side: THREE.DoubleSide, vertexColors: true, map: r.tex.hojas }, otono = especie !== 'pino';
  // Con bordes suavizados, el recorte de cada hoja también se suaviza.
  const mat = soloSombra ? new THREE.MeshDepthMaterial({ ...base, alphaTest: 0.42, depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshLambertMaterial({ ...base, alphaTest: 0.36, alphaToCoverage: true });
  if (!soloSombra) mat.defines = { SOMBRA_LIVIANA: '' };
  mat.vertexColors = true; const [ancho, grano] = COPA[especie], copa = { uCopa: { value: new THREE.Vector2(ancho, grano) } };
  mat.customProgramCacheKey = () => `finas${soloSombra}${otono}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, HOJAS[especie], copa);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo, uCaida; uniform vec2 uCopa; varying vec4 vPlanta; varying vec3 vSitio;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlanta = vec4(color.r, color.g, fract(instanceMatrix[3].x*3.7 + instanceMatrix[3].z*5.3), color.b); vSitio = position + instanceMatrix[3].xyz;
      ${HOJA_FINA}
      ${otono ? 'if (color.g < uCaida*1.02) transformed = vec3(0.0, -50.0, 0.0);' : ''}`);
    if (soloSombra) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vPlanta; varying vec3 vSitio; uniform vec3 uHoja, uOjo, uDirSol; uniform float uOtono, uNieve, uFlores; ${RUIDO}`)
      .replace('#include <map_fragment>', `
      vec4 t = texture2D(map, vMapUv);
      vec2 tx = vMapUv*1024.0; float lod = max(0.0, 0.5*log2(max(dot(dFdx(tx),dFdx(tx)), dot(dFdy(tx),dFdy(tx)))));
      t.a *= 1.0 + lod*0.25;
      // El color sale de la foto de la hoja: nervaduras, borde y brillo propios. La especie y la estación solo lo tiñen.
      float l = dot(t.rgb, vec3(0.3,0.55,0.15)), detalle = pow(max(l, 0.002)/0.155, 0.85), azar = fract(vPlanta.y*17.0), fuera = vPlanta.x;
      float mancha = ruido2(vSitio.xz*0.55 + vSitio.y*0.4);
      vec3 hondo = uHoja*vec3(0.21,0.33,0.19), oliva = uHoja*vec3(0.36,0.39,0.18), brote = uHoja*vec3(0.52,0.68,0.24);
      vec3 verde = mix(hondo, oliva, smoothstep(0.25, 0.85, mancha*0.6 + azar*0.5)); verde = mix(verde, brote, smoothstep(0.72, 0.98, azar*0.55 + fuera*0.42 + uFlores*0.06)*0.75);
      vec3 seco = uHoja*mix(vec3(0.72,0.44,0.32), vec3(0.58,0.62,0.45), fract(vPlanta.z*7.0 + vPlanta.y*0.35 + mancha*0.4))*(0.75 + 0.45*azar);
      vec3 co = mix(verde, seco, uOtono)*mix(vec3(1.0), t.rgb/max(l, 0.01), 0.16)*detalle*(0.86 + 0.28*vPlanta.z);
      float hueco = mix(0.16, 1.0, smoothstep(0.30, 0.98, fuera)); // adentro de la copa casi no llega luz
      diffuseColor = vec4(co*mix(hueco, 1.0, 0.30), t.a);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', `vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;
      float arriba = inverseTransformDirection(normal, viewMatrix).y;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92)*(0.55+0.45*fuera), uNieve*smoothstep(0.42, 0.86, arriba*fuera + (l-0.10)*1.8 + (vPlanta.y-0.5)*0.35)*0.72);`)
      // "directLight" quedó con la luz del sol ya tapada por las sombras: solo se encienden las hojas a las que el sol les llega.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= hueco; reflectedLight.directDiffuse *= mix(0.45, 1.0, hueco);
      #if NUM_DIR_LIGHTS > 0
        float atras = max(dot(-normal, directLight.direction), 0.0), contra = max(-dot(normalize(uOjo.xz), normalize(uDirSol.xz + 1e-4)), 0.0)*smoothstep(1.0, 0.3, uDirSol.y);
        reflectedLight.directDiffuse += mix(uHoja*vec3(0.46,0.60,0.10), diffuseColor.rgb*1.5, 0.5)*detalle*directLight.color*RECIPROCAL_PI*(0.10 + 0.55*atras + 0.65*contra)*smoothstep(0.55, 1.0, fuera)*(1.0 - uNieve*0.6);
      #endif`);
  };
  return mat;
}
function troncoFino(especie: string, r: Recursos): THREE.Material {
  const mat = new THREE.MeshStandardMaterial({ map: r.tex.corteza, normalMap: r.tex.corteza_n, normalScale: new THREE.Vector2(2.1, 2.1), roughness: 0.92, vertexColors: true });
  const u = { uTronco: { value: new THREE.Color(TRONCOS[especie]) }, uClaro: { value: especie === 'alamo' ? 0.75 : 0.18 } };
  mat.customProgramCacheKey = () => 'troncoFino';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo, uNieve; varying vec3 vSitio; varying float vAlto;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvAlto = position.y; vSitio = position + instanceMatrix[3].xyz;\n${VIENTO_FINO}
      if (color.g > 0.1 && (instanceMatrix[1].y < 0.99*length(instanceMatrix[1].xyz) || (color.g > 0.45 && color.g < 0.75 && uNieve > 0.4))) transformed = vec3(0.0, -50.0, 0.0);
      if (color.g > 0.75) transformed.xz += vec2(0.03, 0.02)*sin(uTiempo*1.9 + vSitio.x*2.0)*step(0.9, color.r);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uTronco, uPasto, uPastoSeco; uniform float uClaro, uNieve, uSeco, uHojarasca; varying vec3 vSitio; varying float vAlto; ${RUIDO}`)
      // Dos capas de corteza, grande y chica. Los surcos quedan oscuros y las crestas, gastadas.
      .replace('#include <map_fragment>', `vec3 t = texture2D(map, vMapUv).rgb, t2 = texture2D(map, vMapUv*2.7 + 0.31).rgb; float l = dot(t, vec3(0.3,0.55,0.15)), l2 = dot(t2, vec3(0.3,0.55,0.15));
      float surco = smoothstep(0.03, 0.22, l*0.7 + l2*0.3); diffuseColor.rgb = mix(t*1.5, vec3(0.16 + l*1.6), uClaro)*uTronco*mix(0.30, 1.22, surco)*(0.72 + l2*1.9);
      float musgo = smoothstep(1.9, 0.1, vAlto + ruido2(vSitio.xz*5.0 + vSitio.y*2.0)*1.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09,0.12,0.03)*(0.5 + l*4.0), musgo*0.6*(1.0 - uClaro*0.7)); diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vAlto));`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.r*vColor.r; bool suelta = vColor.g > 0.45;
      if (vColor.g > 0.75) diffuseColor.rgb = mix(uPasto, uPastoSeco, clamp(uSeco*0.6 + (vColor.g - 0.88)*2.0, 0.0, 1.0))*vColor.r*vColor.r*0.86;
      else if (suelta) diffuseColor.rgb = mix(mix(vec3(0.20,0.12,0.05), vec3(0.34,0.21,0.07), fract(vColor.g*37.0)), vec3(0.46,0.19,0.05), uHojarasca*fract(vColor.g*91.0))*(0.7 + 0.5*fract(vColor.g*53.0));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (suelta) normal = nonPerturbedNormal; else { vec3 fina = texture2D(normalMap, vNormalMapUv*2.7 + 0.31).xyz*2.0 - 1.0; normal = normalize(normal + (tbn*vec3(fina.xy*0.8, 0.0))); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92), uNieve*smoothstep(0.3, 0.7, inverseTransformDirection(normal, viewMatrix).y)*0.85);`);
  };
  return mat;
}
/** Cada ramita del modelo pasa a ser dos racimos más chicos, girados y corridos. No hace falta bajar otro modelo: se arma en el teléfono. */
function copaDensa(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const az = new Azar(g.index!.count), de = (n: string, i: number) => new THREE.Vector3().fromBufferAttribute(g.getAttribute(n) as THREE.BufferAttribute, i), uv = g.getAttribute('uv'), col = g.getAttribute('color');
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], cols: number[] = [], idx: number[] = [], ix = ordenadas.get(g) ?? g.index!, // en el orden del archivo: de ahí sale el azar de cada racimo
    q = new THREE.Quaternion(), eje = new THREE.Vector3();
  const giro = () => eje.set(az.entre(-1, 1), az.entre(-1, 1), az.entre(-1, 1)).normalize();
  for (let t = 0; t + 5 < ix.count; t += 6) {
    const caras = [0, 1, 2, 3, 4, 5].map((k) => ix.getX(t + k)), v = [...new Set(caras)]; if (v.length !== 4) throw new Error('las hojas no vienen de a cuatro puntas');
    const p = v.map((i) => de('position', i)), n = v.map((i) => de('normal', i)), c = p.reduce((s, x) => s.add(x), new THREE.Vector3()).multiplyScalar(0.25), lado = p[0].distanceTo(p[1]), cara = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    for (const [k, vuelta, corre] of [[0.80, 0.35, 0.12], [0.68, 1.9, 0.46]]) {
      q.setFromAxisAngle(giro(), az.entre(-vuelta, vuelta)); const m = c.clone().addScaledVector(giro(), lado * corre), frente = cara.clone().applyQuaternion(q), azar = az.entre(0, 1), claro = az.entre(-0.1, 0.1), n0 = pos.length / 3;
      v.forEach((i, j) => {
        const x = p[j].clone().sub(c).applyQuaternion(q).multiplyScalar(k).add(m); pos.push(x.x, x.y, x.z); uvs.push(uv.getX(i), uv.getY(i));
        // La luz sigue el volumen de la copa, con algo de la inclinación de cada racimo.
        const f = frente.dot(n[j]) < 0 ? -0.5 : 0.5, y = n[j].clone().addScaledVector(frente, f).normalize(); nor.push(y.x, y.y, y.z); cols.push(Math.min(1, Math.max(0.2, col.getX(i) + claro)), azar, col.getZ(i));
      });
      for (const i of caras) idx.push(n0 + v.indexOf(i));
    }
  }
  const b = new THREE.BufferGeometry(); b.setIndex(idx); for (const [n, d, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uvs, 2], ['color', cols, 3]] as const) b.setAttribute(n, new THREE.Float32BufferAttribute(d, k));
  return b;
}

const ordenadas = new WeakMap<THREE.BufferGeometry, THREE.BufferAttribute>();
/** Ordena los racimos de la copa: primero los de afuera y los de arriba, que son los que se ven. Los de adentro quedan tapados y no se calculan. */
function deAfueraAdentro(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (ordenadas.has(g)) return g; ordenadas.set(g, g.index!);
  const ix = g.index!, p = g.getAttribute('position'), c = new THREE.Vector3(), v = new THREE.Vector3(), l: { d: number; caras: number[]; m: THREE.Vector3 }[] = [];
  for (let t = 0; t + 5 < ix.count; t += 6) { const caras = [0, 1, 2, 3, 4, 5].map((k) => ix.getX(t + k)), m = new THREE.Vector3(); for (const i of caras) m.add(v.fromBufferAttribute(p, i)); m.divideScalar(6); c.add(m); l.push({ d: 0, caras, m }); }
  if (l.length * 6 !== ix.count) throw new Error('las hojas no vienen de a dos triángulos'); c.divideScalar(l.length);
  for (const x of l) x.d = x.m.distanceTo(c) + (x.m.y - c.y) * 0.6;
  l.sort((a, b) => b.d - a.d); g.setIndex(l.flatMap((x) => x.caras)); return g;
}
/**
 * De lejos alcanza con las hojas que más se ven, un poco más grandes: la mitad de piezas y casi la misma imagen.
 * Cuáles quedan lo decide herramientas/elegir-hojas.mjs, que las numera en este mismo orden.
 */
function hojasDeFondo(g: THREE.BufferGeometry, arbol: string): THREE.BufferGeometry {
  const { hojas, quedan } = (fondo.arboles as Record<string, { hojas: number; quedan: string }>)[arbol], bits = Uint8Array.from(atob(quedan), (x) => x.charCodeAt(0));
  const idx = g.index!, pos = g.getAttribute('position'), cual = new Int32Array(pos.count).fill(-1), suma = new Float32Array(hojas * 3); let n = 0;
  for (let t = 0; t < idx.count; t += 3) {
    const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)], f = v.map((i) => cual[i]).find((x) => x >= 0) ?? n++;
    for (const i of v) if (cual[i] < 0) { cual[i] = f; for (let k = 0; k < 3; k++) suma[f * 3 + k] += pos.getComponent(i, k) / 4; }
  }
  if (n !== hojas) throw new Error(`hojas-fondo.json no corresponde a ${arbol}: hay que rehacerlo`);
  const sirve = (i: number) => (bits[cual[i] >> 3] >> (cual[i] & 7)) & 1, nuevo = new Map<number, number>(), orden: number[] = [], ix: number[] = [];
  for (let t = 0; t < idx.count; t++) { const i = idx.getX(t); if (!sirve(i)) continue; if (!nuevo.has(i)) { nuevo.set(i, orden.length); orden.push(i); } ix.push(nuevo.get(i)!); }
  const b = new THREE.BufferGeometry(); b.setIndex(ix);
  for (const nombre of ['position', 'normal', 'uv', 'color']) {
    const a = g.getAttribute(nombre), d = new Float32Array(orden.length * a.itemSize);
    orden.forEach((i, q) => { for (let k = 0; k < a.itemSize; k++) { const c = suma[cual[i] * 3 + k], x = a.getComponent(i, k); d[q * a.itemSize + k] = nombre === 'position' ? c + (x - c) * fondo.agranda : x; } });
    b.setAttribute(nombre, new THREE.BufferAttribute(d, a.itemSize));
  }
  return b;
}

/** Desde qué distancia de la cámara se usa cada nivel de detalle. */
const NIVELES = [30, 55]; /** Lo mismo para los arbustos detallados: son chicos y enseguida deja de notarse. */
const MATAS = [15, 32];
/** Desde acá la sombra de cada copa se hace con menos hojas: el borde suave no deja ver la diferencia. */
const SOMBRA_SIMPLE = 24;
/** Desde acá, en los gráficos altos, quedan solo las hojas que más se ven. */
const MUY_LEJOS = 63;
export const detalleDeArboles = (l: number[]) => { NIVELES.splice(0, NIVELES.length, ...l); };
interface Grupo { /** En 0, la planta ya no está. */ vive: Uint8Array; lista: Planta[]; matriz: Float32Array; esfera: Float32Array; pierdeHojas: boolean; niveles: THREE.InstancedMesh[][]; sombra: THREE.InstancedMesh[]; reflejo: THREE.InstancedMesh[]; enOrilla: number[]; /** El tronco a media distancia en los gráficos altos: con hojas, que lo tapan casi entero, y pelado. */ troncos?: [THREE.BufferGeometry, THREE.BufferGeometry]; /** Las hojas de lejos en los gráficos altos, y las de más lejos todavía. */ hojasLejos?: [THREE.BufferGeometry, THREE.BufferGeometry]; /** Las hojas que hacen sombra en los gráficos altos: de cerca y de lejos. */ lejos?: [THREE.BufferGeometry, THREE.BufferGeometry] }

/** Árboles y arbustos: en cada movimiento se eligen los que se ven y con cuánto detalle. */
export class Plantas {
  readonly visibles = new THREE.Group(); readonly sombras = new THREE.Group(); readonly reflejos = new THREE.Group();
  /** Solo durante la carga: dibuja una planta de cada tipo, se vea o no, para que el teléfono las tenga listas. */
  preparando = false;
  private grupos: Grupo[] = []; private fino = false; /** Cada malla con lo que usa en los gráficos comunes y en los altos. */ private trajes: (() => void)[] = [];
  private donde = new Map<Planta, { g: Grupo; i: number }>(); private cayendo: { g: Grupo; i: number; t: number; eje: THREE.Vector3; base: THREE.Matrix4 }[] = [];
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private esf = new THREE.Sphere();
  constructor(private m: Mapa, private r: Recursos) {
    const todas = new Map<string, Planta[]>();
    for (const p of [...m.arboles, ...m.arbustos, ...m.fondo]) { const k = `${p.especie}${p.variante}${p.especie === 'arbusto' ? `/${bayaDe(p)}` : ''}`; todas.set(k, [...(todas.get(k) ?? []), p]); }
    const fondos = new Map<string, THREE.BufferGeometry>(), mats = new Map<string, [THREE.Material, THREE.Material, THREE.Material]>();
    // Al hacer sombras, three.js toma de este material el dibujo y el recorte de las hojas.
    const nada = new THREE.MeshBasicMaterial(), nadaHojas = new THREE.MeshBasicMaterial({ map: r.tex.hojas, alphaTest: 0.42, side: THREE.DoubleSide });
    for (const [nombre, sinOrden] of todas) {
      // De adelante hacia atrás según la cámara: lo que ya quedó tapado no se vuelve a pintar.
      const lista = sinOrden.sort((p, q) => q.este + q.sur - p.este - p.sur);
      const k = nombre.split('/')[0];
      const e = lista[0].especie, n = lista.length;
      if (!mats.has(e)) mats.set(e, [materialTronco(e, r), materialHojas(e, r, false), materialHojas(e, r, true)]);
      const [mt, mh, ms] = mats.get(e)!;
      const matriz = new Float32Array(n * 16), esfera = new Float32Array(n * 4), o = new THREE.Object3D();
      const alto = r.geo[`${k}_hojas`].boundingSphere!;
      lista.forEach((p, i) => {
        o.position.set(p.este, m.altura(p.este, p.sur) - 0.06, p.sur); o.rotation.y = p.giro; o.scale.setScalar(p.escala); o.updateMatrix(); o.matrix.toArray(matriz, i * 16);
        esfera.set([p.este, o.position.y + alto.center.y * p.escala, p.sur, (alto.radius + 0.5) * p.escala], i * 4);
      });
      // Tronco y hojas del mismo árbol comparten la lista de lugares, así se manda una sola vez a la tarjeta gráfica.
      const hacer = (padre: THREE.Group, lugares: THREE.InstancedBufferAttribute, g: THREE.BufferGeometry, mat: THREE.Material, sombra: THREE.Material | null = null) => {
        const x = new THREE.InstancedMesh(g, mat, 0); x.instanceMatrix = lugares; x.frustumCulled = false; x.receiveShadow = !sombra; x.castShadow = !!sombra; x.visible = false;
        if (sombra) soloSombra(x);
        if (sombra && sombra !== nada) x.customDepthMaterial = sombra;
        padre.add(x); return x;
      };
      const lugares = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); a.setUsage(THREE.DynamicDrawUsage); return a; };
      // Una sola vez por planta y antes de ordenar las hojas: la lista de cuáles quedan depende del orden original.
      if (!fondos.has(k)) fondos.set(k, deAfueraAdentro(hojasDeFondo(r.geo[`${k}_hojas_lejos`], k)));
      const arb = e === 'arbusto', copa = (nivel: string) => deAfueraAdentro(r.geo[`${k}_hojas${nivel}`]), v = lugares(), v1 = lugares(), v2 = lugares(), s = lugares(), f = lugares(), deFondo = fondos.get(k)!, tronco = (nivel: string) => r.geo[`${k}_tronco${nivel}`];
      const grupo: Grupo = { vive: new Uint8Array(n).fill(1), lista, matriz, esfera, pierdeHojas: e !== 'pino',
        niveles: [
          [hacer(this.visibles, v, tronco(''), mt), hacer(this.visibles, v, copa(''), mh)],
          [hacer(this.visibles, v1, tronco('_lejos'), mt), hacer(this.visibles, v1, copa('_lejos'), mh)],
          [...(arb ? [] : [hacer(this.visibles, v2, tronco('_sombra'), mt)]), hacer(this.visibles, v2, deFondo, mh)],
        ],
        sombra: [...(arb ? [] : [hacer(this.sombras, s, tronco('_sombra'), nada, nada)]), hacer(this.sombras, s, copa('_sombra'), nadaHojas, ms)],
        reflejo: arb ? [] : [hacer(this.reflejos, f, tronco('_sombra'), mt), hacer(this.reflejos, f, deFondo, mh)],
        enOrilla: arb ? [] : lista.flatMap((p, i) => (m.orilla(p.este, p.sur) < 12 ? [i] : [])) };
      this.grupos.push(grupo); lista.forEach((p, i) => this.donde.set(p, { g: grupo, i }));
    }
  }
  /** Pasa a los árboles detallados o a los de siempre. Los detallados se arman recién la primera vez que se piden. */
  detallar(si: boolean) {
    if (si === this.fino) return; this.fino = si;
    if (!this.trajes.length) {
      const mats = new Map<string, [THREE.Material, THREE.Material, THREE.Material]>();
      for (const g of this.grupos) {
        if (g.lista[0].especie === 'arbusto') {
          const cual = bayaDe(g.lista[0]), mata = mataDe(cual), mat = materialesDeMata(cual), s = g.sombra[0], antes = [s.geometry, s.material, s.customDepthMaterial] as const;
          const cambia = (x: THREE.InstancedMesh, forma: THREE.BufferGeometry, m: THREE.Material) => { const a = x.geometry, b = x.material; this.trajes.push(() => { x.geometry = this.fino ? forma : a; x.material = this.fino ? m : b; }); };
          g.niveles.forEach((l, i) => { cambia(l[l.length - 1], mata.hojas[i], mat.hojas); if (l.length > 1) cambia(l[0], mata.tallos, mat.tallos); });
          this.trajes.push(() => { s.geometry = this.fino ? mata.hojas[1] : antes[0]; g.lejos = this.fino ? [mata.hojas[1], mata.hojas[2]] : undefined; s.material = this.fino ? mat.llano : antes[1]; s.customDepthMaterial = this.fino ? mat.sombra : antes[2]; }); continue;
        }
        const e = g.lista[0].especie, k = e + g.lista[0].variante, arb = e === 'arbusto', geo = (n: string) => this.r.geo[`${k}_${n}`]; if (!mats.has(e)) mats.set(e, [troncoFino(e, this.r), hojasFinas(e, this.r, false), hojasFinas(e, this.r, true)]);
        const pies = [conPie(geo('tronco'), true), conPie(geo('tronco_lejos'), false)], ramas = conPie(geo('tronco'), false), [mt, mh, ms] = mats.get(e)!, densa = deAfueraAdentro(copaDensa(geo('hojas'))), traje = (x: THREE.InstancedMesh, forma: THREE.BufferGeometry, mat: THREE.Material) => { const a = x.geometry, b = x.material; this.trajes.push(() => { x.geometry = this.fino ? forma : a; x.material = this.fino ? mat : b; }); };
        g.niveles.forEach((l, i) => { const h = l[l.length - 1]; traje(h, [densa, geo('hojas'), geo('hojas_lejos')][i], mh); if (l.length > 1) traje(l[0], pies[i] ?? geo('tronco_sombra'), mt); });
        const deFondo = g.niveles[2][g.niveles[2].length - 1].geometry; this.trajes.push(() => { g.troncos = this.fino ? [pies[1], ramas] : undefined; g.hojasLejos = this.fino ? [geo('hojas_lejos'), deFondo] : undefined; });
        const s = g.sombra[g.sombra.length - 1], antes = s.customDepthMaterial, forma = s.geometry; this.trajes.push(() => { s.customDepthMaterial = this.fino ? ms : antes; s.geometry = this.fino ? geo('hojas_lejos') : forma; g.lejos = this.fino ? [geo('hojas_lejos'), forma] : undefined; });
        if (!arb) { traje(g.reflejo[0], g.reflejo[0].geometry, mt); traje(g.reflejo[1], g.reflejo[1].geometry, mh); }
      }
    }
    for (const t of this.trajes) t();
  }
  /** Copia los lugares de los que entran en la caja. Devuelve cuántos son. */
  private juntar(g: Grupo, destino: THREE.InstancedBufferAttribute, indices: number[] | null, llega?: (x: number, z: number, radio: number) => boolean, sirve?: (i: number) => boolean): number {
    const d = destino.array as Float32Array, e = g.esfera, total = indices?.length ?? g.lista.length; let n = 0;
    for (let j = 0; j < total; j++) {
      const i = indices ? indices[j] : j, k = i * 4; if (!g.vive[i] || (sirve && !sirve(i))) continue; this.esf.center.set(e[k], e[k + 1], e[k + 2]); this.esf.radius = e[k + 3];
      if (!this.preparando && (!this.frustum.intersectsSphere(this.esf) || (llega && !llega(e[k], e[k + 2], e[k + 3])))) continue;
      d.set(g.matriz.subarray(i * 16, i * 16 + 16), n * 16); n++;
      if (this.preparando) break;
    }
    destino.clearUpdateRanges(); destino.addUpdateRange(0, n * 16); if (n) destino.needsUpdate = true;
    return n;
  }
  /** Saca lo que se taló. Si "cae" es cierto, el árbol se vuelca antes de desaparecer. */
  sacar(a: Aldea, cae: boolean) {
    for (const f of a.fuentes) {
      if (!f.fuera || (f.tipo !== 'arbol' && f.tipo !== 'arbusto')) continue;
      const d = this.donde.get((f.tipo === 'arbol' ? this.m.arboles : this.m.arbustos)[f.indice]); if (!d || !d.g.vive[d.i] || this.cayendo.some((x) => x.g === d.g && x.i === d.i)) continue;
      const cerca = a.gente.find((g) => Math.hypot(g.este - f.este, g.sur - f.sur) < 3);
      if (!cae || f.tipo === 'arbusto' || !cerca) { d.g.vive[d.i] = 0; continue; }
      const x = f.este - cerca.este, z = f.sur - cerca.sur, l = Math.hypot(x, z) || 1; // cae para el lado contrario a quien lo cortó
      this.cayendo.push({ ...d, t: 0, eje: new THREE.Vector3(z / l, 0, -x / l), base: new THREE.Matrix4().fromArray(d.g.matriz, d.i * 16) });
    }
  }
  /** Mueve los árboles que están cayendo. Devuelve 1 si alguno se movió y 2 si alguno terminó de caer. */
  caer(dt: number): 0 | 1 | 2 {
    if (!this.cayendo.length) return 0;
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(), p = new THREE.Vector3(); let fin = false;
    for (const c of this.cayendo) {
      c.t += dt; const k = Math.min(1, c.t / 1.5); p.setFromMatrixPosition(c.base);
      m.copy(c.base).setPosition(0, 0, 0).premultiply(q.makeRotationAxis(c.eje, k * k * k * 1.45)).setPosition(p.x, p.y - Math.max(0, c.t - 1.9) * 1.6, p.z); m.toArray(c.g.matriz, c.i * 16);
      if (c.t > 2.6) { c.g.vive[c.i] = 0; c.base.toArray(c.g.matriz, c.i * 16); fin = true; }
    }
    this.cayendo = this.cayendo.filter((c) => c.t <= 2.6); return fin ? 2 : 1;
  }
  /** En invierno las hojas caídas no se mandan a dibujar. */
  private pelado(g: Grupo): boolean { return g.pierdeHojas && U.uCaida.value > 0.98 && !this.preparando; }
  elegir(cam: THREE.OrthographicCamera, distancia: number) {
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // Cada planta pasa a tener menos detalle a una distancia apenas distinta: al alejarse cambian de a pocas, y no todas de golpe.
    const nivelA = (k: number, cortes: number[]) => cortes.filter((x) => distancia >= x * k).length, corre = (i: number) => 0.9 + 0.2 * ((i * 0.618) % 1);
    for (const g of this.grupos) {
      const cortes = this.fino && g.lista[0].especie === 'arbusto' ? MATAS : NIVELES, alto = nivelA(0.9, cortes); if (g.lejos) g.sombra[g.sombra.length - 1].geometry = g.lejos[distancia > SOMBRA_SIMPLE ? 1 : 0]; const bajo = nivelA(1.1, cortes), pelado = this.pelado(g);
      if (g.hojasLejos) g.niveles[2][g.niveles[2].length - 1].geometry = g.hojasLejos[distancia > MUY_LEJOS ? 1 : 0];
      if (g.troncos) g.niveles[1][0].geometry = g.troncos[g.pierdeHojas && U.uCaida.value > 0.3 ? 1 : 0];
      g.niveles.forEach((l, q) => {
        const va = q >= bajo && q <= alto, n = va ? this.juntar(g, l[0].instanceMatrix, null, undefined, alto === bajo || this.preparando ? undefined : (i) => nivelA(corre(i), cortes) === q) : 0;
        // Sin hojas se ven todas las ramas, así que de lejos hace falta el tronco con más detalle.
        l.forEach((x, k) => { x.count = pelado && k === l.length - 1 ? 0 : n; x.visible = x.count > 0; });
        if (pelado && q === 2 && n && l.length > 1) { const t = g.niveles[1][0]; if (!t.count) { t.count = this.juntar(g, t.instanceMatrix, null, undefined, alto === bajo ? undefined : (i) => nivelA(corre(i), cortes) >= 1); t.visible = t.count > 0; } l[0].count = 0; l[0].visible = false; }
      });
    }
  }
  /** Los que pueden dar sombra en lo que se ve: un poco más que los visibles, y con menos detalle. */
  elegirSombras(caja: THREE.Matrix4, llega: (x: number, z: number, radio: number) => boolean) { this.elegirPara(caja, (g) => g.sombra, null, llega); }
  /** Solo los de la orilla se reflejan en el río. */
  elegirReflejo(caja: THREE.Matrix4) { this.elegirPara(caja, (g) => g.reflejo, (g) => g.enOrilla); }
  private elegirPara(caja: THREE.Matrix4, mallas: (g: Grupo) => THREE.InstancedMesh[], cuales: ((g: Grupo) => number[]) | null, llega?: (x: number, z: number, radio: number) => boolean) {
    this.frustum.setFromProjectionMatrix(caja);
    for (const g of this.grupos) {
      const l = mallas(g); if (!l.length) continue;
      const n = this.juntar(g, l[0].instanceMatrix, cuales?.(g) ?? null, llega), hojas = l[l.length - 1], pelado = this.pelado(g);
      for (const x of l) { x.count = x === hojas && pelado ? 0 : n; x.visible = x.count > 0; }
    }
  }
}

/** Las bayas de los arbustos y los juncos: se ve cuánto queda en cada uno. */
export class Brotes {
  readonly grupo = new THREE.Group(); private bayas: THREE.InstancedMesh; private juncos: THREE.InstancedMesh; private seco = new THREE.Color('#d8b066'); private brotes = -1;
  /** Dónde va cada uno. De acá se eligen los que caen en la pantalla. */
  private lugares: [THREE.InstancedMesh, THREE.Matrix4[]][];
  constructor(private m: Mapa, private r: Recursos) {
    const hacer = (g: THREE.BufferGeometry, n: number) => { const x = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, n)); x.frustumCulled = false; x.receiveShadow = true; this.grupo.add(x); return x; };
    this.bayas = hacer(BAYAS, m.arbustos.length * 10); this.juncos = hacer(JUNCO, m.juncos.length); this.lugares = [[this.bayas, []], [this.juncos, []]];
  }
  private frutos: THREE.InstancedMesh[] = []; private fino = false;
  /** En los gráficos altos, cada arbusto muestra los racimos de su especie. */
  detallar(si: boolean) {
    if (si === this.fino) return; this.fino = si; this.brotes = -1; if (this.frutos.length) return;
    const mat = materialFrutos(), cuantos = [0, 0, 0, 0]; for (const p of this.m.arbustos) cuantos[bayaDe(p)] += 14;
    this.frutos = racimosDe(2).map((g, i) => { const x = new THREE.InstancedMesh(g, mat, Math.max(1, cuantos[i])); x.frustumCulled = false; x.receiveShadow = true; this.grupo.add(x); return x; });
  }
  /** Dice si cambió algo: después hay que volver a elegir. */
  actualizar(a: Aldea): boolean {
    if (a.brotes === this.brotes) return false; this.brotes = a.brotes;
    const o = new THREE.Object3D(), b: THREE.Matrix4[] = [], j: THREE.Matrix4[] = []; const f4: THREE.Matrix4[][] = [[], [], [], []]; this.lugares = [[this.bayas, b], [this.juncos, j], ...this.frutos.map((x, i): [THREE.InstancedMesh, THREE.Matrix4[]] => [x, f4[i]])];
    for (const f of a.fuentes) {
      if (f.fuera) continue;
      if (f.tipo === 'arbusto') {
        const p = this.m.arbustos[f.indice], bola = this.r.geo[`${p.especie}${p.variante}_hojas`].boundingSphere!, y = this.m.altura(p.este, p.sur) - 0.06, R = bola.radius * p.escala;
        if (this.fino) {
          // Asoman por fuera de la mata, arriba y a los costados, y siempre en el mismo lugar: al juntar, se van de a uno.
          const cual = bayaDe(p), cuantos = Math.min(14, Math.ceil((f.queda / f.total) * 14)), ancho = [0.52, 0.74, 0.54, 0.52][cual], sube = [1.2, 0.9, 0.95, 1.08][cual];
          for (let i = 0; i < cuantos; i++) {
            const g = ((i * 0.75488 + f.id * 0.31) % 1) * 6.283, t = (i * 0.56984 + f.id * 0.37) % 1, ras = (0.12 + 0.84 * Math.sqrt(t)) * ancho * p.escala;
            o.position.set(p.este + Math.cos(g) * ras, y + sube * (1.04 - 0.62 * t * t) * p.escala, p.sur + Math.sin(g) * ras); o.rotation.set(0, g * 1.7, 0); o.scale.setScalar(p.escala * (0.95 + 0.25 * ((i * 0.37) % 1))); o.updateMatrix(); f4[cual].push(o.matrix.clone());
          }
          continue;
        }
        for (let i = 0; i < Math.min(10, f.queda); i++) {
          const g = i * 2.4 + f.id, alto = 0.25 + 0.7 * ((i * 0.618 + f.id * 0.37) % 1), ras = Math.sqrt(1 - alto * alto) * 0.72 * R; // repartidas por la copa, siempre en el mismo lugar
          o.position.set(p.este + Math.cos(g) * ras, y + bola.center.y * p.escala + alto * R * 0.62, p.sur + Math.sin(g) * ras); o.rotation.set(0, g, 0); o.scale.setScalar(0.9); o.updateMatrix(); b.push(o.matrix.clone());
        }
      } else if (f.tipo === 'junco') {
        const p = this.m.juncos[f.indice], k = 0.3 + (0.7 * f.queda) / f.total; o.position.set(p.este, this.m.altura(p.este, p.sur) - 0.05, p.sur); o.rotation.set(0, p.giro, 0); o.scale.set(p.escala, p.escala * k, p.escala); o.updateMatrix(); j.push(o.matrix.clone());
      }
    }
    return true;
  }
  elegir(cam: THREE.OrthographicCamera, distancia: number) {
    const detalle = distancia < 24 ? 2 : distancia < 46 ? 1 : 0; this.frutos.forEach((x, i) => { x.geometry = racimosDe(detalle)[i]; });
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), e = new THREE.Sphere(new THREE.Vector3(), 1.6);
    for (const [malla, l] of this.lugares) { let n = 0; for (const m of l) if (f.intersectsSphere((e.center.setFromMatrixPosition(m), e))) malla.setMatrixAt(n++, m); malla.count = n; malla.visible = n > 0; malla.instanceMatrix.needsUpdate = true; }
  }
  /** En otoño e invierno los juncos se secan. */
  tenir() { (this.juncos.material as THREE.MeshLambertMaterial).color.set('#ffffff').lerp(this.seco, Math.max(U.uSeco.value - 0.35, 0) * 1.6 * (U.uFlores.value > 0.2 ? 0.3 : 1)); }
}

export function crearPiedras(m: Mapa, r: Recursos) {
  const grupo = new THREE.Group(), usables = new Map<string, { malla: THREE.InstancedMesh; i: number; matriz: THREE.Matrix4 }>();
  const poner = (tipo: string, todas: Piedra[], lista: Piedra[], modelo: string, mat: THREE.Material, hundir: number, achatar: number) => {
    if (!lista.length) return;
    const x = new THREE.InstancedMesh(r.geo[modelo], mat, lista.length), o = new THREE.Object3D();
    const n = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    lista.forEach((p, i) => {
      const d = 0.5 * p.escala, h = (a: number, b: number) => m.altura(p.este + a, p.sur + b);
      n.set(h(-d, 0) - h(d, 0), 2 * d, h(0, -d) - h(0, d)).normalize();
      o.position.set(p.este, h(0, 0) - hundir * p.escala, p.sur);
      o.quaternion.setFromUnitVectors(arriba, n).multiply(q.setFromAxisAngle(arriba, p.giro));
      o.scale.set(p.escala, p.escala * achatar, p.escala); o.updateMatrix(); x.setMatrixAt(i, o.matrix);
      usables.set(`${tipo}${todas.indexOf(p)}`, { malla: x, i, matriz: o.matrix.clone() });
    });
    soloSombra(x); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; grupo.add(x);
  };
  const mat = materialPiedra('roca', r, 0.7);
  for (let i = 0; i < 7; i++) poner('piedra', m.piedras, m.piedras.filter((p) => p.modelo === i), `roca${i}`, mat, 0.12, 1);
  poner('tronco', m.caidos, m.caidos, 'caido0', materialPiedra('caido', r, 0.55), 0.04, 1.15);
  poner('tocon', m.tocones, m.tocones, 'tocon0', materialPiedra('tocon', r, 0.3), 0.05, 1);
  const vistos = new Map<number, number>(), M = new THREE.Matrix4();
  /** Lo que se va juntando se achica, y lo agotado desaparece. */
  const actualizar = (a: Aldea) => {
    for (const f of a.fuentes) {
      const u = usables.get(f.tipo + f.indice); if (!u || (vistos.get(f.id) ?? f.total) === f.queda) continue;
      vistos.set(f.id, f.queda);
      const k = f.queda ? 0.55 + (0.45 * f.queda) / f.total : 0; u.malla.setMatrixAt(u.i, M.copy(u.matriz).scale(new THREE.Vector3(k, k, k))); u.malla.instanceMatrix.needsUpdate = true;
    }
  };
  /** Vuelven a verse después de haber hecho las sombras. */
  const reponer = () => { for (const x of grupo.children as THREE.InstancedMesh[]) if (!x.count) x.count = x.userData.eran as number; };
  return { grupo, actualizar, reponer };
}
