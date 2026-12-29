import * as THREE from 'three';
import datos from '../datos/juego.json';
import { borradas, CUADRITO, leerBloque, POR_LADO, type Senderos } from '../sim/senderos';
import { TICKS_HORA } from '../sim/reloj';
import { U } from './ambiente';

/** Un pie que acaba de apoyarse. "lado": -1 el derecho, 1 el izquierdo. */
export interface Pisada {
  x: number; z: number; /** Altura de la planta, y hacia dónde mira el suelo ahí. */ y: number; normal: THREE.Vector3; rumbo: number; lado: number; /** Largo del pie, en metros. */ largo: number;
  /** 1 caminando, más al caer de un salto. */ fuerza: number; /** Cuánto corre, de 0 a 1: carga más la punta. */ corre: number; /** Cuánto resbaló al frenar o al empujar, de 0 a 1. */ arrastra: number; /** Pisa piedra o madera: no se hunde. */ duro: boolean;
}
/** Qué hay en el suelo ahí. */
export interface QueSuelo { /** De 0 a 1. */ barro: number; /** Metros hasta la orilla. */ orilla: number; bosque: number }
const H = datos.huellas, MAXIMO = H.maximo, TIPO = { tierra: 0, barro: 1, nieve: 2, mancha: 3 };

/**
 * Las pisadas que quedan marcadas. Cada una se pone en el momento y el lugar exactos en que el pie se apoya, con la inclinación del suelo, y se hunde según lo que hay debajo y el peso.
 * Son un tope fijo de marcas que se dibujan todas juntas; cuando se acaban, la más vieja deja su lugar. Cada marca es un relieve de mentira: el sol le hace un borde claro y otro oscuro.
 * No son de nadie en particular: sirven para cualquiera que camine. Son adorno: no pasan por la simulación.
 */
