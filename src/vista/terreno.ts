import * as THREE from 'three';
import { Azar } from '../sim/azar';
import { ZONA } from '../sim/mundo';
import { ESTELA } from './estela';
import { SENDEROS } from './huellas';
import { DECLARA_ROCE, ROCE } from './roce';
import { type Campo, PASO, POR_ZONA, PUNTOS } from './campo';
import type { Recursos } from './recursos';
import { RUIDO, U, ruidoEn } from './ambiente';
import { FUERZA_CURVAS as CURVAS, RELIEVE } from './cuestas';
import { OLAS } from './olas';
import { SOMBRA_EN_PUNTAS } from './sombras';

/** Las dos mitades de cada cuadradito de la grilla de una zona. La usan todas. */
const TRIANGULOS = (() => { const l: number[] = []; for (let j = 0; j < POR_ZONA; j++) for (let i = 0; i < POR_ZONA; i++) { const q = j * PUNTOS + i; l.push(q, q + PUNTOS, q + 1, q + 1, q + PUNTOS, q + PUNTOS + 1); } return new THREE.BufferAttribute(Uint16Array.from(l), 1); })();
/** El suelo, una malla por zona. Las mallas de las zonas que quedan lejos se vuelven a usar para las nuevas. */
export class Terreno {
  readonly grupo = new THREE.Group(); private libres: THREE.Mesh[] = []; private mat: THREE.Material;
  constructor(r: Recursos) { this.mat = materialSuelo(r); }
  /** "alturas" trae un punto más de cada lado, para que la luz no marque el borde entre dos zonas. */
  poner(zx: number, zy: number, g: Float32Array, alturas: Float32Array): THREE.Mesh {
    let malla = this.libres.pop();
    if (!malla) {
      const b = new THREE.BufferGeometry(), n = PUNTOS * PUNTOS; b.setIndex(TRIANGULOS); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); b.setAttribute('suelo', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.boundingSphere = new THREE.Sphere();
      malla = new THREE.Mesh(b, this.mat); malla.receiveShadow = true; malla.renderOrder = 0.5; this.grupo.add(malla); // después de las plantas: lo que ya taparon no se calcula
    }
    const b = malla.geometry, [pos, nor, suelo] = ['position', 'normal', 'suelo'].map((k) => b.getAttribute(k) as THREE.BufferAttribute), P = pos.array as Float32Array, M = nor.array as Float32Array, S = suelo.array as Float32Array, W = PUNTOS + 2; let bajo = 1e9, alto = -1e9;
    for (let j = 0, k = 0; j < PUNTOS; j++) for (let i = 0; i < PUNTOS; i++, k += 3) {
      const q = (k / 3) * 4, c = (j + 1) * W + i + 1, h = g[q], nx = alturas[c - 1] - alturas[c + 1], nz = alturas[c - W] - alturas[c + W], l = 1 / Math.hypot(nx, 2 * PASO, nz);
      P[k] = zx * ZONA + i * PASO; P[k + 1] = h; P[k + 2] = zy * ZONA + j * PASO; M[k] = nx * l; M[k + 1] = 2 * PASO * l; M[k + 2] = nz * l; S[k] = g[q + 1]; S[k + 1] = g[q + 2]; S[k + 2] = g[q + 3]; bajo = Math.min(bajo, h); alto = Math.max(alto, h);
    }
    pos.needsUpdate = nor.needsUpdate = suelo.needsUpdate = true; b.boundingSphere!.center.set((zx + 0.5) * ZONA, (bajo + alto) / 2, (zy + 0.5) * ZONA); b.boundingSphere!.radius = Math.hypot(ZONA * 0.7072, (alto - bajo) / 2); malla.visible = true; return malla;
  }
  soltar(malla: THREE.Mesh) { malla.visible = false; this.libres.push(malla); }
}

