import { apartar, type Vara } from './roce';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Azar } from '../sim/azar';
import { RUIDO, U } from './ambiente';

/**
 * Los arbustos de los gráficos altos, según cuatro plantas reales. Es solo aspecto: para las reglas, todas dan "bayas".
 * Hojas y frutos son más grandes que en la realidad (cerca del triple): a su tamaño no se verían desde esta altura.
 * - Frambuesa (Rubus idaeus): cañas erguidas; hoja de 3 a 5 partes con el revés pálido; fruto rojo opaco, en forma de dedal y colgando.
 * - Mora (Rubus fruticosus): varas que se arquean hasta el suelo; hoja en abanico, oscura; frutos verdes, rojos y negros a la vez. Guarda parte de las hojas en invierno.
 * - Arándano (Vaccinium): mata baja y tupida; hojitas ovales y ramitas rojizas; bayas azules con una capa clara y una coronita. En otoño, rojo intenso.
 * - Grosella roja (Ribes rubrum): hoja con lóbulos, como de parra; racimos que cuelgan, con las de la punta todavía verdes.
 */
interface Especie { varas: number; alto: number; abre: number; arco: number; hojas: number; desde: number; tallo: string; verde: string; claro: string; otono: string; guarda: number; brillo: number; parte: (az: Azar) => Suelta }
interface Suelta { pos: number[]; uv: number[]; idx: number[] }
const suma = (l: Suelta[]): Suelta => { const r: Suelta = { pos: [], uv: [], idx: [] }; for (const x of l) { const n = r.pos.length / 3; r.pos.push(...x.pos); r.uv.push(...x.uv); r.idx.push(...x.idx.map((i) => i + n)); } return r; };
/** Una hoja que nace en (x, z) y apunta hacia el ángulo dado; 0 es z positivo. */
const lamina = (ancho: number, largo: number, perfil: [number, number][], x = 0, z = 0, giro = 0): Suelta => {
  const r: Suelta = { pos: [], uv: [], idx: [] }, c = Math.cos(giro), s = Math.sin(giro);
  perfil.forEach(([t, w], f) => { for (const l of [-1, 0, 1]) { const a = l * w * ancho, b = t * largo; r.pos.push(x + a * c + b * s, ancho * (0.42 * Math.abs(l) * w - 0.9 * t * t) + 0.004 * Math.cos(giro), z - a * s + b * c); r.uv.push(l * w, t); } if (f) for (const k of [0, 1]) { const i = (f - 1) * 3 + k, j = f * 3 + k; r.idx.push(i, j, i + 1, i + 1, j, j + 1); } });
  return r;
};
const FOLIOLO: [number, number][] = [[0, 0.12], [0.3, 1], [0.68, 0.7], [1, 0.02]], OVAL: [number, number][] = [[0, 0.1], [0.5, 1], [1, 0.05]];
const lobulada = (r: number): Suelta => { // cinco lóbulos: la nervadura va del pie a cada punta
  const s: Suelta = { pos: [0, 0.012, 0], uv: [0, 0], idx: [] }, puntas: [number, number][] = [[-2.5, 0.5], [-2.0, 0.78], [-1.5, 0.62], [-0.98, 1], [-0.5, 0.68], [0, 1.15], [0.5, 0.68], [0.98, 1], [1.5, 0.62], [2.0, 0.78], [2.5, 0.5]];
  puntas.forEach(([g, k], i) => { s.pos.push(Math.sin(g) * k * r, i % 2 ? -0.02 : 0.018, r * 0.35 + Math.cos(g) * k * r); s.uv.push(i % 2 ? 0 : 1, 1); if (i) s.idx.push(0, i, i + 1); }); return s;
};
const ESPECIES: Especie[] = [
  { varas: 18, alto: 0.95, abre: 0.54, arco: 0.35, hojas: 8, desde: 0.3, tallo: '#9a7a4c', verde: '#5f8a3a', claro: '#86ab52', otono: '#c9a13c', guarda: 0, brillo: 0.25, parte: (az) => suma([lamina(0.05, 0.18, FOLIOLO, 0, 0.1), ...[-1, 1].flatMap((l) => [lamina(0.041, 0.14, FOLIOLO, 0, 0.08, l * 1.3), ...(az.entre(0, 1) < 0.45 ? [lamina(0.042, 0.115, FOLIOLO, 0, 0.025, l * 1.35)] : [])])]) },
  { varas: 17, alto: 0.81, abre: 0.85, arco: 1.75, hojas: 9, desde: 0.16, tallo: '#7d3f38', verde: '#3d6a30', claro: '#5d8a3c', otono: '#8a4a30', guarda: 0.45, brillo: 0.55, parte: (az) => suma([lamina(0.053, 0.17, FOLIOLO, 0, 0.05), ...[-1, 1].flatMap((l) => [lamina(0.047, 0.15, FOLIOLO, 0, 0.05, l * 1.05), ...(az.entre(0, 1) < 0.55 ? [lamina(0.045, 0.115, FOLIOLO, 0, 0.045, l * 1.85)] : [])])]) },
  { varas: 30, alto: 0.7, abre: 0.57, arco: 0.2, hojas: 9, desde: 0.24, tallo: '#8f5238', verde: '#4f7d44', claro: '#7da35c', otono: '#b5342c', guarda: 0, brillo: 0.6, parte: (az) => lamina(0.034, az.entre(0.1, 0.125), OVAL) },
  { varas: 25, alto: 0.86, abre: 0.57, arco: 0.5, hojas: 9, desde: 0.22, tallo: '#8b7a62', verde: '#4f8038', claro: '#7da447', otono: '#c4a63e', guarda: 0, brillo: 0.35, parte: (az) => lobulada(az.entre(0.072, 0.094)) },
];

