import * as THREE from 'three';
import type { Aldea } from '../sim/aldea';
import type { Mapa, Piedra, Planta } from '../sim/mapa';
import fondo from '../recursos/hojas-fondo.json';
import type { Recursos } from './recursos';
import { HOJAS, RUIDO, U } from './ambiente';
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
      #if NUM_DIR_LIGHTS > 1
        reflectedLight.directDiffuse += diffuseColor.rgb * (directionalLights[0].color + directionalLights[1].color) * 0.09 * (1.0 + vPlanta.x);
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLugar; uniform float uMusgo, uNieve; ${RUIDO}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float ar = inverseTransformDirection(normal, viewMatrix).y, rr = ruido2(vLugar.xz*3.1 + vLugar.y*2.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.25)*1.9 + 0.012;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13,0.16,0.045)*(0.6+rr), uMusgo*smoothstep(0.45, 0.8, ar*0.7 + (rr-0.5)*0.8)*step(0.2, vLugar.y));
      diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.05, 0.22, vLugar.y)); // mojada al ras del agua
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.92), uNieve*smoothstep(0.35, 0.65, ar + (rr-0.5)*0.3)*0.95);`);
  };
  return mat;
}

/**
 * three.js dibuja la escena entera después de hacer las sombras. Acá esa segunda vuelta no sirve para nada:
 * apenas una malla dejó su sombra se la vacía, y así el trabajo se hace una sola vez.
 */
export const soloSombra = (x: THREE.InstancedMesh) => { x.onAfterShadow = () => { x.userData.eran = x.count; x.count = 0; }; };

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
const NIVELES = [30, 55];
export const detalleDeArboles = (l: number[]) => { NIVELES.splice(0, NIVELES.length, ...l); };
interface Grupo { /** En 0, la planta ya no está. */ vive: Uint8Array; lista: Planta[]; matriz: Float32Array; esfera: Float32Array; pierdeHojas: boolean; niveles: THREE.InstancedMesh[][]; sombra: THREE.InstancedMesh[]; reflejo: THREE.InstancedMesh[]; enOrilla: number[] }

/** Árboles y arbustos: en cada movimiento se eligen los que se ven y con cuánto detalle. */
export class Plantas {
  readonly visibles = new THREE.Group(); readonly sombras = new THREE.Group(); readonly reflejos = new THREE.Group();
  /** Solo durante la carga: dibuja una planta de cada tipo, se vea o no, para que el teléfono las tenga listas. */
  preparando = false;
  private grupos: Grupo[] = [];
  private donde = new Map<Planta, { g: Grupo; i: number }>(); private cayendo: { g: Grupo; i: number; t: number; eje: THREE.Vector3; base: THREE.Matrix4 }[] = [];
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private esf = new THREE.Sphere();
  constructor(private m: Mapa, r: Recursos) {
    const todas = new Map<string, Planta[]>();
    for (const p of [...m.arboles, ...m.arbustos, ...m.fondo]) { const k = p.especie + p.variante; todas.set(k, [...(todas.get(k) ?? []), p]); }
    const mats = new Map<string, [THREE.Material, THREE.Material, THREE.Material]>();
    // Al hacer sombras, three.js toma de este material el dibujo y el recorte de las hojas.
    const nada = new THREE.MeshBasicMaterial(), nadaHojas = new THREE.MeshBasicMaterial({ map: r.tex.hojas, alphaTest: 0.42, side: THREE.DoubleSide });
    for (const [k, lista] of todas) {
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
      const arb = e === 'arbusto', v = lugares(), s = lugares(), f = lugares(), deFondo = hojasDeFondo(r.geo[`${k}_hojas_lejos`], k), tronco = (nivel: string) => r.geo[`${k}_tronco${nivel}`];
      const grupo: Grupo = { vive: new Uint8Array(n).fill(1), lista, matriz, esfera, pierdeHojas: e !== 'pino',
        niveles: [
          [hacer(this.visibles, v, tronco(''), mt), hacer(this.visibles, v, r.geo[`${k}_hojas`], mh)],
          [hacer(this.visibles, v, tronco('_lejos'), mt), hacer(this.visibles, v, r.geo[`${k}_hojas_lejos`], mh)],
          [...(arb ? [] : [hacer(this.visibles, v, tronco('_sombra'), mt)]), hacer(this.visibles, v, deFondo, mh)],
        ],
        sombra: [...(arb ? [] : [hacer(this.sombras, s, tronco('_sombra'), nada, nada)]), hacer(this.sombras, s, r.geo[`${k}_hojas_sombra`], nadaHojas, ms)],
        reflejo: arb ? [] : [hacer(this.reflejos, f, tronco('_sombra'), mt), hacer(this.reflejos, f, deFondo, mh)],
        enOrilla: arb ? [] : lista.flatMap((p, i) => (m.orilla(p.este, p.sur) < 12 ? [i] : [])) };
      this.grupos.push(grupo); lista.forEach((p, i) => this.donde.set(p, { g: grupo, i }));
    }
  }
  /** Copia los lugares de los que entran en la caja. Devuelve cuántos son. */
  private juntar(g: Grupo, destino: THREE.InstancedBufferAttribute, indices: number[] | null, llega?: (x: number, z: number, radio: number) => boolean): number {
    const d = destino.array as Float32Array, e = g.esfera, total = indices?.length ?? g.lista.length; let n = 0;
    for (let j = 0; j < total; j++) {
      const i = indices ? indices[j] : j, k = i * 4; if (!g.vive[i]) continue; this.esf.center.set(e[k], e[k + 1], e[k + 2]); this.esf.radius = e[k + 3];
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
    const nivel = NIVELES.filter((x) => distancia >= x).length;
    for (const g of this.grupos) {
      const n = this.juntar(g, g.niveles[0][0].instanceMatrix, null);
      // Sin hojas se ven todas las ramas, así que de lejos hace falta el tronco con más detalle.
      const usa = this.pelado(g) ? [g.niveles[Math.min(nivel, 1)][0]] : g.niveles[nivel];
      for (const l of g.niveles) for (const x of l) { x.count = usa.includes(x) ? n : 0; x.visible = x.count > 0; }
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
  /** Dice si cambió algo: después hay que volver a elegir. */
  actualizar(a: Aldea): boolean {
    if (a.brotes === this.brotes) return false; this.brotes = a.brotes;
    const o = new THREE.Object3D(), b: THREE.Matrix4[] = [], j: THREE.Matrix4[] = []; this.lugares = [[this.bayas, b], [this.juncos, j]];
    for (const f of a.fuentes) {
      if (f.fuera) continue;
      if (f.tipo === 'arbusto') {
        const p = this.m.arbustos[f.indice], bola = this.r.geo[`${p.especie}${p.variante}_hojas`].boundingSphere!, y = this.m.altura(p.este, p.sur) - 0.06, R = bola.radius * p.escala;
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
  elegir(cam: THREE.OrthographicCamera) {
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