function materialSuelo(r: Recursos): THREE.Material {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, normalMap: r.tex.suelo_n, normalScale: new THREE.Vector2(0.9, 0.9) });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { tPasto: { value: r.tex.pasto }, tBosque: { value: r.tex.bosque }, tGuijarros: { value: r.tex.guijarros }, tGuijarrosN: { value: r.tex.guijarros_n }, tRoca: { value: r.tex.roca }, tOndas: { value: r.tex.ondas_n } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 suelo; varying vec3 vSuelo; varying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuelo = suelo; vMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSuelo; varying vec3 vMundo;
      uniform sampler2D tPasto, tBosque, tGuijarros, tGuijarrosN, tRoca; uniform vec4 uCampoCaja; uniform float uPunto; uniform vec3 uPasto, uPastoSeco; uniform float uSeco, uNieve, uHojarasca, uReal; 
      uniform sampler2D uPies; uniform vec4 uPiesCaja; uniform float uRio, uTiempo, uZoom; uniform vec3 uOjo, uDirSol; uniform vec4 uCorte; uniform vec2 uClaroBosque;
      float gTerron = 0.5, gBarro, gMoja, gGuijarro, gNieve, gHondo, gVista, gSol; vec2 gP; ${RUIDO} ${RELIEVE} ${OLAS} ${ESTELA} ${SENDEROS}`)
      .replace('#include <map_fragment>', `
      // Bajo el agua no se ve el punto que está justo detrás, sino el que alcanza la luz doblada por las olas.
      gP = vMundo.xz; gHondo = uRio*max(-vMundo.y, 0.0); gVista = gSol = 0.0;
      if (gHondo > 0.0) {
        vec2 sup = gP + uOjo.xz*(gHondo/uOjo.y); vec3 dobla = refract(-uOjo, normalDe((olas(sup, uTiempo) + rizos(sup, uTiempo)*0.55)*1.5 + estela(sup).xy*9.0), 0.75);
        gP = sup - dobla.xz*(gHondo/dobla.y); gVista = -gHondo/dobla.y; gSol = -gHondo/refract(-uDirSol, vec3(0.0, 1.0, 0.0), 0.75).y;
      }
      vec2 p = gP; float orilla = vSuelo.x, bosque = max(vSuelo.y, 0.0);
      float g = ruido2(p*0.09), n = ruido2(p*0.55+9.0), f = ruido2(p*2.3);
      vec3 tp = mix(texture2D(tPasto, p*0.36).rgb, texture2D(tPasto, p.yx*0.11+0.37).rgb, 0.42);
      float lp = dot(tp, vec3(0.3,0.55,0.15));
      vec3 tono = mix(uPasto, uPastoSeco, clamp(uSeco*0.55 + (g-0.5)*0.8 + (n-0.5)*0.35, 0.0, 1.0));
      vec3 pasto = mix(tp*0.9, tono*(0.62+lp*0.75), 0.95) * (0.93+0.04*step(0.40,n+(f-0.5)*0.2)+0.09*step(0.64,n+(f-0.5)*0.35));
      // Sin píxeles, un verde parejo con el grano fino del pasto: las manchas grandes se veían como una alfombra sucia. Queda apenas más oscuro que las hojas, que asoman por encima.
      if (uReal > 0.5) { float grano = dot(texture2D(tPasto, p*1.05).rgb, vec3(0.3,0.55,0.15))/0.235; pasto = tono*0.60*(0.30 + 0.70*clamp(grano, 0.25, 2.0))*(0.95 + 0.10*n); }
      vec3 tb = mix(texture2D(tBosque, p*0.24).rgb, texture2D(tBosque, p.yx*0.083+0.2).rgb, 0.4);
      float lb = dot(tb, vec3(0.3,0.55,0.15));
      vec3 piso = mix(mix(vec3(lb), tb, 0.55)*vec3(0.86,0.82,0.7), tb*vec3(1.25,0.85,0.5), uHojarasca*0.55);
      piso = mix(piso, tono*(0.25+lb*2.6), 0.32*(1.0-uHojarasca*0.6));
      float mb = smoothstep(0.25, 0.8, bosque*1.05 + (n-0.5)*0.75 + (f-0.5)*0.25);
      vec3 col = mix(pasto, piso, mb*0.85);
      // Claros de tierra gastada, para que la pradera no sea un tapiz parejo.
      float tierra = smoothstep(0.60, 0.80, ruido2(p*0.17+50.0)*0.72 + n*0.26 + (f-0.5)*0.18) * (1.0-mb);
      col = mix(col, piso*vec3(1.05,0.95,0.8), tierra*0.5);
      // El sendero: cada cuadradito del tamaño de un pie va pasando de pasto a tierra según cuántas veces se pisó.
      vec2 pisado = cuadrito(p); col = mix(col, piso*vec3(1.12,0.98,0.80)*(0.86 + 0.28*f), pisado.x*0.82);
      // En lo empinado asoma la tierra, y después la roca, en vetas que siguen la ladera.
      vec4 kc = cuesta(p); float seco0 = smoothstep(0.4, 2.2, orilla), pend = length(kc.xy)*seco0; vec2 pela = pelada(pend, n, f); vec3 tr = mix(texture2D(tRoca, p*0.30).rgb, texture2D(tRoca, vec2(p.x + p.y, vMundo.y*2.2)*0.24).rgb, 0.5);
      col = mix(col, piso*vec3(1.10,0.94,0.76), pela.x*0.55); tr = mix(tr, vec3(0.165,0.152,0.135), 0.42)*1.1; col = mix(col, tr*vec3(1.02,0.99,0.93)*(0.72 + 0.4*f), pela.y*0.92); // sin negros: si no, al atardecer queda un agujero
      vec3 tg = texture2D(tGuijarros, p*0.42).rgb;
      vec3 barro = piso*vec3(0.95,0.84,0.7);
      gGuijarro = smoothstep(2.1, 0.7, orilla + (n-0.5)*2.6 + (f-0.5)*0.8);
      // Los manchones de barro son los del mundo (mundo.ts, "barro"): donde se ven, ensucian. El borde se deshace en el pasto, y en lo más hundido queda agua.
      gBarro = smoothstep(0.22, 0.50, -vSuelo.y + (n-0.5)*0.30 + (f-0.5)*0.34); gGuijarro *= 1.0 - gBarro;
      gMoja = gBarro*smoothstep(0.55, 0.95, -vSuelo.y + (f-0.5)*0.9 + (n-0.5)*0.4);
      col = mix(col, barro, 0.75*smoothstep(3.6, 1.2, orilla + (n-0.5)*3.0));
      col = mix(col, tg*0.92, gGuijarro);
      if (gBarro > 0.0) {
        // Terrones y huellas viejas: lo alto más seco y claro, lo hundido mojado y oscuro.
        float t1 = ruido2(p*3.7+31.0), t2 = ruido2(p*8.3+7.0), alto = t1*0.6 + t2*0.4; gTerron = alto; gMoja *= smoothstep(0.62, 0.40, alto);
        vec3 lodo = mix(vec3(0.082, 0.045, 0.022), vec3(0.165, 0.098, 0.052), smoothstep(0.36, 0.66, alto))*(0.70 + 1.3*lb);
        col = mix(col, lodo*mix(1.0, 0.60, gMoja), gBarro*0.96);
      }
      col *= mix(1.0, 0.5, smoothstep(0.75, 0.05, orilla)); // piedra mojada
      float junto = 0.0;
      if (uRio > 0.5) {
        // Al pie de los árboles: hojas caídas, tierra removida entre las raíces, algo de musgo y sombra de contacto.
        vec3 pie = texture2D(uPies, (p - uPiesCaja.xy)/uPiesCaja.zw).rgb*smoothstep(0.6, 1.6, orilla); vec3 hf = texture2D(tBosque, p*0.62 + 0.3).rgb; float lh = dot(hf, vec3(0.3,0.55,0.15)), fino = ruido2(p*7.0);
        float hojas = smoothstep(0.26, 0.60, pie.r + (f-0.5)*0.35 + (fino-0.5)*0.25), removida = smoothstep(0.25, 0.70, pie.g + (fino-0.5)*0.35), musgo = smoothstep(0.50, 0.75, n*0.55 + fino*0.40 + pie.r*0.25)*smoothstep(0.10, 0.45, pie.r)*(1.0 - uSeco*0.5);
        vec3 seca = mix(vec3(lh), hf, 0.7)*mix(vec3(0.80,0.68,0.50), vec3(1.25,0.80,0.45), uHojarasca);
        col = mix(col, seca, hojas*0.72); col = mix(col, vec3(0.110,0.066,0.036)*(0.45 + lb*3.6 + fino*0.3), removida*0.78); col = mix(col, vec3(0.085,0.125,0.028)*(0.6 + lp*2.2), musgo*0.50); junto = pie.b;
      }
      gNieve = uNieve * smoothstep(0.5, 1.5, orilla + (n-0.5)*0.8) * smoothstep(0.08, 0.42, 0.62 - mb*0.2 + (n-0.5)*0.75 + (f-0.5)*0.35);
      col = mix(col, vec3(0.80,0.84,0.90)*(0.93+0.1*f), gNieve*0.95);
      col *= mix(vec3(1.0), relieve(vMundo.y, kc, uOjo, uDirSol), seco0*(1.0 - 0.45*gNieve)); col *= 1.0 - (1.0 - 0.4*gNieve)*curvas(p, vMundo.y, pend, uPunto)*${CURVAS};
      // Donde se borraron las copas para ver al personaje (despeje.ts), el suelo se aclara: la sombra queda, pero se distingue lo que hay.
      float abierto = uCorte.y*(1.0 - smoothstep(uCorte.z*0.6, uCorte.z, length(p - uClaroBosque)));
      diffuseColor.rgb = col * (1.0 + 0.9*abierto*(1.0 - vSuelo.z)) * mix(vec3(0.42,0.45,0.5), vec3(1.0), mix(vSuelo.z, 1.0, abierto*0.8)) * (1.0 - 0.50*junto*junto);`)
      .replace('#include <normal_fragment_maps>', `
      vec3 na = texture2D(normalMap, gP*0.33).xyz*2.0-1.0, nb = texture2D(tGuijarrosN, gP*0.42).xyz*2.0-1.0;
      vec3 nm = mix(na, nb*vec3(1.5,1.5,1.0), gGuijarro); nm.xy *= (1.0-gNieve*0.75)*(1.0-gMoja*0.8);
      if (gBarro > 0.0) { vec2 q = gP*3.7+31.0, k = gP*8.3+7.0; float a = 0.10; vec2 g1 = vec2(ruido2(q+vec2(a,0.0)) - ruido2(q-vec2(a,0.0)), ruido2(q+vec2(0.0,a)) - ruido2(q-vec2(0.0,a))), g2 = vec2(ruido2(k+vec2(a,0.0)) - ruido2(k-vec2(a,0.0)), ruido2(k+vec2(0.0,a)) - ruido2(k-vec2(0.0,a))); nm.xy += vec2(-1.0, 1.0)*(g1*1.5 + g2*1.1)*gBarro*(1.0-gMoja); }
      normal = normalize((viewMatrix*vec4(normalize(inverseTransformDirection(normal, viewMatrix) + vec3(nm.x, 0.0, -nm.y)*0.85), 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.35, smoothstep(0.7, 0.1, vSuelo.x)*step(gHondo, 0.0)); roughnessFactor = mix(roughnessFactor, mix(0.72, 0.22, gMoja), gBarro*(1.0 - gNieve));')
      // Absorción según lo que recorre la luz, desde el sol hasta el fondo y desde el fondo hasta el ojo. Las cáusticas van solo en la luz directa: en la sombra no hay.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (gHondo > 0.0) {
        vec3 rayo = refract(-uDirSol, vec3(0.0, 1.0, 0.0), 0.75); vec2 pc = gP - rayo.xz*gSol;
        float foco = smoothstep(0.02, 0.30, gHondo)*mix(1.0, 0.45, smoothstep(0.5, 1.4, gHondo))*smoothstep(80.0, 34.0, uZoom);
        float luz = caustica(pc*0.95 + olas(pc, uTiempo*0.8)*4.0, uTiempo*0.55 + 23.0);
        reflectedLight.directDiffuse *= exp(-ABSORBE*gSol)*(1.0 + (min(luz, 1.6)*4.6 - 0.40)*foco); reflectedLight.indirectDiffuse *= exp(-ABSORBE*gHondo);
        reflectedLight.directSpecular *= 0.0; reflectedLight.indirectSpecular *= 0.0;
        vec3 vuelve = exp(-ABSORBE*gVista); reflectedLight.directDiffuse *= vuelve; reflectedLight.indirectDiffuse *= vuelve;
      }`);
  };

  return mat;
}

/** Un pedazo de pasto ya puesto. "orden" dice qué número tenía cada mata en el molde: con menos pasto quedan las primeras. */
interface Parcela { malla: THREE.Mesh; orden: Uint16Array; hay: number; x: number; z: number; esfera: THREE.Sphere }
interface Capa { lado: number; paso: number; normal: number; porParcela: number; forma: THREE.BufferGeometry; mat: THREE.Material; molde: Float32Array[]; puestas: Map<string, Parcela>; libres: Parcela[]; sirve: (zoom: number) => boolean; /** Dónde se buscaron parcelas por última vez, y las que faltan. */ antes: string; faltan: [number, number][] }
/** Lo más que puede crecer el pasto en la mejor calidad. */
const MAS_PASTO = 1.7;
/** Cuántas parcelas por lado tiene el dibujo que se repite, y cuántos metros antes de verse se arma cada una. */
const N = 7, ANTES = 7;
/**
 * Pasto: matas fijas en el mundo, repartidas en parcelas que se arman de a una cerca de la vista. La tarjeta gráfica las apoya en el suelo y las mece.
 * Donde no crece nada (agua, sombra del bosque, claros de tierra) la mata ni se manda a dibujar: son más de la mitad.
 * "lista" dice si el suelo de un rectángulo ya está armado.
 */
export function crearPasto(c: Campo, lista: (e0: number, s0: number, e1: number, s1: number) => boolean) {
  const sube = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** La misma cuenta que decide en el sombreador si la mata crece, con un poco de margen. */
  const crece = (e: number, z: number, cual: number) => {
    const n = ruidoEn(e * 0.55 + 9, z * 0.55 + 9), hay = sube(1.3, 3.2, c.en(e, z, 1) + (n - 0.5) * 2) * (1 - 0.85 * sube(0.25, 0.75, c.en(e, z, 2))) * (1 - 0.75 * sube(0.6, 0.8, ruidoEn(e * 0.17 + 50, z * 0.17 + 50) * 0.72 + n * 0.26));
    const h = ruidoEn(e * 0.23 + 31, z * 0.23 + 31); return cual <= hay * (U.uReal.value ? 0.72 + 0.55 * h : 0.45 + h) + 0.02;
  };
  const grupo = new THREE.Group();
  const capa = (lado: number, cuantas: number, hojas: number, detalle: boolean, alto: number, semilla: number, sirve: (zoom: number) => boolean): Capa => {
    const az = new Azar(semilla), pos: number[] = [], dato: number[] = [], /** Hacia dónde se ensancha la hoja en cada punto: deja afinarla. */ ancho: number[] = [], idx: number[] = [];
    for (let h = 0; h < hojas; h++) {
      const a = (h / hojas) * 6.283 + az.entre(-0.5, 0.5), r = az.entre(0.02, detalle ? 0.17 : 0.3), x = Math.cos(a) * r, z = Math.sin(a) * r;
      const inc = az.entre(0.1, 0.42), largo = az.entre(0.6, 1), g = az.entre(0, 6.283), an = detalle ? 0.021 : 0.05, cx = Math.cos(g) * an, cz = Math.sin(g) * an, n = pos.length / 3;
      const punto = (t: number, l: number) => { pos.push(x + Math.cos(a) * inc * t * t * 0.55 + cx * l, t * largo, z + Math.sin(a) * inc * t * t * 0.55 + cz * l); dato.push(t); ancho.push(cx * l, 0, cz * l); };
      if (detalle) { punto(0, -1); punto(0, 1); punto(0.55, -0.75); punto(0.55, 0.75); punto(1, 0); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
      else { punto(0, -1); punto(0, 1); punto(1, 0); idx.push(n, n + 1, n + 2); }
    }
    const forma = new THREE.BufferGeometry();
    forma.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); forma.setAttribute('normal', new THREE.Float32BufferAttribute(ancho, 3)); forma.setAttribute('punta', new THREE.Float32BufferAttribute(dato, 1)); forma.setIndex(idx);
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'pasto' + detalle;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uLado: { value: lado }, uAlto: { value: alto } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 mata; attribute float punta; uniform sampler2D uCampo; uniform vec4 uCampoCaja; uniform vec2 uCentro; uniform float uLado, uAlto, uZoom, uTiempo, uNieve, uFlores, uSeco, uHojarasca, uReal;
        uniform float uPunto; uniform vec3 uPasto, uPastoSeco, uOjo, uDirSol; varying vec3 vCol; ${DECLARA_ROCE} ${ROCE} ${RUIDO} ${RELIEVE} ${SENDEROS} ${SOMBRA_EN_PUNTAS.declara} ${SOMBRA_EN_PUNTAS.mapa}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
        vec2 lugar = mata.xy;
        vec4 campo = texture2D(uCampo, (lugar - uCampoCaja.xy)/uCampoCaja.zw);
        float gr = ruido2(lugar*0.09), nn = ruido2(lugar*0.55+9.0), hierba = ruido2(lugar*0.23+31.0);
        float hay = smoothstep(1.3, 3.2, campo.g + (nn-0.5)*2.0) * (1.0 - 0.85*smoothstep(0.25, 0.75, max(campo.b, 0.0))) * (1.0 - smoothstep(0.12, 0.42, -campo.b + (nn-0.5)*0.3)) * (1.0 - 0.75*smoothstep(0.60, 0.80, ruido2(lugar*0.17+50.0)*0.72 + nn*0.26));
        vec4 kc = cuesta(lugar); float pend = length(kc.xy); vec2 pela = pelada(pend, nn, 0.5); hay *= 1.0 - 0.55*pela.x - 0.42*pela.y;
        float medio = length(lugar - uCentro)/(uLado*0.5);
        float tam = step(mata.w, hay*mix(0.45+hierba, 0.72+0.55*hierba, uReal)) * smoothstep(1.0, 0.8, medio) * (0.55 + 0.75*hierba*hierba + 0.35*fract(mata.w*7.3));
        ${detalle ? 'tam *= smoothstep(41.0, 28.0, uZoom);' : 'tam *= 0.85 + uZoom*0.007;'}
        tam *= 1.0 - 0.45*uNieve; vec2 pisado = sendero(lugar); tam *= 1.0 - 0.94*smoothstep(0.10, 0.45, pisado.x + (fract(mata.w*17.3)-0.5)*0.2*step(0.01, pisado.x)); float aplasta = pisado.y*(0.55 + 0.45*fract(mata.w*23.1));
        // Sin píxeles, las hojas son más finas y se acortan hacia el borde de cada mancha, y las gruesas de fondo se achican al acercarse: si no, parecen púas.
        float borde = smoothstep(0.0, 0.30, hay*(0.72+0.55*hierba) - mata.w); tam *= mix(1.0, 0.55 + 0.45*borde, uReal);
        ${detalle ? '' : 'tam *= mix(1.0, smoothstep(12.0, 44.0, uZoom)*0.45 + 0.55, uReal);'}
        float c = cos(mata.z), s = sin(mata.z); vec3 hoja = position + normal*(uReal*${detalle ? 'mix(-0.35, 0.30, smoothstep(12.0, 34.0, uZoom))' : 'mix(-0.50, -0.05, smoothstep(24.0, 50.0, uZoom))'});
        vec3 transformed = vec3(hoja.x*c - hoja.z*s, hoja.y*uAlto*tam, hoja.x*s + hoja.z*c);
        transformed.xz *= min(1.0, tam*1.6); transformed.y *= 1.0 - 0.72*aplasta; transformed.xz += vec2(cos(mata.z*3.0), sin(mata.z*3.0))*0.11*aplasta*punta*tam;
        vec3 quieta = transformed + vec3(lugar.x, campo.r - 0.02, lugar.y); // sin el viento: si no, la sombra titila al mecerse
        float v = sin(uTiempo*1.7 + lugar.x*0.45 + lugar.y*0.3) + 0.5*sin(uTiempo*3.1 + lugar.x*1.7);
        transformed.xz += vec2(0.06, 0.035)*v*punta*punta*tam;
        transformed += vec3(lugar.x, campo.r - 0.02, lugar.y);
        if (distance(lugar, uCuerpo.xy) < 1.4) transformed += roce(lugar, punta*min(tam, 1.0)*0.55);
        vec3 tono = mix(uPasto, uPastoSeco, clamp(uSeco*0.55 + (gr-0.5)*0.9 + (nn-0.5)*0.55 + (fract(mata.w*13.7)-0.5)*0.35, 0.0, 1.0));
        vCol = tono * mix(mix(0.34, 0.98, punta) * (0.84+0.3*nn), mix(0.66, 1.26, punta) * (0.88+0.10*nn+0.16*fract(mata.w*29.3)), uReal);
        float flor = step(0.972, fract(mata.w*91.7)) * step(0.45, hierba) * uFlores;
        vCol = mix(vCol, fract(mata.w*37.0) < 0.5 ? vec3(0.9,0.86,0.72) : (fract(mata.w*37.0) < 0.8 ? vec3(0.85,0.62,0.08) : vec3(0.42,0.25,0.55)), flor*step(0.9, punta)*mix(0.9, 0.5, uReal));
        vCol = mix(vCol, vec3(0.8,0.84,0.9), uNieve*smoothstep(0.35, 1.0, punta)*0.55);
        vCol *= mix(0.5, 1.0, campo.a)*relieve(campo.r, kc, uOjo, uDirSol)*(1.0 - 0.7*${CURVAS}*curvas(lugar, campo.r, pend, uPunto));`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(transformed, 1.0); gl_Position = projectionMatrix*mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);')
        .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>\n${SOMBRA_EN_PUNTAS.busca('quieta', 'fract(mata.w*51.3)', 'tam > 0.02')}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCol; ${SOMBRA_EN_PUNTAS.declara}`).replace('#include <lights_fragment_begin>', SOMBRA_EN_PUNTAS.usa()).replace('#include <map_fragment>', 'diffuseColor.rgb = vCol;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    // Un cuadrado de pasto que se repite por todo el mundo, partido en parcelas para dibujar solo las que caen en la pantalla.
    const paso = lado / N, normal = Math.round(cuantas / (N * N)), porParcela = Math.ceil(normal * MAS_PASTO);
    const molde = Array.from({ length: N * N }, (_, q) => { const x0 = (q % N) * paso, z0 = Math.floor(q / N) * paso, d = new Float32Array(porParcela * 4); for (let i = 0; i < porParcela; i++) d.set([x0 + az.sig() * paso, z0 + az.sig() * paso, az.sig() * 6.283, az.sig()], i * 4); return d; });
    return { lado, paso, normal, porParcela, forma, mat, molde, puestas: new Map(), libres: [], sirve, antes: '', faltan: [] };
  };
  const capas = [capa(48, 17000, 6, true, 0.29, 11, (zoom) => zoom < 40), capa(118, 26000, 6, false, 0.32, 12, () => true)];
  let cuanto = 1; const frustum = new THREE.Frustum();
  const contar = (l: Capa, p: Parcela) => { const tope = Math.round(l.normal * Math.min(MAS_PASTO, cuanto)); let n = 0; while (n < p.hay && p.orden[n] < tope) n++; (p.malla.geometry as THREE.InstancedBufferGeometry).instanceCount = n; };
  const nueva = (l: Capa): Parcela => {
    const b = new THREE.InstancedBufferGeometry(); b.index = l.forma.index; for (const k of ['position', 'normal', 'punta']) b.setAttribute(k, l.forma.getAttribute(k));
    const mata = new THREE.InstancedBufferAttribute(new Float32Array(l.porParcela * 4), 4); mata.setUsage(THREE.DynamicDrawUsage); b.setAttribute('mata', mata);
    const malla = new THREE.Mesh(b, l.mat); malla.frustumCulled = false; malla.receiveShadow = true; malla.visible = false; grupo.add(malla); return { malla, orden: new Uint16Array(l.porParcela), hay: 0, x: 0, z: 0, esfera: new THREE.Sphere() };
  };
  const armar = (l: Capa, px: number, pz: number) => {
    const p = l.libres.pop() ?? nueva(l), mx = ((px % N) + N) % N, mz = ((pz % N) + N) % N, d = l.molde[mz * N + mx], cx = (px - mx) * l.paso, cz = (pz - mz) * l.paso, a = p.malla.geometry.getAttribute('mata') as THREE.InstancedBufferAttribute, q = a.array as Float32Array; let n = 0;
    for (let i = 0; i < l.porParcela; i++) { const x = d[i * 4] + cx, z = d[i * 4 + 1] + cz; if (!crece(x, z, d[i * 4 + 3])) continue; q[n * 4] = x; q[n * 4 + 1] = z; q[n * 4 + 2] = d[i * 4 + 2]; q[n * 4 + 3] = d[i * 4 + 3]; p.orden[n++] = i; }
    p.hay = n; p.x = (px + 0.5) * l.paso; p.z = (pz + 0.5) * l.paso; p.esfera.center.set(p.x, c.en(p.x, p.z, 0), p.z); p.esfera.radius = l.paso * 0.71 + 1.8; if (n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } contar(l, p); l.puestas.set(`${px},${pz}`, p);
  };
  /** Arma una parcela de las que hacen falta, la más cercana primero. Devuelve si armó alguna. */
  const trabajar = (zoom: number): boolean => {
    const o = U.uCentro.value;
    for (const l of capas) {
      if (!l.sirve(zoom * 0.9)) continue; const { paso } = l, R = l.lado * 0.5 + paso * 0.71, clave = `${Math.floor((o.x / paso) * 2)},${Math.floor((o.y / paso) * 2)}`;
      if (clave !== l.antes) {
        l.antes = clave; l.faltan = []; for (const [k, p] of l.puestas) if (Math.hypot(p.x - o.x, p.z - o.y) > R + ANTES * 2) { p.malla.visible = false; l.puestas.delete(k); l.libres.push(p); }
        const T = R + ANTES; for (let pz = Math.floor((o.y - T) / paso); pz <= (o.y + T) / paso; pz++) for (let px = Math.floor((o.x - T) / paso); px <= (o.x + T) / paso; px++) if (Math.hypot((px + 0.5) * paso - o.x, (pz + 0.5) * paso - o.y) < T && !l.puestas.has(`${px},${pz}`)) l.faltan.push([px, pz]);
        const lejos = ([x, z]: [number, number]) => Math.hypot((x + 0.5) * paso - o.x, (z + 0.5) * paso - o.y); l.faltan.sort((a, b) => lejos(b) - lejos(a));
      }
      for (let i = l.faltan.length - 1; i >= 0; i--) { const [px, pz] = l.faltan[i]; if (!lista(px * paso - PASO, pz * paso - PASO, (px + 1) * paso + PASO, (pz + 1) * paso + PASO)) continue; l.faltan.splice(i, 1); armar(l, px, pz); return true; }
    }
    return false;
  };
  const elegir = (cam: THREE.OrthographicCamera, zoom: number) => {
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const o = U.uCentro.value;
    for (const l of capas) { const sirve = l.sirve(zoom); for (const p of l.puestas.values()) p.malla.visible = sirve && p.hay > 0 && Math.hypot(p.x - o.x, p.z - o.y) < l.lado * 0.5 + p.esfera.radius && frustum.intersectsSphere(p.esfera); } // más allá de medio lado ya no crece: ver "medio"
  };
  /** Cuánto pasto se ve, comparado con el normal. */
  const cantidad = (k: number) => { cuanto = k; for (const l of capas) for (const p of l.puestas.values()) contar(l, p); };
  /** Empieza de cero, por ejemplo si la vista saltó a otro lugar. */
  const vaciar = () => { for (const l of capas) { for (const p of l.puestas.values()) { p.malla.visible = false; l.libres.push(p); } l.puestas.clear(); l.antes = ''; } };
  return { grupo, elegir, cantidad, trabajar, vaciar };
}
