import * as THREE from 'three';
import { ZONA } from '../sim/mundo';
import { PASO, POR_ZONA, PUNTOS } from './campo';
import type { Recursos } from './recursos';
import { RUIDO, U } from './ambiente';
import { ESTELA } from './estela';
import { OLAS } from './olas';

export const NIVEL = 0;
/** Cuánto más grande que la pantalla se dibuja el reflejo. */
const MARGEN = 1.4;
/** El río: transparente en la orilla, oscuro en lo hondo, con reflejo de los árboles y el cielo. */
export class Agua {
  /** Una malla por cada zona con agua. */ readonly grupo = new THREE.Group(); private libres: THREE.Mesh[] = []; private simple: THREE.Material; private fina: THREE.Material;
  private destino = new THREE.WebGLRenderTarget(Math.round(512 * MARGEN), Math.round(236 * MARGEN), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private espejo = new THREE.OrthographicCamera();
  private matriz = { value: new THREE.Matrix4() }; private onda = { value: new THREE.Vector2() };
  /** Desde dónde se dibujó el último reflejo. */
  private ultimo = { giro: 1e9, ancho: 0, alto: 0, lugar: new THREE.Vector3(), derecha: new THREE.Vector3(), arriba: new THREE.Vector3() };
  constructor(r: Recursos) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { ...U, tOndas: { value: r.tex.ondas_n }, tReflejo: { value: this.destino.texture }, uEspejo: this.matriz, uOnda: this.onda },
      vertexShader: /* glsl */ `attribute float prof; varying float vProf; varying vec3 vP; varying vec4 vR; varying float vZ; uniform mat4 uEspejo;
        void main(){ vProf = prof; vP = position; vR = uEspejo*vec4(position,1.0); vec4 mv = modelViewMatrix*vec4(position,1.0); vZ = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: /* glsl */ `varying float vProf; varying vec3 vP; varying vec4 vR; varying float vZ;
        uniform sampler2D tOndas, tReflejo; uniform float uTiempo, uNieve; uniform vec2 uOnda; uniform vec3 uOjo, uAgua, uAguaBaja, uCielo, uBruma, uSol, uDirSol; ${RUIDO} ${ESTELA}
        void main(){
          vec2 p = vP.xz; float t = uTiempo; vec3 ondas = estela(p);
          vec3 a = texture2D(tOndas, p*vec2(0.16,0.10) + vec2(0.0,-t*0.045)).xyz*2.0-1.0;
          vec3 b = texture2D(tOndas, p*vec2(0.37,0.27) + vec2(t*0.012,-t*0.085)).xyz*2.0-1.0;
          float hondo = smoothstep(0.0, 1.15, vProf);
          vec3 n = normalize(vec3(a.x*0.6+b.x*0.5 + ondas.x*40.0, 5.2, a.y*0.6+b.y*0.5 + ondas.y*40.0));
          vec3 ojo = uOjo;
          float fr = 0.035 + 0.965*pow(1.0 - max(dot(ojo, n), 0.0), 5.0); fr = clamp(fr*2.4 + 0.34*smoothstep(0.02, 0.5, vProf), 0.0, 0.85);
          vec2 uvR = vR.xy/vR.w + n.xz*uOnda;
          vec4 re = texture2D(tReflejo, uvR, 1.6);
          vec3 cielo = mix(uBruma, uCielo*0.75, 0.6)*(0.42 + 0.085*a.x + 0.06*b.y)*vec3(0.42,0.80,1.0);
          vec3 reflejo = cielo*(1.0-re.a) + re.rgb*0.9; // el reflejo guarda cobertura, no un borde duro
          vec3 cuerpo = mix(uAguaBaja, uAgua, hondo) * vec3(0.75,1.15,1.35)*(0.6 + 0.09*(a.x+b.y) + 0.45*ruido2(p*vec2(0.22,0.09)));
          vec3 col = mix(cuerpo, reflejo, fr);
          float brillo = pow(max(dot(reflect(-uDirSol, normalize(n*vec3(1.25,1.0,1.25))), ojo), 0.0), 420.0);
          col += uSol*brillo*0.55*(1.0-re.a);
          float borde = vProf + (ruido2(p*2.6 + vec2(0.0,-t*0.5))-0.5)*0.12;
          float espuma = smoothstep(0.075, 0.015, borde)*0.30;
          espuma = max(espuma, smoothstep(0.17, 0.50, (abs(ondas.x) + abs(ondas.y) + max(ondas.z, 0.0)*0.2)*(0.35 + 1.1*ruido2(p*4.5 + vec2(0.0, -t))))*0.5);
          col = mix(col, vec3(0.72,0.76,0.76), espuma);
          float hielo = uNieve*smoothstep(0.34, 0.16, vProf + (ruido2(p*0.5)-0.45)*0.7 + (ruido2(p*2.1)-0.5)*0.16);
          col = mix(col, vec3(0.42,0.52,0.60)*(0.8+0.4*ruido2(p*3.0)), hielo*0.8);
          float alfa = mix(smoothstep(-0.02, 0.10, vProf)*mix(0.42, 0.94, hondo), 0.85, hielo) + fr*0.25;
          alfa *= 1.0 - 0.45*uEstelaCaja.z*smoothstep(1.5, 0.5, distance(p, uEstelaCaja.xy)); // cerca del cuerpo se ve lo que está bajo el agua
          gl_FragColor = vec4(col, clamp(alfa*smoothstep(-0.03,0.05,vProf), 0.0, 1.0));
        }`,
    });
    this.simple = mat; this.fina = this.detallada(mat.uniforms, mat.vertexShader);
  }
  private get material() { return U.uRio.value ? this.fina : this.simple; }
  /** El agua de una zona, o nada si está seca. */
  poner(zx: number, zy: number, g: Float32Array): THREE.Mesh | null {
    let hay = false; for (let i = 0; i < g.length; i += 4) if (g[i] <= NIVEL + 0.02) { hay = true; break; } if (!hay) return null;
    let malla = this.libres.pop();
    if (!malla) { const b = new THREE.BufferGeometry(), n = PUNTOS * PUNTOS; b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.setAttribute('prof', new THREE.BufferAttribute(new Float32Array(n), 1)); b.setIndex(new THREE.BufferAttribute(new Uint16Array(POR_ZONA * POR_ZONA * 6), 1)); b.boundingSphere = new THREE.Sphere(); malla = new THREE.Mesh(b, this.material); malla.renderOrder = 1; this.grupo.add(malla); }
    const b = malla.geometry, pos = b.getAttribute('position') as THREE.BufferAttribute, prof = b.getAttribute('prof') as THREE.BufferAttribute, idx = b.index!, I = idx.array as Uint16Array; let n = 0;
    for (let j = 0, k = 0; j < PUNTOS; j++) for (let i = 0; i < PUNTOS; i++, k++) { pos.setXYZ(k, zx * ZONA + i * PASO, NIVEL, zy * ZONA + j * PASO); prof.setX(k, NIVEL - g[k * 4]); if (i < POR_ZONA && j < POR_ZONA && Math.min(g[k * 4], g[k * 4 + 4], g[(k + PUNTOS) * 4], g[(k + PUNTOS + 1) * 4]) <= NIVEL + 0.02) { I[n++] = k; I[n++] = k + PUNTOS; I[n++] = k + 1; I[n++] = k + 1; I[n++] = k + PUNTOS; I[n++] = k + PUNTOS + 1; } }
    idx.clearUpdateRanges(); idx.addUpdateRange(0, n); pos.needsUpdate = prof.needsUpdate = idx.needsUpdate = true; b.setDrawRange(0, n); b.boundingSphere!.center.set((zx + 0.5) * ZONA, NIVEL, (zy + 0.5) * ZONA); b.boundingSphere!.radius = ZONA * 0.72; malla.material = this.material; malla.visible = true; return malla;
  }
  soltar(malla: THREE.Mesh) { malla.visible = false; this.libres.push(malla); }
  /** Durante la carga: pone un charco aunque no haya río cerca, para que el teléfono tenga lista el agua. Devuelve cómo sacarlo. */
  muestra(zx: number, zy: number): () => void { const m = this.poner(zx, zy, new Float32Array(PUNTOS * PUNTOS * 4).fill(-1))!; return () => this.soltar(m); }
  private vista = new THREE.Frustum(); private pv = new THREE.Matrix4();
  /** Si se ve algo de agua: si no, no hace falta el reflejo. */
  aLaVista(cam: THREE.OrthographicCamera): boolean { this.vista.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return this.grupo.children.some((m) => m.visible && this.vista.intersectsObject(m)); }
  /**
   * El río de los gráficos altos. Acá va solo lo que pasa en la superficie y dentro del agua; el lecho doblado, la absorción y las cáusticas están en `terreno.ts`.
   * El color sale ya multiplicado por su opacidad, para poder sumar brillos sobre lo que se ve al fondo.
   */
  private detallada(uniforms: Record<string, THREE.IUniform>, vertexShader: string): THREE.Material {
    return new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, uniforms, vertexShader,
      fragmentShader: /* glsl */ `varying float vProf; varying vec3 vP; varying vec4 vR; varying float vZ;
        uniform sampler2D tReflejo; uniform float uTiempo, uNieve, uZoom; uniform vec2 uOnda; uniform vec3 uOjo, uAgua, uAguaBaja, uCielo, uBruma, uSol, uDirSol; ${RUIDO} ${OLAS} ${ESTELA}
        /** Cielo con nubes hacia donde rebota la vista. */
        vec3 cieloEn(vec3 r, vec2 p, float t){
          vec3 c = mix(uBruma*1.05, uCielo*vec3(0.42,0.66,0.94), smoothstep(0.05, 0.75, r.y));
          vec2 q = (p + r.xz/max(r.y, 0.22)*11.0)*0.055 + vec2(t*0.006, t*0.003); float nube = ruido2(q)*0.55 + ruido2(q*2.1 + 3.7)*0.28 + ruido2(q*4.7 + 9.1)*0.17;
          return mix(c, vec3(1.0,0.99,0.97), smoothstep(0.50, 0.78, nube)*0.8);
        }
        /** Burbujas: los bordes entre celdas forman un encaje. */
        float encaje(vec2 p){
          vec2 c = floor(p), f = p - c; float a = 9.0, b = 9.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), h = vec2(azar2(c + o), azar2(c + o + 37.7)), d = o + h - f; float q = dot(d, d); if (q < a) { b = a; a = q; } else b = min(b, q); }
          return 1.0 - smoothstep(0.0, 0.34, sqrt(b) - sqrt(a));
        }
        void main(){
          vec2 p = vP.xz; float t = uTiempo, prof = max(vProf, 0.0);
          // En la orilla el agua está más quieta. De lejos, las ondas más chicas se apagan antes de volverse puntos sueltos.
          float calma = mix(0.35, 1.0, smoothstep(0.0, 0.45, prof)), lejos = smoothstep(24.0, 70.0, uZoom);
          vec2 grandes = olas(p, t)*calma, chicas = rizos(p, t)*calma, micro = (capa(p, 2.2, 2.9, vec2(-t*0.21, -t*0.27)) + capa(p, -1.4, 4.3, vec2(t*0.33, -t*0.24)))*0.035*calma*(1.0 - lejos);
          vec3 ondas = estela(p); vec2 inclina = grandes + chicas*(1.0 - lejos*0.45) + micro + ondas.xy/(0.055 + length(ondas.xy)*1.9); vec3 n = normalDe(inclina), ojo = uOjo;
          float mira = max(dot(n, ojo), 0.0), fresnel = 0.02 + 0.98*pow(1.0 - mira, 5.0), fr = clamp(0.10 + fresnel*2.5, 0.0, 0.85)*smoothstep(0.0, 0.16, prof);
          // Reflejo: árboles, piedras y edificios con borde nítido; donde no hay nada, el cielo.
          vec3 rebote = reflect(-ojo, n); vec4 re = texture2D(tReflejo, vR.xy/vR.w + (grandes + chicas*0.6 + micro*0.4 + ondas.xy*1.4)*uOnda*3.1, 0.2);
          vec3 reflejo = cieloEn(vec3(rebote.x, abs(rebote.y), rebote.z), p, t)*1.12*(1.0 - re.a) + re.rgb*1.7;
          // Dentro del agua: lo que devuelve hacia arriba la luz que entró, más cuanto más hondo.
          float turbia = 0.62*(1.0 - exp(-prof*1.0)); vec3 dentro = mix(uAguaBaja*vec3(0.55,1.05,0.95), uAgua*vec3(0.75,1.7,2.1), smoothstep(0.1, 1.2, prof))*(0.80 + 0.35*ruido2(p*vec2(0.21,0.10)));
          vec3 col = dentro*turbia*(1.0 - fr) + reflejo*fr; float alfa = turbia*(1.0 - fr) + fr;
          // Contraluz: con el sol bajo y de frente, la cara de cada ola que mira hacia acá deja pasar luz verdosa.
          vec2 haciaOjo = normalize(ojo.xz); float contra = max(-dot(haciaOjo, normalize(uDirSol.xz + 1e-4)), 0.0)*smoothstep(0.95, 0.25, uDirSol.y);
          col += uSol*vec3(0.05,0.30,0.20)*contra*(0.18 + 3.2*max(dot(inclina, haciaOjo), 0.0))*smoothstep(0.08, 0.7, prof);
          // Sol: puntos muy chicos y nítidos donde una onda lo apunta justo al ojo.
          vec3 medio = normalize(ojo + uDirSol); float sol = pow(max(dot(normalDe(inclina*1.7 + micro*2.0), medio), 0.0), mix(900.0, 320.0, lejos));
          col += uSol*sol*mix(3.2, 1.2, lejos)*(1.0 - re.a*0.85)*smoothstep(0.03, 0.2, prof);
          // Espuma: una línea que sube y baja en la orilla y manchas sueltas en lo playo, arrastradas por la corriente.
          float sube = sin(t*0.8 + ruido2(p*0.45)*9.0)*0.022, borde = vProf + sube + (ruido2(p*1.9 + vec2(0.0,-t*0.22)) - 0.5)*0.11, espuma = 0.0;
          if (vProf < 0.75) {
            vec2 q = p + grandes*2.4 + vec2(0.0, -t*0.16); float mancha = smoothstep(0.52, 0.80, ruido2(q*0.42 + 11.0)*0.65 + ruido2(q*1.3)*0.35)*smoothstep(0.70, 0.22, vProf)*0.58;
            float junta = max(smoothstep(0.10, 0.0, borde)*(0.30 + 0.62*smoothstep(0.30, 0.72, ruido2(q*0.8 + 4.0))), mancha), trama = encaje(q*3.4 + chicas*3.0)*0.62 + encaje(q*7.9 + 5.0)*0.20 + ruido2(q*13.0)*0.18;
            espuma = smoothstep(0.98 - junta, 1.62 - junta, trama + junta*0.20)*smoothstep(0.02, 0.25, junta);
          }
          // Espuma del cuerpo: solo donde la onda es empinada, deshecha en burbujas.
          float bate = 0.85*smoothstep(0.13, 0.50, abs(ondas.x) + abs(ondas.y) + max(ondas.z, 0.0)*0.3); if (bate > 0.01) espuma = max(espuma, bate*smoothstep(1.05 - bate*0.7, 1.35 - bate*0.5, encaje(p*17.0 + chicas*4.0)*0.35 + ruido2(p*7.0)*0.55 + ruido2(p*23.0)*0.45));
          vec3 blanca = vec3(0.50,0.56,0.58) + uSol*0.34; col = mix(col, blanca, espuma*0.72); alfa = mix(alfa, 1.0, espuma*0.72);
          float hielo = uNieve*smoothstep(0.34, 0.16, vProf + (ruido2(p*0.5)-0.45)*0.7 + (ruido2(p*2.1)-0.5)*0.16)*0.85;
          col = mix(col, vec3(0.42,0.52,0.60)*(0.8+0.4*ruido2(p*3.0)), hielo); alfa = mix(alfa, 1.0, hielo);
          gl_FragColor = vec4(col, clamp(alfa, 0.0, 1.0))*smoothstep(-0.03, 0.03, vProf);
        }`,
    });
  }
  /** Río detallado o el de siempre. */
  detallar(si: boolean) { U.uRio.value = si ? 1 : 0; for (const m of this.grupo.children) (m as THREE.Mesh).material = this.material; this.ultimo.giro = 1e9; }
  /**
   * Si el último reflejo todavía alcanza. Con esta cámara el reflejo no cambia al desplazarse, solo se corre junto con el río:
   * por eso se dibuja más grande que la pantalla y se renueva recién cuando la vista está por salirse, se gira o se acerca mucho.
   */
  alcanza(cam: THREE.OrthographicCamera, giro: number): boolean {
    const u = this.ultimo; this.onda.value.set(0.10 * cam.right / u.ancho, 0.16 * cam.top / u.alto);
    if (Math.abs(giro - u.giro) > 1e-3 || cam.top < (u.alto / MARGEN) * 0.75) return false;
    const d = cam.position.clone().sub(u.lugar);
    return Math.abs(d.dot(u.derecha)) + cam.right * 1.06 < u.ancho && Math.abs(d.dot(u.arriba)) + cam.top * 1.06 < u.alto;
  }
  private refleja = true;
  /** Finura del reflejo. En 0, el río refleja solo el cielo. */
  calidad(k: number) { this.refleja = k > 0; const t = k || 0.1; this.destino.setSize(Math.round(512 * MARGEN * t), Math.round(236 * MARGEN * t)); this.ultimo.giro = 1e9; }
  /** Dibuja dado vuelta lo que haya visible en la escena, para el reflejo. */
  reflejar(gl: THREE.WebGLRenderer, escena: THREE.Scene, cam: THREE.OrthographicCamera, giro: number, elegir: (caja: THREE.Matrix4) => void) {
    const e = this.espejo, u = this.ultimo; e.copy(cam);
    e.left *= MARGEN; e.right *= MARGEN; e.top *= MARGEN; e.bottom *= MARGEN; e.updateProjectionMatrix();
    Object.assign(u, { giro, ancho: e.right, alto: e.top }); u.lugar.copy(cam.position); u.derecha.setFromMatrixColumn(cam.matrixWorld, 0); u.arriba.setFromMatrixColumn(cam.matrixWorld, 1);
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const ojo = cam.position.clone(), mira = ojo.clone().add(dir); ojo.y = 2 * NIVEL - ojo.y; mira.y = 2 * NIVEL - mira.y;
    e.position.copy(ojo); e.up.set(0, 1, 0); e.lookAt(mira); e.updateMatrixWorld();
    const caja = new THREE.Matrix4().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse); elegir(caja);
    // Lo que está bajo el agua no se refleja: el plano de adelante de la cámara pasa a ser la superficie (Lengyel, "Oblique View Frustum").
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02 - NIVEL).applyMatrix4(e.matrixWorldInverse), c = new THREE.Vector4(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant), m = e.projectionMatrix.elements;
    const q = new THREE.Vector4(Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(e.projectionMatrixInverse), k = 2 / c.dot(q); m[2] = c.x * k; m[6] = c.y * k; m[10] = c.z * k; m[14] = c.w * k - 1;
    this.matriz.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(caja);
    const fondo = escena.background; escena.background = null;
    gl.setClearColor(0x000000, 0); gl.setRenderTarget(this.destino); gl.clear(); if (this.refleja) gl.render(escena, e); gl.setRenderTarget(null);
    escena.background = fondo;
  }
}