export class Huellas {
  readonly malla: THREE.InstancedMesh; private como = new THREE.InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4); private mas = new THREE.InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4); private sigue = 0; private hay = 0; private reloj = { value: 0 };
  /** Lo que trae pegado cada pie, de 0 a 1, y dónde marcó por última vez. */ private pies = [{ agua: 0, barro: 0, x: 1e9, z: 0 }, { agua: 0, barro: 0, x: 1e9, z: 0 }];
  constructor() {
    // Una hoja del tamaño del pie con lugar para el borde y para el arrastre, que queda atrás.
    const g = new THREE.PlaneGeometry(3, 3.6).rotateX(-Math.PI / 2).translate(0, 0, -0.35); g.setAttribute('como', this.como); g.setAttribute('mas', this.mas);
    // "como": cuándo se marcó, cuánto dura, qué tan honda y sobre qué. "mas": lo mojado, el arrastre, cuánto corría y el relieve del borde.
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, depthWrite: false, uniforms: { uAhora: this.reloj, uReal: U.uReal, uSol: U.uSol, uDirSol: U.uDirSol, uCielo: U.uCielo, uNieve: U.uNieve, uOjo: U.uOjo },
      vertexShader: /* glsl */ `attribute vec4 como, mas; uniform float uAhora, uNieve; uniform vec3 uOjo; varying vec2 vP, vLugar; varying vec4 vComo, vMas; varying vec3 vX, vZ, vN;
        void main(){
          vP = position.xz; float edad = uAhora - como.x; vMas = mas; vComo = vec4(como.z*(como.w > 1.5 && como.w < 2.5 ? smoothstep(0.25, 0.6, uNieve) : 1.0), clamp(edad/como.y, 0.0, 1.0), edad, como.w);
          vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.0); vLugar = w.xz; vX = normalize(instanceMatrix[0].xyz); vZ = normalize(instanceMatrix[2].xyz); vN = normalize(instanceMatrix[1].xyz); gl_Position = projectionMatrix*viewMatrix*vec4(w.xyz + uOjo*0.12, 1.0); // un poco hacia el ojo: no cambia dónde se ve, y el suelo no la tapa
        }`,
      fragmentShader: /* glsl */ `uniform float uReal; uniform vec3 uSol, uDirSol, uCielo; varying vec2 vP, vLugar; varying vec4 vComo, vMas; varying vec3 vX, vZ, vN;
        float ovalo(vec2 p, vec2 c, vec2 r){ return length((p - c)/r); }
        /** La forma de un pie descalzo: z hacia los dedos; x, hacia el dedo gordo. Vale 1 en el borde y menos adentro. */
        float forma(vec2 p){
          float talon = ovalo(p, vec2(0.0, -0.70), vec2(0.52, 0.31)) + 0.45*vMas.z, planta = ovalo(p, vec2(0.10, 0.32), vec2(0.86, 0.32)), arco = ovalo(p, vec2(-0.30, -0.18), vec2(0.36, 0.58)) + 0.25*vMas.z, d = min(min(talon, planta), arco);
          d = min(d, ovalo(p, vec2(0.56, 0.80), vec2(0.27, 0.17))); for (int i = 0; i < 4; i++) { float k = float(i); d = min(d, ovalo(p, vec2(0.18 - 0.26*k, 0.85 - 0.045*k*k), vec2(0.14, 0.10))); }
          if (vMas.y > 0.05) d = min(d, ovalo(p, vec2(0.05, -0.55 - 0.55*vMas.y), vec2(0.58, 0.35 + 0.75*vMas.y)) + 0.30); // el rastro del resbalón
          return d;
        }
        float azar(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); vec4 a = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7))))*437.585); return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y); }
        /** Altura del suelo ahí: el pie lo hunde y lo corre hacia el borde. Con el tiempo se desmorona. */
        float alto(vec2 p, float rompe){ float d = forma(p) + rompe, b = 0.10 + 0.34*vComo.y, q = (d - 1.22 - b*0.4)/(0.16 + 0.12*vComo.y); return -(1.0 - smoothstep(1.0 - b, 1.0 + b, d)) + vMas.w*0.42*exp(-q*q); }
        void main(){
          if (vComo.x < 0.01 || vComo.y >= 1.0) discard; float tipo = vComo.w, rompe = (azar(vLugar*46.0) - 0.5)*(tipo < 0.5 ? 0.55 : 0.12 + 0.75*vComo.y);
          float pone = smoothstep(-0.9, 0.5, vComo.z*14.0 - vP.y - 0.6), queda = vComo.x*(1.0 - smoothstep(0.35, 1.0, vComo.y))*pone; // primero marca el talón y enseguida la punta
          float h = alto(vP, rompe), adentro = clamp(-h, 0.0, 1.0), oscuro = 0.0, moja = vMas.x*(1.0 - smoothstep(60.0, 260.0, vComo.z)); vec3 tinta = vec3(0.012, 0.007, 0.003), suma = vec3(0.0);
          if (tipo > 2.5) { oscuro = step(0.3, adentro)*mix(0.8 + 0.4*azar(vLugar*90.0), 1.0, moja)*queda; tinta = mix(vec3(0.055, 0.030, 0.015), vec3(0.01, 0.012, 0.014), moja); }
          else {
            if (tipo > 1.5) tinta = vec3(0.085, 0.13, 0.23); oscuro = adentro*queda*(0.72 + 0.28*moja);
            if (uReal > 0.5) {
              const float e = 0.05; vec2 g = vec2(alto(vP + vec2(e, 0.0), rompe) - h, alto(vP + vec2(0.0, e), rompe) - h)/e; vec3 n = normalize(vN - (vX*g.x*2.2 + vZ*g.y)*queda*0.9);
              float luz = dot(n, uDirSol) - dot(vN, uDirSol); oscuro = clamp(oscuro + max(0.0, -luz)*queda*0.9, 0.0, 0.9); vec3 suelo = tipo > 1.5 ? vec3(0.75, 0.80, 0.86) : tipo > 0.5 ? vec3(0.20, 0.125, 0.07) : vec3(0.32, 0.23, 0.14); suma = suelo*uSol*max(0.0, luz)*queda*(tipo > 0.5 ? 0.7 : 0.4)*(1.0 - 0.75*adentro);
              // En el barro empapado queda agua en el fondo, que refleja el cielo.
              float charco = tipo > 0.5 && tipo < 1.5 ? smoothstep(0.55, 0.9, moja)*smoothstep(0.75, 0.98, adentro) : 0.0; suma = mix(suma, uCielo*(0.05 + 0.13*dot(uSol, vec3(0.33))), charco*0.7);
            }
          }
          if (uReal < 0.5) oscuro = step(0.5, adentro)*queda*0.9; if (oscuro < 0.01 && dot(suma, vec3(1.0)) < 0.005) discard; gl_FragColor = vec4(tinta*oscuro*(tipo > 1.5 ? dot(uSol, vec3(0.33)) + 0.25 : 1.0) + suma, oscuro);
        }` });
    // Se dibujan después del suelo y antes que el personaje: así nunca le pisan los pies.
    this.malla = new THREE.InstancedMesh(g, m, MAXIMO); this.malla.frustumCulled = false; this.malla.count = 1; this.malla.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); this.malla.renderOrder = 0.6;
  }
  /** "nieve": cuánta hay, de 0 a 1. "peso": el del cuerpo con lo que carga; 1 es lo normal. */
  marcar(p: Pisada, s: QueSuelo, nieve: number, peso: number) {
    const pie = this.pies[p.lado > 0 ? 1 : 0], S = THREE.MathUtils.smoothstep; if (Math.hypot(p.x - pie.x, p.z - pie.z) < 0.07 && p.fuerza <= 1) return; pie.x = p.x; pie.z = p.z;
    if (!p.duro && s.orilla < 0.05) { pie.agua = 1; pie.barro = 0; return; } // el agua lava los pies
    const nevado = !p.duro && nieve > 0.45 && s.orilla > 0.9, barro = p.duro ? 0 : S(s.barro, 0.18, 0.45), piedritas = !p.duro && barro < 0.15 && s.orilla < 1.7, tierra = Math.max(S(s.bosque, 0.45, 0.85) * 0.8, 1 - S(s.orilla, 2.2, 3.6));
    let que: { segundos: number; fuerza: number; borde: number } = H.tierra, tipo = TIPO.tierra, k = tierra * (0.75 + 0.5 * p.corre + 0.6 * p.arrastra), moja = 0;
    if (nevado) { que = H.nieve; tipo = TIPO.nieve; k = nieve; } else if (barro > 0.15) { que = H.barro; tipo = TIPO.barro; k = 0.45 + 0.55 * barro; moja = S(s.barro, 0.35, 0.9); }
    else if (p.duro || piedritas) { que = H.mancha; tipo = TIPO.mancha; k = Math.max(pie.agua * 0.8, pie.barro); moja = pie.barro > 0.15 ? 0 : 1; } else moja = pie.agua * 0.6;
    if (barro > 0.15) { pie.barro = Math.max(pie.barro, 0.5 + 0.5 * barro); pie.agua = Math.max(pie.agua, moja * 0.5); } else { const l = p.duro || piedritas ? H.limpia : H.limpia + 0.1; pie.agua *= l; pie.barro *= l; } if (k < 0.1) return;
    const i = this.sigue; this.sigue = (i + 1) % MAXIMO; this.hay = Math.min(MAXIMO, this.hay + 1); const hondo = tipo === TIPO.mancha ? 1 : peso * Math.min(1.5, p.fuerza), medio = p.largo / 2, corre = p.duro ? 0.03 : 0.022;
    // La marca va por el medio del pie, que queda adelante del tobillo.
    P.set(p.x, p.y, p.z).addScaledVector(p.normal, corre).add(N.set(Math.sin(p.rumbo), 0, Math.cos(p.rumbo)).projectOnPlane(p.normal).multiplyScalar(p.largo * 0.18));
    M.compose(P, Q.setFromUnitVectors(ARRIBA, p.normal).multiply(Q2.setFromAxisAngle(ARRIBA, p.rumbo)), E.set(-p.lado * medio * 0.5 * (0.96 + 0.04 * hondo) * (nevado ? 1.12 : 1), 1, medio)); this.malla.setMatrixAt(i, M);
    this.como.setXYZW(i, this.reloj.value, que.segundos, Math.min(0.92, que.fuerza * k * hondo), tipo); this.mas.setXYZW(i, moja, p.duro ? 0 : p.arrastra, p.corre, que.borde * Math.min(1.4, hondo)); this.malla.count = this.hay; this.malla.instanceMatrix.needsUpdate = this.como.needsUpdate = this.mas.needsUpdate = true;
  }
  actualizar(dt: number) { this.reloj.value += dt; }
}
const M = new THREE.Matrix4(), N = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ARRIBA = new THREE.Vector3(0, 1, 0);

