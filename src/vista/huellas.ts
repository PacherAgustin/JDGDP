import * as THREE from 'three';
import datos from '../datos/juego.json';
import { borradas, CUADRITO, leerBloque, POR_LADO, type Senderos } from '../sim/senderos';
import { TICKS_HORA } from '../sim/reloj';
import { U } from './ambiente';
import type { Escurre } from './escurre';

/** Un pie que acaba de apoyarse. "lado": -1 el derecho, 1 el izquierdo. */
export interface Pisada {
  x: number; z: number; /** Altura de la planta, y hacia dónde mira el suelo ahí. */ y: number; normal: THREE.Vector3; rumbo: number; lado: number; /** Largo del pie, en metros. */ largo: number;
  /** 1 caminando, más al caer de un salto. */ fuerza: number; /** Cuánto corre, de 0 a 1: carga más la punta. */ corre: number; /** Cuánto resbaló al frenar o al empujar, de 0 a 1. */ arrastra: number; /** Pisa piedra o madera: no se hunde. */ duro: boolean;
}
/** Qué hay en el suelo ahí. */
export interface QueSuelo { /** De 0 a 1. */ barro: number; /** Metros hasta la orilla. */ orilla: number; bosque: number; /** Cuánto pasto se gastó ahí hasta quedar tierra, de 0 a 1. */ sendero?: number }
const H = datos.huellas, MAXIMO = H.maximo, TIPO = { tierra: 0, barro: 1, nieve: 2, mancha: 3, agua: 4 }, MARCA = datos.escurre.marca;

/**
 * Las pisadas que quedan marcadas. Cada una se pone en el momento y el lugar exactos en que el pie se apoya, con la inclinación del suelo, y se hunde según lo que hay debajo y el peso.
 * Son un tope fijo de marcas que se dibujan todas juntas; cuando se acaban, la más vieja deja su lugar. Cada marca es un relieve de mentira: queda más oscura del lado que le da la espalda al sol. Son simples a propósito: nada de dedos ni brillos.
 * No son de nadie en particular: sirven para cualquiera que camine. Son adorno: no pasan por la simulación.
 */
