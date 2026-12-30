import * as THREE from 'three';
import datos from '../datos/relieve-vista.json';
import { U } from './ambiente';
import { PASO, POR_ZONA, VUELTA } from './campo';

const N = POR_ZONA * VUELTA, D = datos, num = (x: number) => x.toFixed(4), v3 = (l: number[]) => `vec3(${l.map(num).join(', ')})`;
/**
 * El mapa del relieve: la tarjeta gráfica lo saca del campo de alturas cada vez que llega una zona, y lo leen el suelo y el pasto.
 * Rojo y verde: cuánto sube hacia el este y hacia el sur. Azul: cuánto sobresale (o se hunde, si es negativo) respecto de lo que tiene a 5 metros. Alfa: lo mismo a 14 metros.
 */
export class Cuestas {
  private destino = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
  private escena = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private sucio = true; /** Qué zona hay en cada lugar del campo: al lado de una que todavía no llegó no se mira. */ private duenos = Array.from({ length: VUELTA * VUELTA }, () => new THREE.Vector2(1e6, 1e6));
  constructor() {
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uCampo: U.uCampo, uDuenos: { value: this.duenos } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `precision highp float; uniform highp sampler2D uCampo; uniform vec2 uDuenos[${VUELTA * VUELTA}];
        const int N = ${N}, Z = ${POR_ZONA}, V = ${VUELTA}; ivec2 t; float h0;
        ivec2 lugar(ivec2 z){ return ivec2((z.x + V) % V, (z.y + V) % V); }
        vec2 dueno(ivec2 z){ return uDuenos[z.y*V + z.x]; }
        // Un punto cercano; si es de una zona que no está, no cuenta.
        vec2 en(ivec2 d){ ivec2 q = t + d, z = ivec2(floor(vec2(q)/float(Z))), a = t/Z; vec2 falta = abs(dueno(lugar(z)) - dueno(a) - vec2(z - a)); return falta.x + falta.y > 0.5 ? vec2(h0, 0.0) : vec2(texelFetch(uCampo, ivec2((q.x + N) % N, (q.y + N) % N), 0).r, 1.0); }
        float sube(ivec2 d){ vec2 a = en(d), b = en(-d); return (a.x - b.x)/max(1.0, a.y + b.y); }
        float anillo(float r){ float s = 0.0; for (int i = 0; i < 8; i++) { float g = float(i)*0.7853982 + r; vec2 c = vec2(cos(g), sin(g))*r; vec2 a = en(ivec2(floor(c + 0.5))), b = en(ivec2(floor(-c + 0.5))); if (a.y*b.y > 0.5) s += (a.x + b.x)*0.5 - h0; } return -s/8.0; }
        void main(){ t = ivec2(gl_FragCoord.xy); h0 = texelFetch(uCampo, t, 0).r;
          vec2 g = vec2(sube(ivec2(2, 0)), sube(ivec2(0, 2)))/${num(2 * PASO)}*0.6 + vec2(sube(ivec2(4, 0)), sube(ivec2(0, 4)))/${num(4 * PASO)}*0.4;
          gl_FragColor = vec4(g, anillo(${num(5 / PASO)}), anillo(${num(14 / PASO)})); }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; this.escena.add(m); U.uCuestas.value = this.destino.texture;
  }
  /** Llegó una zona. */
  llego(zx: number, zy: number) { const i = ((zy % VUELTA) + VUELTA) % VUELTA, j = ((zx % VUELTA) + VUELTA) % VUELTA; this.duenos[i * VUELTA + j].set(zx, zy); this.sucio = true; }
  actualizar(gl: THREE.WebGLRenderer) { if (!this.sucio) return; this.sucio = false; const antes = gl.getRenderTarget(); gl.setRenderTarget(this.destino); gl.render(this.escena, this.cam); gl.setRenderTarget(antes); }
}

export const FUERZA_CURVAS = num(D.curvas.fuerza);
/** Lo que agregan el suelo y el pasto para que se note la forma del terreno. Va después de RUIDO, y necesita uCampoCaja. */
export const RELIEVE = /* glsl */ `
uniform sampler2D uCuestas; uniform vec3 uLuzCuesta;
vec4 cuesta(vec2 p){ return texture2D(uCuestas, (p - uCampoCaja.xy)/uCampoCaja.zw); }
/** Cuánta tierra y cuánta roca asoman, según la pendiente. */
vec2 pelada(float pend, float n, float f){ float q = pend + (n - 0.5)*0.16 + (f - 0.5)*0.10; return vec2(smoothstep(${num(D.tierra[0])}, ${num(D.tierra[1])}, q), smoothstep(${num(D.roca[0])}, ${num(D.roca[1])}, q)); }
/** Por cuánto se multiplica el color: cota, hacia dónde cae la ladera, pliegues y filos. "ojo" y "sol": hacia dónde están la cámara y el sol. */
vec3 relieve(float h, vec4 k, vec3 ojo, vec3 sol){
  vec3 c = mix(${v3(D.cota.bajo)}, ${v3(D.cota.alto)}, smoothstep(${num(D.cota.de)}, ${num(D.cota.a)}, h));
  // Mirando hacia la cámara, la ladera sube hacia el fondo; de espaldas, baja hacia el fondo: más oscura. Va hacia el oliva y no hacia el azul: con pocos colores, el azul salta como una mancha.
  float vista = dot(-k.xy, normalize(ojo.xz)), alsol = dot(-k.xy, sol.xz)/max(sol.y, 0.6);
  float luz = clamp(vista*${num(D.ladera.vista)} + alsol*${num(D.ladera.sol)}*uLuzCuesta.x, -${num(D.ladera.oscuro)}, ${num(D.ladera.claro)}); c *= 1.0 + luz*mix(vec3(1.0), luz > 0.0 ? vec3(1.02, 1.0, 0.92) : vec3(0.80, 0.98, 1.75), 0.8);
  // El pie de las lomas y los pliegues juntan sombra; el filo toma luz, más si detrás el terreno se va.
  float hunde = max(0.0, -k.z)*${num(D.pliegue.cerca)} + max(0.0, -k.w)*${num(D.pliegue.lejos)}, filo = smoothstep(0.10, 0.60, k.z)*(0.55 + 0.45*smoothstep(0.10, -0.25, vista));
  return c*(1.0 - min(hunde, 0.34)*vec3(1.0, 0.96, 0.86))*(1.0 + filo*${num(D.pliegue.cresta)}*vec3(1.05, 1.0, 0.85)); }
/** Los escaloncitos que siguen la curva de nivel: cuánto oscurecen (o aclaran, si es negativo). */
float curvas(vec2 p, float h, float pend, float punto){
  float m = (h + (ruido2(p*0.35 + 70.0) - 0.5)*0.42)*${num(1 / D.curvas.cada)}, lejos = (fract(m) - 0.5)*${num(D.curvas.cada)}/max(pend, 0.05), ancho = max(${num(D.curvas.ancho)}, punto*0.9);
  float corta = smoothstep(0.26, 0.56, ruido2(p*0.21 + vec2(floor(m)*7.3, 13.0))), hay = smoothstep(${num(D.curvas.desde)}, ${num(D.curvas.pleno)}, pend)*corta;
  return hay*(1.0 - smoothstep(ancho*0.5, ancho*1.5, abs(lejos)) - 0.55*(1.0 - smoothstep(ancho*0.6, ancho*1.8, abs(lejos - ancho*2.2)))); }
`;

/** El desnivel que hay alrededor de lo que se mira: con eso se decide la bruma de lo bajo y cuánto se aleja la vista. */
export class Desnivel {
  bajo = 0; alto = 0; /** Qué tan empinado es donde está parado el personaje. */ empinada = 0; private listo = false; private q = 0; private suma = [1e9, -1e9]; private lejos = false;
  constructor(private altura: (e: number, s: number) => number) {}
  /** Mira unos pocos puntos por cuadro. */
  actualizar(dt: number, e: number, s: number) {
    const L = 7, R = D.camara.radio; do { const i = this.q % L, k = Math.floor(this.q / L), h = Math.max(0, this.altura(e + (i / (L - 1) - 0.5) * 2 * R, s + (k / (L - 1) - 0.5) * 2 * R)); this.suma[0] = Math.min(this.suma[0], h); this.suma[1] = Math.max(this.suma[1], h); this.q++; } while (!this.listo && this.q < L * L);
    if (this.q >= L * L) { this.quiere = [this.suma[0], this.suma[1]]; if (!this.listo) [this.bajo, this.alto] = this.quiere; this.listo = true; this.q = 0; this.suma = [1e9, -1e9]; }
    const k = 1 - Math.exp(-dt * 1.2); this.bajo += (this.quiere[0] - this.bajo) * k; this.alto += (this.quiere[1] - this.alto) * k; const d = this.quiere[1] - this.quiere[0]; this.lejos = d > D.camara.desnivel[this.lejos ? 1 : 0];
  }
  private quiere = [0, 0];
  /** Saltó a otro lugar. */ olvidar() { this.listo = false; this.q = 0; this.suma = [1e9, -1e9]; }
  /** Cuánto se aleja la vista. */ get aleja(): number { return this.lejos ? D.camara.aleja : 1; }
  /** Desde qué altura y hasta cuál va la bruma, y cuánta hay. "manana": cuánta bruma trae la hora. */
  niebla(manana: number, v: THREE.Vector3): THREE.Vector3 { const d = this.alto - this.bajo, B = D.niebla; return v.set(this.bajo, this.bajo + Math.max(0.5, d * B.sube), THREE.MathUtils.smoothstep(d, B.desnivel[0], B.desnivel[1]) * Math.min(0.5, B.fuerza + B.manana * manana)); }
}

/** El cartelito que dice a qué altura está y para dónde sube. Se va en lo llano. */
export class Cota {
  private d = document.getElementById('cuesta') as HTMLElement; private espera = 0; private si = false; private antes = '';
  /** "sube": cuánto sube el suelo hacia la derecha y hacia el fondo de la pantalla. */
  actualizar(ms: number, ver: boolean, alto: number, derecha: number, fondo: number) {
    if ((this.espera -= ms) > 0) return; this.espera = 250; const pend = Math.hypot(derecha, fondo), C = D.cartel; this.si = ver && pend > (this.si ? C.hasta : C.desde); this.d.hidden = !this.si; if (!this.si) return;
    const giro = Math.round((Math.atan2(derecha, fondo) * 180) / Math.PI / 15) * 15, n = `${Math.max(0, Math.round(alto))} m`, rayas = pend > 0.36 ? 3 : pend > 0.2 ? 2 : 1, html = `<svg viewBox="-12 -12 24 24" width="17" height="17" style="transform:rotate(${giro}deg)">${Array.from({ length: rayas }, (_, i) => `<path d="M-7 ${(rayas - 1) * 3 + 3 - i * 6}l7-6 7 6" />`).join('')}</svg><span>${n}</span>`;
    if (html !== this.antes) { this.d.innerHTML = this.antes = html; this.d.setAttribute('aria-label', `Altura ${n}. La flecha señala hacia dónde sube.`); }
  }
}