/** Cuántos cuadraditos entran por lado en la textura de los senderos, y cuántos metros son. Da la vuelta, así que sirve en cualquier lugar del mundo. */
const PUNTOS = 512, LADO = PUNTOS * CUADRITO, G = datos.senderos;
/** Lo que le hace falta a un sombreador para saber qué tan pisado está un punto: x, cuánto pasó de pasto a tierra; y, el pasto recién aplastado. */
export const SENDEROS = /* glsl */ `
  uniform sampler2D uSendero; uniform vec4 uSenderoCaja;
  vec2 sendero(vec2 p){ vec2 l = abs(p - uSenderoCaja.xy); return max(l.x, l.y) > ${(LADO * 0.49).toFixed(1)} ? vec2(0.0) : texture2D(uSendero, p/${LADO.toFixed(1)}).xy*uSenderoCaja.z; }
  /** Por cuadraditos enteros, del tamaño de un pie. */
  vec2 cuadrito(vec2 p){ return sendero((floor(p/${CUADRITO}) + 0.5)*${CUADRITO}); }`;
/** Pasa los senderos de la partida a una textura alrededor de donde se mira. Se rehace solo cuando hay una pisada nueva. */
export class SenderosVista {
  private d = new Uint8Array(PUNTOS * PUNTOS * 2); private t = new THREE.DataTexture(this.d, PUNTOS, PUNTOS, THREE.RGFormat); private fresco = new Map<string, [number, number, number]>(); private antes = ''; private espera = 0;
  constructor() { this.t.wrapS = this.t.wrapT = THREE.RepeatWrapping; this.t.minFilter = this.t.magFilter = THREE.LinearFilter; this.t.unpackAlignment = 2; this.t.needsUpdate = true; U.uSendero.value = this.t; }
  /** El pasto que se acaba de pisar queda aplastado un rato, y se endereza solo. */
  aplastar(p: Pisada, carga: number) {
    const s = Math.sin(p.rumbo), c = Math.cos(p.rumbo); for (let a = -1; a <= 1; a++) for (let l = -1; l <= 1; l++) { const x = Math.floor((p.x + s * a * 0.12 + c * l * 0.1) / CUADRITO), y = Math.floor((p.z + c * a * 0.12 - s * l * 0.1) / CUADRITO), k = `${x},${y}`; this.fresco.set(k, [x, y, Math.min(1, (this.fresco.get(k)?.[2] ?? 0) + H.pasto.fuerza * (1 + H.carga * carga) * Math.min(1.5, p.fuerza))]); }
  }
  actualizar(dt: number, l: Senderos, tick: number, este: number, sur: number) {
    this.espera -= dt; if (this.espera > 0) return; const paso = 0.2 - this.espera, hora = Math.floor(tick / TICKS_HORA), u = l[l.length - 1], clave = `${Math.round(este / 8)},${Math.round(sur / 8)},${hora},${l.length},${u ? u.join() : ''}`; this.espera = 0.2;
    if (!this.fresco.size && clave === this.antes) return; this.antes = clave; for (const [k, v] of this.fresco) if ((v[2] -= paso / H.pasto.segundos) <= 0) this.fresco.delete(k);
    const { d } = this, medio = PUNTOS / 2, x0 = Math.round(este / CUADRITO), y0 = Math.round(sur / CUADRITO), en = (x: number, y: number) => (Math.abs(x - x0) < medio && Math.abs(y - y0) < medio ? ((((y % PUNTOS) + PUNTOS) % PUNTOS) * PUNTOS + (((x % PUNTOS) + PUNTOS) % PUNTOS)) * 2 : -1); d.fill(0);
    for (const [bx, by, h, t] of l) { if (Math.abs(bx + 0.5 - este) > LADO / 2 + 1 || Math.abs(by + 0.5 - sur) > LADO / 2 + 1) continue; const menos = borradas(h, hora); leerBloque(t).forEach((v, i) => { const q = (v - menos - G.desde + 1) / (G.hasta - G.desde + 1); if (q <= 0) return; const k = en(bx * POR_LADO + (i % POR_LADO), by * POR_LADO + Math.floor(i / POR_LADO)); if (k >= 0) d[k] = Math.min(1, q) * 255; }); }
    for (const [x, y, v] of this.fresco.values()) { const k = en(x, y); if (k >= 0) d[k + 1] = v * 255; } this.t.needsUpdate = true; U.uSenderoCaja.value.set(este, sur, 1, 0);
  }
}