export class Huellas {
  readonly malla: THREE.InstancedMesh; private como = new THREE.InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4); private mas = new THREE.InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4); private sigue = 0; private hay = 0; private reloj = { value: 0 }; /** Avanza más rápido cuanto más rápido se seca todo. */ private secado = { value: 0 }; /** Cuánto se seca por segundo a pleno sol, y donde está quien camina. */ private seca = [1, 1];
  /** El barro que trae pegado cada pie, de 0 a 1, dónde marcó por última vez, y cuál es la marca mojada que hizo ahí. */ private pies = [{ barro: 0, x: 1e9, z: 0, marca: -1 }, { barro: 0, x: 1e9, z: 0, marca: -1 }];
  constructor(private escurre: Escurre) {
    // Una hoja del tamaño del pie con lugar para el borde y para el arrastre, que queda atrás.
    const g = new THREE.PlaneGeometry(3, 3.6).rotateX(-Math.PI / 2).translate(0, 0, -0.35); g.setAttribute('como', this.como); g.setAttribute('mas', this.mas);
    // "como": cuándo se marcó, cuánto dura, qué tan honda y sobre qué. "mas": lo mojado, el arrastre, cuánto corría y el relieve del borde.
    // Las mojadas usan otra cuenta. "como": cuándo se marcó, cuánto iba secado todo en ese momento, a qué velocidad se seca ahí y 4. "mas": la capa de agua, cuánta tierra hay, cuánto corría, y qué piso y qué suela.
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, depthWrite: false, uniforms: { uAhora: this.reloj, uSeca: this.secado, uReal: U.uReal, uSol: U.uSol, uDirSol: U.uDirSol, uNieve: U.uNieve, uOjo: U.uOjo },
      vertexShader: /* glsl */ `attribute vec4 como, mas; uniform float uAhora, uNieve, uSeca; uniform vec3 uOjo; varying vec2 vP, vLugar; varying vec4 vComo, vMas; varying vec3 vX, vZ, vN;
        void main(){
          vP = position.xz; float edad = uAhora - como.x; vMas = mas; vComo = como.w > 3.5 ? vec4(1.0, max(0.0, uSeca - como.y)*como.z, edad, como.w) : vec4(como.z*(como.w > 1.5 && como.w < 2.5 ? smoothstep(0.25, 0.6, uNieve) : 1.0), clamp(edad/como.y, 0.0, 1.0), edad, como.w);
          vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.0); vLugar = w.xz; vX = normalize(instanceMatrix[0].xyz); vZ = normalize(instanceMatrix[2].xyz); vN = normalize(instanceMatrix[1].xyz); gl_Position = projectionMatrix*viewMatrix*vec4(w.xyz + uOjo*0.12, 1.0); // un poco hacia el ojo: no cambia dónde se ve, y el suelo no la tapa
        }`,
      fragmentShader: /* glsl */ `uniform float uReal; uniform vec3 uSol, uDirSol; varying vec2 vP, vLugar; varying vec4 vComo, vMas; varying vec3 vX, vZ, vN;
        float ovalo(vec2 p, vec2 c, vec2 r){ return length((p - c)/r); }
        float unir(float a, float b){ float h = clamp(0.5 + 0.5*(b - a)/0.35, 0.0, 1.0); return mix(b, a, h) - 0.35*h*(1.0 - h); }
        /** La forma simple de un pie: talón, planta y el arco que los une, sin dedos marcados. z hacia adelante; x, hacia el dedo gordo. Vale 1 en el borde y menos adentro. */
        float forma(vec2 p){
          float d = unir(ovalo(p, vec2(0.0, -0.66), vec2(0.50, 0.36)) + 0.4*vMas.z, unir(ovalo(p, vec2(0.10, 0.42), vec2(0.78, 0.50)), ovalo(p, vec2(-0.22, -0.15), vec2(0.36, 0.60)) + 0.1));
          if (vMas.y > 0.05) d = min(d, ovalo(p, vec2(0.05, -0.55 - 0.55*vMas.y), vec2(0.58, 0.35 + 0.75*vMas.y)) + 0.30); // el rastro del resbalón
          return d;
        }
        float azar(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); vec4 a = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7))))*437.585); return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y); }
        /** Un pie descalzo mojado: talón, borde de afuera, planta y las cinco yemas. El arco del pie no toca. Con suela es una sola pieza lisa. */
        float planta(vec2 p, float suela){
          float talon = ovalo(p, vec2(0.0, -0.66), vec2(0.48, 0.30)) + 0.35*vMas.z; if (suela > 0.5) return unir(ovalo(p, vec2(0.0, -0.62), vec2(0.60, 0.36)) + 0.35*vMas.z, unir(ovalo(p, vec2(0.04, 0.42), vec2(0.86, 0.62)), ovalo(p, vec2(-0.05, -0.15), vec2(0.50, 0.55)) + 0.1));
          float d = unir(talon, unir(ovalo(p, vec2(0.03, 0.40), vec2(0.76, 0.30)), ovalo(p, vec2(-0.34, -0.12), vec2(0.27, 0.56)) + 0.12));
          float y = min(ovalo(p, vec2(0.50, 0.86), vec2(0.23, 0.135)), ovalo(p, vec2(0.14, 0.89), vec2(0.15, 0.095))); y = min(y, min(ovalo(p, vec2(-0.14, 0.83), vec2(0.14, 0.09)), min(ovalo(p, vec2(-0.40, 0.74), vec2(0.135, 0.085)), ovalo(p, vec2(-0.62, 0.63), vec2(0.13, 0.08))))); return min(d, y + 0.08);
        }
        /** Por dónde va secándose, de 0 a 1: con menos agua, dura menos. */ float seca(){ return clamp(vComo.y/(0.45 + 0.55*min(vMas.x, 1.3)), 0.0, 1.0); }
        /** Cuánto oscurece el agua ahí. Mucha agua desborda y tapa el arco; con poca quedan el talón, la planta y manchones. Al secarse se afina apenas por los bordes, y toda la pisada se aclara de a poco. */
        float mojada(vec2 p){
          float w = vMas.x, piso = floor(vMas.w/2.0), suela = mod(vMas.w, 2.0), n = azar(vLugar*38.0) + 0.5*azar(vLugar*90.0) - 0.75, tierra = step(0.5, piso)*step(piso, 1.5), roto = step(1.5, piso); float d = planta(p, suela) + n*(0.18 + 0.12*tierra + 0.5*roto) - 0.42*max(0.0, w - 0.85);
          float b = 0.10 + 0.22*tierra, adentro = 1.0 - smoothstep(1.0 - b, 1.0 + b, d), capa = min(w, 1.5)*mix(0.45, 1.0, smoothstep(0.0, 0.75, 1.0 - d))*(1.0 - 0.5*seca()) + n*0.16;
          return adentro*smoothstep(-0.02, 0.30, capa)*mix(0.60, 0.62*vMas.y, tierra);
        }
        /** Altura del suelo ahí, con el borde blando. Con el tiempo se desmorona y se empareja. */
        float alto(vec2 p, float rompe){ float b = 0.30 + 0.25*vComo.y; return -(1.0 - smoothstep(1.0 - b, 1.0 + b, forma(p) + rompe)); }
        void main(){
          if (vComo.w > 3.5) { // mojada
            float a = mojada(vP)*smoothstep(-0.9, 0.5, vComo.z*14.0 - vP.y - 0.6); if (uReal < 0.5) a = step(0.2, a)*0.42; float e = seca(), g = azar(floor(vLugar*150.0)*0.37 + 0.5); a *= (1.0 - smoothstep(0.0, 0.7, e*1.7 - g)); if (a < 0.004) discard; /* cada granito se seca en su momento: así se borra parejo, sin saltos de color */ gl_FragColor = vec4(vec3(0.008, 0.009, 0.010)*a, a); return;
          }
          if (vComo.x < 0.01 || vComo.y >= 1.0) discard; float tipo = vComo.w, rompe = (azar(vLugar*46.0) - 0.5)*(tipo < 0.5 ? 0.55 : 0.15 + 0.6*vComo.y);
          float pone = smoothstep(-0.9, 0.5, vComo.z*14.0 - vP.y - 0.6), queda = vComo.x*(1.0 - smoothstep(0.35, 1.0, vComo.y))*pone; // primero marca el talón y enseguida la punta
          float h = alto(vP, rompe), adentro = clamp(-h, 0.0, 1.0), oscuro = adentro*queda, moja = vMas.x*(1.0 - smoothstep(60.0, 260.0, vComo.z)); vec3 tinta = tipo > 2.5 ? vec3(0.055, 0.030, 0.015) : tipo > 1.5 ? vec3(0.085, 0.13, 0.23) : vec3(0.012, 0.007, 0.003);
          // El lado que le da la espalda al sol queda apenas más oscuro. No aclara nada: así de lejos no brilla.
          if (uReal > 0.5 && tipo < 2.5) { const float e = 0.08; vec2 g = vec2(alto(vP + vec2(e, 0.0), rompe) - h, alto(vP + vec2(0.0, e), rompe) - h)/e; vec3 n = normalize(vN - (vX*g.x*2.0 + vZ*g.y)*queda*vMas.w*0.5); oscuro = min(0.9, oscuro*(1.0 + 0.6*clamp(dot(vN - n, uDirSol), -0.6, 1.0))); }
          if (uReal < 0.5) oscuro = step(0.5, adentro)*queda; if (oscuro < 0.01) discard; gl_FragColor = vec4(tinta*oscuro*(tipo > 1.5 ? dot(uSol, vec3(0.33)) + 0.25 : 1.0), oscuro);
        }` });
    // Se dibujan después del suelo y antes que el personaje: así nunca le pisan los pies.
    this.malla = new THREE.InstancedMesh(g, m, MAXIMO); this.malla.frustumCulled = false; this.malla.count = 1; this.malla.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); this.malla.renderOrder = 0.6;
  }
  /** "nieve": cuánta hay, de 0 a 1. "peso": el del cuerpo con lo que carga; 1 es lo normal. */
  marcar(p: Pisada, s: QueSuelo, nieve: number, peso: number) {
    const cual = p.lado > 0 ? 1 : 0, pie = this.pies[cual], X = this.escurre, S = THREE.MathUtils.smoothstep; if (Math.hypot(p.x - pie.x, p.z - pie.z) < 0.07 && p.fuerza <= 1) return; pie.x = p.x; pie.z = p.z; pie.marca = -1;
    if (!p.duro && s.orilla < 0.05) { pie.barro = 0; return; } // el agua lava los pies
    const nevado = !p.duro && nieve > 0.45 && s.orilla > 0.9, barro = p.duro ? 0 : S(s.barro, 0.18, 0.45), piedritas = !p.duro && barro < 0.15 && s.orilla < 1.7, tierra = Math.max(S(s.bosque, 0.45, 0.85) * 0.8, 1 - S(s.orilla, 2.2, 3.6), s.sendero ?? 0), piedra = p.duro || piedritas, w = X.pisar(cual, piedra ? 'piedra' : nevado ? 'nieve' : tierra > 0.4 ? 'tierra' : 'pasto');
    let que: { segundos: number; fuerza: number; borde: number } = H.tierra, tipo = TIPO.tierra, k = tierra * (0.75 + 0.5 * p.corre + 0.6 * p.arrastra), moja = 0;
    if (nevado) { que = H.nieve; tipo = TIPO.nieve; k = nieve; } else if (barro > 0.15) { que = H.barro; tipo = TIPO.barro; k = 0.45 + 0.55 * barro; moja = S(s.barro, 0.35, 0.9); }
    else if (p.duro || piedritas) { que = H.mancha; tipo = TIPO.mancha; k = pie.barro; }
    // Al pie mojado se le pega tierra, y después la deja en la piedra junto con el agua.
    if (barro > 0.15) { pie.barro = Math.max(pie.barro, 0.5 + 0.5 * barro); X.pies[cual] = Math.max(X.pies[cual], moja * 0.5); } else { pie.barro *= piedra ? H.limpia : H.limpia + 0.1; if (!piedra && !nevado) pie.barro = Math.max(pie.barro, 0.4 * tierra * Math.min(1, w)); }
    if (k >= 0.1) this.poner(p, nevado, tipo, k, que, peso, moja); if (w && !nevado && barro <= 0.15) pie.marca = this.mojar(p, w, p.duro ? 0 : piedritas ? 2 : 1, piedra ? 1 : Math.max(0.9, tierra)); // entre el pasto se nota un poco menos
  }
  /** Una marca mojada. Devuelve cuál es, para que siga creciendo si se queda parado ahí. "piso": 0 piedra o madera, 1 tierra, 2 piedritas sueltas. */
  private mojar(p: Pisada, w: number, piso: number, tierra: number): number {
    const i = this.lugar(p, 1, 1); this.como.setXYZW(i, this.reloj.value, this.secado.value, this.seca[1] / this.seca[0] / (piso === 1 ? MARCA.tierra : MARCA.piedra), TIPO.agua); this.mas.setXYZW(i, w * Math.min(1.25, p.fuerza), tierra, p.corre, piso * 2 + (this.escurre.suela ? 1 : 0)); this.listo(); return i;
  }
  /** Un pie que no se movió: el agua que le sigue bajando agranda la mancha que tiene debajo. */
  quieto(p: Pisada, s: QueSuelo, nieve: number, peso: number, dt: number) {
    const n = p.lado > 0 ? 1 : 0, pie = this.pies[n]; if (this.escurre.pies[n] < 0.06) return; if (Math.hypot(p.x - pie.x, p.z - pie.z) >= 0.07) return this.marcar(p, s, nieve, peso); if (pie.marca < 0) return;
    const mas = this.escurre.juntar(n, dt), i = pie.marca, w = this.mas.getX(i), seco = (this.secado.value - this.como.getY(i)) * this.como.getZ(i); this.mas.setX(i, Math.min(TOPE, w + mas * 0.35)); if (seco > 0) this.como.setY(i, this.como.getY(i) + Math.min(seco, mas) / this.como.getZ(i)); this.listo();
  }
  private listo() { this.malla.count = this.hay; this.malla.instanceMatrix.needsUpdate = this.como.needsUpdate = this.mas.needsUpdate = true; }
  /** Le hace lugar a una marca nueva, justo debajo del pie. */
  private lugar(p: Pisada, hondo: number, ancho: number): number {
    const i = this.sigue; this.sigue = (i + 1) % MAXIMO; this.hay = Math.min(MAXIMO, this.hay + 1); for (const q of this.pies) if (q.marca === i) q.marca = -1; const medio = p.largo / 2, corre = p.duro ? 0.03 : 0.022;
    // La marca va por el medio del pie, que queda adelante del tobillo.
    P.set(p.x, p.y, p.z).addScaledVector(p.normal, corre).add(N.set(Math.sin(p.rumbo), 0, Math.cos(p.rumbo)).projectOnPlane(p.normal).multiplyScalar(p.largo * 0.18));
    M.compose(P, Q.setFromUnitVectors(ARRIBA, p.normal).multiply(Q2.setFromAxisAngle(ARRIBA, p.rumbo)), E.set(-p.lado * medio * 0.5 * (0.96 + 0.04 * hondo) * ancho, 1, medio)); this.malla.setMatrixAt(i, M); return i;
  }
  private poner(p: Pisada, nevado: boolean, tipo: number, k: number, que: { segundos: number; fuerza: number; borde: number }, peso: number, moja: number) {
    const hondo = tipo === TIPO.mancha ? 1 : peso * Math.min(1.5, p.fuerza), i = this.lugar(p, hondo, nevado ? 1.12 : 1);
    this.como.setXYZW(i, this.reloj.value, que.segundos, Math.min(0.92, que.fuerza * k * hondo), tipo); this.mas.setXYZW(i, moja, p.duro ? 0 : p.arrastra, p.corre, que.borde * Math.min(1.4, hondo)); this.listo();
  }
  /** "dt": los segundos que pasaron en el juego. "abierto" y "aca": lo rápido que se seca a pleno sol, y donde está quien camina. */
  actualizar(dt: number, abierto: number, aca: number) { this.reloj.value += dt; this.secado.value += dt * abierto; this.seca = [abierto, aca]; }
}
/** Lo más que se agranda una mancha. */ const TOPE = 1.9;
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
  /** Cuánto pasto se gastó en un punto, de 0 a 1. */
  gastado(x: number, z: number): number { const m = (v: number) => ((Math.floor(v / CUADRITO) % PUNTOS) + PUNTOS) % PUNTOS; return this.d[(m(z) * PUNTOS + m(x)) * 2] / 255; }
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
