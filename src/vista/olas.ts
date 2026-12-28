/** Cuánta luz se queda el agua por cada metro que recorre: el rojo se va primero. */
export const ABSORBE = 'const vec3 ABSORBE = vec3(0.80, 0.24, 0.30);';
/**
 * Lo que comparten la superficie del río y su lecho en los gráficos altos: las mismas olas mueven los reflejos, doblan lo que se ve del fondo y dibujan las cáusticas.
 * La refracción no necesita dibujar la escena dos veces: el lecho calcula qué punto suyo se ve a través de cada punto de la superficie.
 */
export const OLAS = /* glsl */ `
  uniform sampler2D tOndas;
  vec2 capa(vec2 p, float giro, float escala, vec2 corre){ float c = cos(giro), s = sin(giro); vec2 q = texture2D(tOndas, mat2(c, s, -s, c)*p*escala + corre).xy*2.0 - 1.0; return mat2(c, -s, s, c)*q; }
  /** Inclinación de la superficie por las olas grandes, que van lentas y a favor de la corriente. */
  vec2 olas(vec2 p, float t){ return capa(p, 0.0, 0.105, vec2(0.0, -t*0.036))*0.085 + capa(p, 0.62, 0.23, vec2(t*0.012, -t*0.058))*0.075; }
  /** Las chicas, rápidas y cruzadas entre sí. */
  vec2 rizos(vec2 p, float t){ return capa(p, -0.48, 0.61, vec2(-t*0.05, -t*0.115))*0.075 + capa(p, 1.13, 1.37, vec2(t*0.13, -t*0.17))*0.06; }
  vec3 normalDe(vec2 inclina){ return normalize(vec3(inclina.x, 1.0, inclina.y)); }
  ${ABSORBE}
  /** Red de luz que la superficie junta en el fondo. */
  float caustica(vec2 p, float t){
    vec2 q = mod(p, 6.2831853) - 250.0, i = q; float c = 1.0;
    for (int n = 0; n < 4; n++) { float s = t*(1.0 - 3.5/float(n + 1)); i = q + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x)); c += 1.0/length(vec2(q.x/(sin(i.x + s)*200.0), q.y/(cos(i.y + s)*200.0))); }
    c = 1.17 - pow(c*0.25, 1.4); return pow(abs(c), 8.0);
  }
`;