interface Nube { x: number; y: number; z: number; vx: number; vz: number; edad: number; giro: number; r: number }
/** El polvo o la nieve que se levanta al caer de un salto. */
export class Polvo {
  readonly malla: THREE.InstancedMesh; private vivas: Nube[] = []; private mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position, 1.0); }', fragmentShader: 'uniform vec4 uColor; varying vec2 vP; void main(){ float q = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(uColor.rgb, uColor.a*q*q*(3.0 - 2.0*q)); }' });
    this.malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), this.mat, 16); this.malla.frustumCulled = false; this.malla.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); this.malla.count = 1; this.malla.renderOrder = 3;
  }
  /** "luz": cuánta hay, de 0 a 1, para que de noche no brille. */
  levantar(x: number, y: number, z: number, ve: number, vs: number, cuanto: number, nieve: boolean, luz: number) {
    const u = this.mat.uniforms.uColor.value as THREE.Vector4; if (nieve) u.set(0.80 * luz, 0.85 * luz, 0.92 * luz, 0.34); else u.set(0.40 * luz, 0.31 * luz, 0.21 * luz, 0.30);
    const n = Math.round(4 + 6 * cuanto); for (let i = 0; i < n && this.vivas.length < 16; i++) { const g = (i / n) * 6.283 + Math.random() * 0.6, v = (0.5 + Math.random() * 0.7) * (0.6 + cuanto); this.vivas.push({ x: x + Math.cos(g) * 0.1, y: y + 0.03, z: z + Math.sin(g) * 0.1, vx: Math.cos(g) * v + ve * 0.35, vz: Math.sin(g) * v + vs * 0.35, edad: 0, giro: Math.random() * 6, r: (0.09 + Math.random() * 0.07) * (0.7 + cuanto * 0.6) }); }
  }
  actualizar(dt: number, vista: THREE.Quaternion) {
    if (!this.vivas.length && !this.malla.count) return; const frena = Math.exp(-dt * 5), dura = 0.75, eje = E.set(0, 0, 1).clone(); this.vivas = this.vivas.filter((n) => (n.edad += dt) < dura);
    this.vivas.forEach((n, i) => { n.x += n.vx * dt; n.z += n.vz * dt; n.y += dt * 0.14; n.vx *= frena; n.vz *= frena; const k = n.edad / dura, r = n.r * (0.5 + 1.4 * Math.sqrt(k)) * Math.min(1, (1 - k) * 2); this.malla.setMatrixAt(i, M.compose(P.set(n.x, n.y, n.z), Q.setFromAxisAngle(eje, n.giro).premultiply(vista), N.set(r, r * 0.75, 1))); }); this.malla.count = this.vivas.length; this.malla.instanceMatrix.needsUpdate = true;
  }
}
