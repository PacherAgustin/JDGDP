import * as THREE from 'three';

/** Profundidad que abarca la cámara de la sombra, en metros. */
export const ALCANCE_SOMBRA = 189;
/**
 * Sombra de los gráficos altos: nítida donde un objeto toca el suelo y cada vez más suave cuanto más lejos está lo que la hace (PCSS).
 * Primero busca qué tapa la luz; si no hay nada, o si todo está tapado, termina ahí. Solo el borde de la sombra hace el trabajo completo.
 * Reemplaza la función que three.js usa con BasicShadowMap; los gráficos de píxeles siguen con la suya.
 * "shadowRadius" trae cuánto del mapa ocupa un metro.
 */
const SUAVE = /* glsl */ `
  #ifdef SOMBRA_LIVIANA // las hojas, que se tapan unas a otras muchas veces y no muestran la diferencia
  #define BUSCA 5
  #define MUESTRAS 4
  #else
  #define BUSCA 10
  #define MUESTRAS 9
  #endif
  // Cada cuadradito de 2 × 2 puntos comparte el azar, y cada uno de los cuatro mira un cuarto de vuelta más allá: juntos ven cuatro veces más.
  float giroDe(vec2 p) { vec2 par = mod(floor(p), 2.0); return fract(52.9829189*fract(dot(floor(p*0.5), vec2(0.06711056, 0.00583715))))*6.2831853 + (par.x + par.y*2.0)*1.5707963; }
  vec2 disco(int i, float cuantos, float giro) { float a = float(i)*2.3999632 + giro; return vec2(cos(a), sin(a))*sqrt((float(i) + 0.5)/cuantos); }
  float pasa(sampler2D mapa, vec2 uv, vec2 tam, float z) {
    vec2 q = uv*tam - 0.5, f = fract(q); ivec2 i = ivec2(floor(q)), tope = ivec2(tam) - 1;
    vec4 d = vec4(texelFetch(mapa, clamp(i, ivec2(0), tope), 0).r, texelFetch(mapa, clamp(i + ivec2(1,0), ivec2(0), tope), 0).r, texelFetch(mapa, clamp(i + ivec2(0,1), ivec2(0), tope), 0).r, texelFetch(mapa, clamp(i + ivec2(1,1), ivec2(0), tope), 0).r);
    d = step(vec4(z), d); return mix(mix(d.x, d.y, f.x), mix(d.z, d.w, f.x), f.y);
  }
  float deUnPunto(sampler2D mapa, vec2 tam, float fuerza, float metro, vec3 c) {
    // Cuánto cambia la profundidad de esta superficie al correrse por el mapa: evita que se haga sombra a sí misma sin tener que despegar la sombra del objeto.
    vec3 dx = dFdx(c), dy = dFdy(c); float det = dx.x*dy.y - dx.y*dy.x; vec2 cuesta = abs(det) > 1e-12 ? vec2(dy.y*dx.z - dx.y*dy.z, dx.x*dy.z - dy.x*dx.z)/det : vec2(0.0);
    float largo = length(cuesta), tope = 2.5/(metro*${ALCANCE_SOMBRA.toFixed(1)}); cuesta *= min(1.0, tope/max(largo, 1e-9));
    if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
    float giro = giroDe(gl_FragCoord.xy), busca = 0.30*metro, suma = 0.0, tapan = 0.0;
    for (int i = 0; i < BUSCA; i++) { vec2 o = disco(i, float(BUSCA), giro)*busca; float d = textureLod(mapa, c.xy + o, 0.0).r, z = c.z + min(dot(cuesta, o), 0.0) - 0.00004; if (d < z) { suma += d; tapan++; } }
    if (tapan < 0.5) return 1.0;
    float lejos = max(c.z - suma/tapan, 0.0)*${ALCANCE_SOMBRA.toFixed(1)}; // metros entre lo que tapa y lo tapado
    if (tapan > float(BUSCA) - 0.5 && lejos > 0.6) return 1.0 - fuerza;
    float radio = clamp(lejos*0.030, 0.0, 0.30)*metro + 0.75/tam.x, luz = 0.0;
    for (int i = 0; i < MUESTRAS; i++) { vec2 o = disco(i, float(MUESTRAS), giro)*radio; luz += pasa(mapa, c.xy + o, tam, c.z + min(dot(cuesta, o), 0.0)); }
    return mix(1.0, luz/float(MUESTRAS), fuerza);
  }
  float getShadow(sampler2D mapa, vec2 tam, float fuerza, float corrido, float metro, vec4 lugar) {
    vec3 c = lugar.xyz/lugar.w; c.z += corrido; float s = deUnPunto(mapa, tam, fuerza, metro, c); vec2 par = 0.5 - mod(floor(gl_FragCoord.xy), 2.0);
    // El promedio de los cuatro, sin volver a leer el mapa.
    s += dFdx(s)*par.x; s += dFdy(s)*par.y; return clamp(s, 0.0, 1.0);
  }`;