export interface Mata { tallos: THREE.BufferGeometry; hojas: THREE.BufferGeometry[]; /** Puntos a lo largo de cada vara, para colgar los racimos. */ varas: { en: THREE.Vector3; vara: Vara }[] }
const matas: (Mata | undefined)[] = [];
/** Los tallos y las hojas en tres detalles: de cerca, a media distancia y de lejos. */
export function mataDe(cual: number): Mata {
  if (matas[cual]) return matas[cual];
  const e = ESPECIES[cual], az = new Azar(301 + cual), tallos: THREE.BufferGeometry[] = [], sueltas: { m: THREE.Matrix4; h: Suelta; azar: number; vara: Vara }[] = [], varas: Mata['varas'] = [], R = Math.max(e.abre, 0.5), color = new THREE.Color(e.tallo);
  for (let v = 0; v < e.varas; v++) {
    const g = v * 2.39996 + az.entre(-0.3, 0.3), abre = e.abre * Math.sqrt((v + 0.6) / e.varas) * az.entre(0.85, 1.12), alto = e.alto * az.entre(0.8, 1.08) * (1 - 0.22 * (v / e.varas)), base = new THREE.Vector3(Math.sin(g) * 0.1, 0, Math.cos(g) * 0.1);
    const en = (t: number) => new THREE.Vector3(base.x + Math.sin(g) * abre * Math.pow(t, 1.35), Math.max(0.03, alto * t * (1 + e.arco * (1 - t)) / (1 + e.arco * 0.25)), base.z + Math.cos(g) * abre * Math.pow(t, 1.35));
    const fin = en(1), suya = (v * 0.618) % 1, vara = (t: number): Vara => [fin.x, fin.z, t, suya]; for (const t of [0.5, 0.62, 0.75, 0.88, 1]) varas.push({ en: en(t), vara: vara(t) });
    const tubo = afinar(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.33, 0.66, 1].map(en)), 5, 0.0095, 4), 5); tubo.setAttribute('vara', new THREE.Float32BufferAttribute(Array.from({ length: tubo.getAttribute('position').count }, (_, i) => vara(Math.floor(i / 5) / 5)).flat(), 4)); const b = tubo.toNonIndexed(), n = b.getAttribute('position').count; b.deleteAttribute('uv'); b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [color.r, color.g, color.b]).flat(), 3)); tallos.push(b);
    for (let i = 0; i < e.hojas; i++) {
      const t = e.desde + ((1 - e.desde) * (i + 0.7)) / e.hojas, p = en(Math.min(1, t)), hacia = g + (i % 2 ? 1 : -1) * az.entre(0.5, 1.5) * (i === e.hojas - 1 ? 0.2 : 1), o = new THREE.Object3D();
      o.position.copy(p); o.rotation.set(az.entre(-0.1, 0.55), hacia, az.entre(-0.3, 0.3), 'YXZ'); o.scale.setScalar(az.entre(0.85, 1.2)); o.updateMatrix(); sueltas.push({ m: o.matrix.clone(), h: e.parte(az), azar: az.entre(0, 1), vara: vara(Math.min(1, t)) });
    }
  }
  const armar = (cada: number, agranda: number) => {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], dato: number[] = [], cuelga: number[] = [], x = new THREE.Vector3(), agr = new THREE.Matrix4().makeScale(agranda, agranda, agranda);
    sueltas.forEach(({ m, h, azar, vara }, i) => {
      if (i % cada) return; const g = new THREE.BufferGeometry(); g.setIndex(h.idx); g.setAttribute('position', new THREE.Float32BufferAttribute(h.pos, 3)); g.computeVertexNormals(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, agr)); const p = g.getAttribute('position'), n = g.getAttribute('normal');
      for (const k of h.idx) {
        x.fromBufferAttribute(p, k); const borde = Math.min(1.2, Math.hypot(x.x, x.z) / R), hondo = Math.max(0, e.alto * (1 - 0.55 * borde * borde) - x.y), lejos = Math.max(Math.exp(-hondo * 2.6), Math.min(1, borde) ** 3), vol = new THREE.Vector3(x.x / R, 0.55 + x.y * 0.5, x.z / R).normalize(); pos.push(x.x, x.y, x.z);
        x.fromBufferAttribute(n, k); if (x.y < 0) x.negate(); x.add(vol).normalize(); nor.push(x.x, x.y, x.z); uv.push(h.uv[k * 2], h.uv[k * 2 + 1]); dato.push(0.2 + 0.8 * lejos, azar, p.getY(k) / e.alto); cuelga.push(...vara);
      }
    });
    const b = new THREE.BufferGeometry(); for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['uvh', uv, 2], ['dato', dato, 3], ['vara', cuelga, 4]] as const) b.setAttribute(n, new THREE.Float32BufferAttribute(l, k)); return b;
  };
  return (matas[cual] = { tallos: mergeGeometries(tallos)!, hojas: [armar(1, 1), armar(2, 1.32), armar(4, 1.75)], varas });
}
/** Más gruesa en la base y fina en la punta. */
function afinar(g: THREE.TubeGeometry, tramos: number) { const p = g.getAttribute('position'), n = p.count / (tramos + 1); for (let t = 0; t <= tramos; t++) { const c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < n - 1; i++) c.add(v.fromBufferAttribute(p, t * n + i)); c.divideScalar(n - 1); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, t * n + i).sub(c).multiplyScalar(2.1 - 1.5 * (t / tramos)).add(c); p.setXYZ(t * n + i, v.x, v.y, v.z); } } return g; }
const VIENTO = /* glsl */ `float soplo = 0.6 + 0.4*sin(uTiempo*0.42 - instanceMatrix[3].x*0.09 - instanceMatrix[3].z*0.06), sube = clamp(position.y, 0.0, 1.4); transformed += vec3(sin(uTiempo*1.7 + instanceMatrix[3].x + position.z*2.0), 0.0, cos(uTiempo*1.4 + instanceMatrix[3].z + position.x*2.0))*0.022*sube*soplo;`;
const listos = new Map<string, THREE.Material>();
/** Los materiales de una mata: tallos, hojas, lo que hace sombra (el que se dibuja y el de la profundidad). */
export function materialesDeMata(cual: number): { tallos: THREE.Material; hojas: THREE.Material; llano: THREE.Material; sombra: THREE.Material } {
  const e = ESPECIES[cual], hacer = <M extends THREE.Material>(clave: string, mat: M, f: (s: THREE.WebGLProgramParametersWithUniforms) => void): M => { const k = clave; if (listos.has(k)) return listos.get(k) as M; mat.customProgramCacheKey = () => `mata${clave.replace(/\d/, '')}`; mat.onBeforeCompile = f; if (clave.startsWith('hojas') || clave === 'tallos') apartar(mat, 'mata'); /* la sombra queda quieta: se rehace cada tanto */ listos.set(k, mat); return mat; };
  const u = { uVerde: { value: new THREE.Color(e.verde) }, uClaro: { value: new THREE.Color(e.claro) }, uOtonal: { value: new THREE.Color(e.otono) }, uGuarda: { value: e.guarda }, uBrillo: { value: e.brillo } };
  const vertice = (s: THREE.WebGLProgramParametersWithUniforms, extra: string) => { Object.assign(s.uniforms, U, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo, uCaida, uGuarda; attribute vec2 uvh; attribute vec3 dato; varying vec2 vEn; varying vec4 vDato; varying vec3 vSitio;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${VIENTO}\n${extra}`); };
  const cae = `vEn = uvh; vDato = vec4(dato, fract(instanceMatrix[3].x*3.7 + instanceMatrix[3].z*5.3)); vSitio = position + instanceMatrix[3].xyz; transformed += normal*sin(uTiempo*5.7 + dato.y*43.0)*0.006*soplo; if (dato.y < uCaida*1.02*(1.0 - uGuarda)) transformed = vec3(0.0, -50.0, 0.0);`;
  return {
    llano: hacer('llano', new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), () => {}),
    sombra: hacer(`sombra${cual}`, new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking }), (s) => vertice(s, cae)),
    tallos: hacer('tallos', new THREE.MeshLambertMaterial({ vertexColors: true }), (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${VIENTO}`); }),
    hojas: hacer(`hojas${cual}`, Object.assign(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { defines: { SOMBRA_LIVIANA: '' } }), (s) => {
      vertice(s, cae);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vEn; varying vec4 vDato; varying vec3 vSitio; uniform vec3 uVerde, uClaro, uOtonal, uOjo, uDirSol; uniform float uOtono, uNieve, uFlores, uBrillo; ${RUIDO}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        // Nervadura del medio, las que salen de ella y el borde un poco más oscuro.
        float h = (vEn.y - abs(vEn.x)*0.30)*7.0, cabe = 1.0 - smoothstep(0.25, 0.6, fwidth(h)), medio = 1.0 - smoothstep(0.04, 0.16, abs(vEn.x)), nervio = (1.0 - smoothstep(0.0, 0.22, abs(fract(h) - 0.5)))*cabe;
        float fuera = vDato.x, azar = fract(vDato.y*17.0), mancha = ruido2(vSitio.xz*2.2);
        vec3 co = mix(uVerde, uClaro, clamp(azar*0.55 + mancha*0.35 + (fuera - 0.7)*0.7 + uFlores*0.15, 0.0, 1.0));
        co = mix(co, uOtonal*(0.7 + 0.6*azar), uOtono*(0.55 + 0.45*step(0.25, fract(vDato.y*7.0))));
        co *= 0.86 + 0.20*medio + 0.14*nervio - 0.12*smoothstep(0.6, 1.0, abs(vEn.x)) + 0.16*(ruido2(vEn*vec2(6.0, 11.0) + vDato.y*40.0) - 0.5);
        float hueco = mix(0.20, 1.0, smoothstep(0.30, 0.95, fuera)); diffuseColor.rgb = co*mix(hueco, 1.0, 0.25);`)
        // Las dos caras de la hoja reciben la luz como si fueran la de arriba; el revés es más pálido.
        .replace('#include <normal_fragment_begin>', `vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4)))*vec3(1.0,1.08,0.9), 0.18);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92)*(0.55 + 0.45*fuera), uNieve*smoothstep(0.35, 0.8, inverseTransformDirection(normal, viewMatrix).y*fuera + (azar - 0.5)*0.5)*0.8);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= hueco;
        #if NUM_DIR_LIGHTS > 0
          float contra = max(-dot(normalize(uOjo.xz), normalize(uDirSol.xz + 1e-4)), 0.0)*smoothstep(1.0, 0.3, uDirSol.y), pasa = max(dot(-normal, directLight.direction), 0.0);
          reflectedLight.directDiffuse += co*vec3(1.25,1.35,0.6)*directLight.color*RECIPROCAL_PI*(0.12 + 0.5*pasa + 0.5*contra)*smoothstep(0.5, 1.0, fuera)*(1.0 - uNieve*0.6);
          reflectedLight.directDiffuse += directLight.color*uBrillo*0.10*pow(max(dot(normal, normalize(directLight.direction + vec3(0.0,0.0,1.0))), 0.0), 24.0)*(1.0 - uNieve);
        #endif`);
    }),
  };
}

// --- Los frutos ---
interface Fruto { g: THREE.BufferGeometry; color: string; /** 0 = tallito u hoja, 1 = hecho de granitos, 2 = baya con capa clara, 3 = baya casi transparente */ de: number }
const fruto = (l: Fruto[]) => mergeGeometries(l.map(({ g, color, de }) => { const b = g.index ? g.toNonIndexed() : g, n = b.getAttribute('position').count, c = new THREE.Color(color); if (!b.getAttribute('enBola')) b.setAttribute('enBola', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); b.deleteAttribute('uv'); b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); b.setAttribute('tela', new THREE.Float32BufferAttribute(new Float32Array(n).fill(de), 1)); return b; }))!;
/** Una bola lisa que recuerda la dirección de cada punto, para dibujarle los granitos o la corona. "punta" la afina hacia abajo. */
const bola = (r: number, alto: number, punta: number, x: number, y: number, z: number, detalle = 0) => { const g = detalle === 2 ? new THREE.IcosahedronGeometry(1, 1) : detalle ? new THREE.IcosahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1, 0), p = g.getAttribute('position'); g.setAttribute('enBola', p.clone()); g.setAttribute('normal', p.clone()); for (let i = 0; i < p.count; i++) { const k = 1 - punta * Math.max(0, -p.getY(i)); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * alto, p.getZ(i) * r * k); } g.translate(x, y, z); return g; };
const estrella = (r: number, x: number, y: number, z: number) => { const g = new THREE.ConeGeometry(r, r * 0.35, 5, 1, true); g.translate(x, y, z); return g; };
const palito = (a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(0.004, 0.006, d.length(), 3, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
const racimos: THREE.BufferGeometry[][] = [];
/** Un racimo de cada especie, en el orden de "ESPECIES". Cuelga desde (0, 0, 0). Con detalle 2 es para verlo de cerca; con 1 y 0 quedan solo las bayas, más simples: ahí cada una mide cinco puntos o menos. */
export function racimosDe(detalle: 0 | 1 | 2): THREE.BufferGeometry[] {
  if (racimos[detalle]) return racimos[detalle]; const cerca = detalle === 2;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), rubus = (r: number, alto: number, punta: number, lista: [number, number, number, string][], caliz: string): THREE.BufferGeometry => fruto(lista.flatMap(([x, y, z, c]): Fruto[] => [{ g: bola(r, alto, punta, x, y, z, detalle), color: c, de: 1 }, ...(!cerca ? [] : [{ g: estrella(r * 0.66, x, y + alto * 1.0, z), color: caliz, de: 0 }, { g: palito(V(x, y + alto, z), V(0, 0.05, 0)), color: caliz, de: 0 }])]));
  const arandano: Fruto[] = [], grosella: Fruto[] = [];
  [[0, 0, 0], [0.062, -0.012, 0.02], [-0.045, -0.006, 0.045], [-0.05, -0.02, -0.035], [0.022, -0.02, -0.06], [0.03, -0.03, 0.07], [-0.092, -0.03, 0.006]].forEach(([x, y, z], i) => arandano.push({ g: bola(0.035, 0.031, 0, x, y, z, detalle), color: i === 5 ? '#8d4f6e' : i === 6 ? '#9dae6c' : ['#33457e', '#3b4f8c', '#2c3c70'][i % 3], de: 2 }));
  for (let i = 0; i < 11; i++) { const t = i / 10, g = i * 2.4, r = 0.034 * (1 - t * 0.55); grosella.push({ g: bola(0.029 - t * 0.009, 0.028 - t * 0.009, 0, Math.cos(g) * r, 0.03 - t * 0.21, Math.sin(g) * r + t * 0.02, detalle), color: t > 0.88 ? '#c9b36a' : t > 0.72 ? '#d8583c' : '#c8141f', de: 3 }); } if (cerca) grosella.push({ g: palito(V(0, -0.18, 0.02), V(0, 0.07, 0)), color: '#8da04e', de: 0 });
  return (racimos[detalle] = [
    rubus(0.047, 0.052, 0.32, [[0, -0.05, 0.02, '#c22a45'], [0.085, -0.025, -0.02, '#d13a50'], [-0.07, -0.03, -0.045, '#dd6a62']], '#6d8a3e'),
    rubus(0.045, 0.054, 0.12, [[0, -0.03, 0.03, '#1f1322'], [0.082, -0.01, 0.005, '#2a1526'], [-0.078, -0.015, 0.015, '#8a1e2e'], [0.02, 0.012, -0.07, '#b2433a'], [-0.05, 0.02, -0.075, '#8c9a4c']], '#5d7a38'),
    fruto(arandano), fruto(grosella),
  ]);
}
/** El fruto: granitos con su brillo, capa clara o piel casi transparente. */
export function materialFrutos(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }); mat.customProgramCacheKey = () => 'frutos';
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tela; attribute vec3 enBola; varying float vTela; varying vec3 vBola;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTela = tela; vBola = enBola;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTela; varying vec3 vBola;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 b = normalize(vBola + vec3(1e-4)), empuja = vec3(0.0); float aspero = 0.8;
      if (vTela > 0.5 && vTela < 1.5) { // granitos en hileras corridas, apretados unos contra otros
        float fila = (asin(clamp(b.y, -1.0, 1.0))/3.14159 + 0.5)*6.0, f = floor(fila), en = max(3.0, floor(9.0*cos((f + 0.5)/6.0*3.14159 - 1.5708))), col = (atan(b.z, b.x)/6.28318 + 0.5)*en + mod(f, 2.0)*0.5; vec2 q = vec2(fract(col), fract(fila)) - 0.5; float d = length(q);
        diffuseColor.rgb *= mix(1.22, 0.42, smoothstep(0.22, 0.60, d)); empuja = vec3(q, 0.0)*1.5; aspero = 0.36;
      } else if (vTela > 1.5 && vTela < 2.5) { // capa clara y coronita arriba
        float corona = smoothstep(0.90, 0.97, b.y), aro = smoothstep(0.80, 0.86, b.y)*(1.0 - corona); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.6 + vec3(0.10,0.13,0.20), 0.55); diffuseColor.rgb *= 1.0 - 0.65*corona + 0.35*aro; aspero = 0.62;
      } else if (vTela > 2.5) { diffuseColor.rgb *= 0.92 + 0.35*smoothstep(0.2, -0.9, b.y); aspero = 0.16; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aspero;').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + empuja*0.6);');
  };
  return mat;
}