const trozo = THREE.ShaderChunk.shadowmap_pars_fragment, desde = trozo.lastIndexOf('float getShadow(');
/** Cambia la función una sola vez, antes de armar los materiales. */
export function prepararSombras() {
  // Es la última de las tres versiones: la de VSM va justo antes.
  if (desde < trozo.indexOf('SHADOWMAP_TYPE_VSM') || trozo.split('float getShadow(').length !== 4) throw new Error('three.js cambió la función de las sombras');
  let hondo = 0, fin = trozo.indexOf('{', desde); do { if (trozo[fin] === '{') hondo++; else if (trozo[fin] === '}') hondo--; fin++; } while (hondo);
  THREE.ShaderChunk.shadowmap_pars_fragment = trozo.slice(0, desde) + SUAVE + trozo.slice(fin);
}

/**
 * Oclusión ambiental (GTAO): oscurece grietas, el interior de las copas y donde los objetos se apoyan. Se calcula a la mitad del tamaño, solo con la profundidad de la imagen.
 * Como la cámara no tiene perspectiva, un metro mide siempre lo mismo y no hace falta deshacer ninguna proyección.
 */
export class Oclusion {
  readonly destino = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  private u = { tFondo: { value: null as THREE.Texture | null }, uTam: { value: new THREE.Vector2() }, uMetro: { value: 1 }, uRango: { value: 1 } };
  private escena = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor() {
    this.escena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `uniform sampler2D tFondo; uniform vec2 uTam; uniform float uMetro, uRango;
        vec3 en(ivec2 p){ p = clamp(p, ivec2(0), ivec2(uTam) - 1); return vec3(vec2(p)*uMetro, -texelFetch(tFondo, p, 0).r*uRango); }
        void main(){
          ivec2 p = ivec2(gl_FragCoord.xy)*2; vec3 c = en(p), e = en(p + ivec2(1,0)) - c, o = c - en(p - ivec2(1,0)), a = en(p + ivec2(0,1)) - c, b = c - en(p - ivec2(0,1));
          bool dx = p.x < 1 || (p.x < int(uTam.x) - 1 && abs(e.z) < abs(o.z)), dy = p.y < 1 || (p.y < int(uTam.y) - 1 && abs(a.z) < abs(b.z)); // en el borde solo hay vecino de un lado
          vec3 n = normalize(cross(dx ? e : o, dy ? a : b)); n = normalize(mix(n, vec3(0.0,0.0,1.0), 0.25));
          const float RADIO = 1.0; float paso = clamp(RADIO/uMetro, 5.0, 90.0), azar = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), otro = fract(azar*7.31 + 0.37), abre = 0.0;
          for (int s = 0; s < 2; s++) {
            float g = (float(s) + azar)*1.5707963; vec2 dir = vec2(cos(g), sin(g)); float h[2]; h[0] = h[1] = -1.0;
            for (int l = 0; l < 2; l++) for (int k = 0; k < 4; k++) { float t = (float(k) + 0.25 + otro*0.75)*0.25; vec3 d = en(p + ivec2(dir*(l == 0 ? -1.0 : 1.0)*max(paso*t*t, float(k) + 1.5))) - c; float m = length(d); h[l] = max(h[l], mix(-1.0, d.z/max(m, 1e-4), clamp(1.6 - 1.6*m*m/(RADIO*RADIO), 0.0, 1.0))); }
            vec3 plano = vec3(dir.y, -dir.x, 0.0), np = n - plano*dot(n, plano); float ln = max(length(np), 1e-4), gama = sign(dot(np.xy, dir))*acos(clamp(np.z/ln, -1.0, 1.0));
            float h1 = gama + max(-acos(h[0]) - gama, -1.5707963), h2 = gama + min(acos(h[1]) - gama, 1.5707963);
            abre += ln*0.25*((-cos(2.0*h1 - gama) + cos(gama) + 2.0*h1*sin(gama)) + (-cos(2.0*h2 - gama) + cos(gama) + 2.0*h2*sin(gama)));
          }
          // Junto con la oclusión viaja la profundidad, para no mezclar después un objeto con lo que tiene detrás.
          float z = -c.z/uRango; gl_FragColor = vec4(clamp(abre*0.5, 0.0, 1.0), fract(z*vec2(1.0, 255.0)) - vec2(fract(z*255.0)/255.0, 0.0), 1.0);
        }` })));
  }
  tamano(w: number, h: number) { this.destino.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.u.uTam.value.set(w, h); }
  dibujar(gl: THREE.WebGLRenderer, fondo: THREE.Texture, cam: THREE.OrthographicCamera) {
    this.u.tFondo.value = fondo; this.u.uMetro.value = (cam.top - cam.bottom) / this.u.uTam.value.y; this.u.uRango.value = cam.far - cam.near;
    gl.setRenderTarget(this.destino); gl.render(this.escena, this.cam);
  }
}
